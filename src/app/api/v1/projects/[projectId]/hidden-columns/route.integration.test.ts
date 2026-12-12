// The hidden-columns endpoint at the API seam (WS-227 test plan 1 to 7).
import { and, eq, sql } from "drizzle-orm";
import { describe, expect, it } from "vitest";

import type { Column } from "@/lib/schemas/columns";
import { hiddenColumnsSchema } from "@/lib/schemas/hidden-columns";
import { problemSchema } from "@/lib/schemas/problem";
import type { Actor } from "@/server/auth/actor";
import {
  apiRequest,
  bearerRequest,
  createTestAccount,
  createTestAgent,
  createTestToken,
  signInCookie,
  testActor,
} from "@/server/auth/testing";
import { getDb } from "@/server/db/client";
import { auditLog } from "@/server/db/schema";
import { createColumn, deleteColumn, listColumns } from "@/server/services/columns";
import { createProject } from "@/server/services/projects";
import { createTask } from "@/server/services/tasks";

import { GET, PUT } from "./route";

function context(projectId: string) {
  return { params: Promise.resolve({ projectId }) };
}

function path(key: string): string {
  return `/api/v1/projects/${key}/hidden-columns`;
}

async function person(name: string, role: "admin" | "member" = "member") {
  const email = `${name}@example.com`;
  const account = await createTestAccount({ name, email, role });
  return { account, actor: testActor(account), cookie: await signInCookie(email) };
}

async function read(key: string, cookie: string): Promise<string[]> {
  const response = await GET(apiRequest("GET", path(key), { cookie }), context(key));
  expect(response.status).toBe(200);
  return hiddenColumnsSchema.parse(await response.json()).columnIds;
}

function put(key: string, cookie: string, columnIds: string[]) {
  return PUT(apiRequest("PUT", path(key), { cookie, body: { columnIds } }), context(key));
}

/** A project with four columns: the three defaults and a fourth at the end. */
type Board = [Column, Column, Column, Column];

async function board(admin: Actor, key: string): Promise<Board> {
  await createProject(admin, { key, name: `Project ${key}` });
  await createColumn(admin, key, { name: "Review", category: "in_progress" });
  const [a, b, c, d] = (await listColumns(admin, key)).items;
  if (a === undefined || b === undefined || c === undefined || d === undefined) {
    throw new Error("expected four columns");
  }
  return [a, b, c, d];
}

function ids(columns: Board): [string, string, string, string] {
  return [columns[0].id, columns[1].id, columns[2].id, columns[3].id];
}

async function hiddenAudits(accountId: string) {
  return getDb()
    .select({ data: auditLog.data, entityId: auditLog.entityId })
    .from(auditLog)
    .where(
      and(
        eq(auditLog.action, "account.hidden_columns_changed"),
        eq(auditLog.actorAccountId, accountId),
      ),
    );
}

describe("/api/v1/projects/{projectId}/hidden-columns (WS-227)", () => {
  it("starts empty, then keeps the person's choice in board order", async () => {
    const ada = await person("ada", "admin");
    const columns = await board(ada.actor, "HCA");
    const [first, second, third] = ids(columns);

    expect(await read("HCA", ada.cookie)).toEqual([]);

    const saved = await put("HCA", ada.cookie, [third, first, third]);
    expect(saved.status).toBe(200);
    expect(hiddenColumnsSchema.parse(await saved.json()).columnIds).toEqual([first, third]);
    expect(await read("HCA", ada.cookie)).toEqual([first, third]);

    const shown = await put("HCA", ada.cookie, [second]);
    expect(hiddenColumnsSchema.parse(await shown.json()).columnIds).toEqual([second]);
    expect(await read("HCA", ada.cookie)).toEqual([second]);
  });

  it("is per person and per board", async () => {
    const ada = await person("ada", "admin");
    const bob = await person("bob");
    const one = await board(ada.actor, "HCB");
    await board(ada.actor, "HCC");

    expect((await put("HCB", ada.cookie, [one[0].id])).status).toBe(200);

    expect(await read("HCB", bob.cookie)).toEqual([]);
    expect(await read("HCC", ada.cookie)).toEqual([]);
    expect(await read("HCB", ada.cookie)).toEqual([one[0].id]);
  });

  it("refuses to hide every column, and a column of another board", async () => {
    const ada = await person("ada", "admin");
    const columns = await board(ada.actor, "HCD");
    const other = await board(ada.actor, "HCE");

    const every = await put("HCD", ada.cookie, ids(columns));
    expect(every.status).toBe(400);
    expect(problemSchema.parse(await every.json())).toMatchObject({
      code: "invalid_request",
      errors: [{ path: "columnIds" }],
    });

    const foreign = await put("HCD", ada.cookie, [columns[0].id, other[1].id]);
    expect(foreign.status).toBe(400);
    expect(problemSchema.parse(await foreign.json())).toMatchObject({
      code: "invalid_request",
      errors: [{ path: "columnIds.1" }],
    });

    expect(await read("HCD", ada.cookie)).toEqual([]);
  });

  it("answers an agent 403 and a person who cannot see the board 404", async () => {
    const ada = await person("ada", "admin");
    await createProject(ada.actor, { key: "HCF", name: "Secret", visibility: "restricted" });
    const bob = await person("bob");

    const agent = await createTestAgent({ scopes: ["projects:read"] });
    const { token } = await createTestToken(agent.id);
    const byToken = await GET(bearerRequest(path("HCF"), token), context("HCF"));
    expect(byToken.status).toBe(403);
    const putByToken = await PUT(
      bearerRequest(path("HCF"), token, { method: "PUT", body: JSON.stringify({ columnIds: [] }) }),
      context("HCF"),
    );
    expect(putByToken.status).toBe(403);

    const unseen = await GET(
      apiRequest("GET", path("HCF"), { cookie: bob.cookie }),
      context("HCF"),
    );
    expect(unseen.status).toBe(404);
    expect((await put("HCF", bob.cookie, [])).status).toBe(404);

    const signedOut = await GET(apiRequest("GET", path("HCF")), context("HCF"));
    expect(signedOut.status).toBe(401);
  });

  it("records each change in the audit log, and nothing for the same set", async () => {
    const ada = await person("ada", "admin");
    const columns = await board(ada.actor, "HCG");
    const [first, second] = ids(columns);

    await put("HCG", ada.cookie, [first]);
    await put("HCG", ada.cookie, [first]);
    await put("HCG", ada.cookie, [second, first]);

    const rows = await hiddenAudits(ada.account.id);
    expect(rows).toHaveLength(2);
    expect(rows.map((row) => row.entityId)).toEqual([ada.account.id, ada.account.id]);
    const projectId = columns[0].projectId;
    expect(rows.map((row) => row.data)).toEqual(
      expect.arrayContaining([
        { projectId, from: [], to: [first] },
        { projectId, from: [first], to: [first, second] },
      ]),
    );
  });

  it("forgets a deleted column, shows a new one, and changes nothing shared", async () => {
    const ada = await person("ada", "admin");
    const columns = await board(ada.actor, "HCH");
    const review = columns[3];
    await createTask(ada.actor, "HCH", { title: "A task" });
    await put("HCH", ada.cookie, [columns[0].id, review.id]);
    const tasksBefore = await getDb().execute(sql`select id, column_id, version from tasks`);
    const columnsBefore = await listColumns(ada.actor, "HCH");

    await put("HCH", ada.cookie, [columns[0].id, review.id]);
    expect(await getDb().execute(sql`select id, column_id, version from tasks`)).toEqual(
      tasksBefore,
    );
    expect(await listColumns(ada.actor, "HCH")).toEqual(columnsBefore);

    await deleteColumn(ada.actor, review.id);
    const added = await createColumn(ada.actor, "HCH", { name: "Later", category: "todo" });
    expect(await read("HCH", ada.cookie)).toEqual([columns[0].id]);
    expect(await read("HCH", ada.cookie)).not.toContain(added.id);
    const [left] = await getDb().execute<{ n: number }>(
      sql`select count(*)::int as n from hidden_board_columns where column_id = ${review.id}`,
    );
    expect(left?.n).toBe(0);
  });

  it("shows every column when deletions leave none shown", async () => {
    const ada = await person("ada", "admin");
    const columns = await board(ada.actor, "HCI");
    const [todo, doing, done, review] = columns;
    await put("HCI", ada.cookie, [todo.id, doing.id, done.id]);

    await deleteColumn(ada.actor, review.id);

    expect(await read("HCI", ada.cookie)).toEqual([]);

    // Showing them all again is a change of what is stored, so it is audited as stored.
    expect((await put("HCI", ada.cookie, [])).status).toBe(200);
    const [stored] = await getDb().execute<{ n: number }>(
      sql`select count(*)::int as n from hidden_board_columns where account_id = ${ada.account.id}`,
    );
    expect(stored?.n).toBe(0);
    const rows = await hiddenAudits(ada.account.id);
    expect(rows.map((row) => row.data)).toContainEqual({
      projectId: todo.projectId,
      from: [todo.id, doing.id, done.id],
      to: [],
    });
  });

  it("lets a Viewer, who can see the board, hide columns too", async () => {
    const ada = await person("ada", "admin");
    const columns = await board(ada.actor, "HCK");
    await createTestAccount({ name: "vic", email: "vic@example.com", role: "viewer" });
    const vic = await signInCookie("vic@example.com");

    expect((await put("HCK", vic, [columns[1].id])).status).toBe(200);
    expect(await read("HCK", vic)).toEqual([columns[1].id]);
  });

  it("takes one person's writes to one board one at a time", async () => {
    const ada = await person("ada", "admin");
    const columns = await board(ada.actor, "HCJ");
    const [first, second, third] = ids(columns);

    const answers = await Promise.all(
      [[first], [first, second], [second], [first, third], [third]].map((set) =>
        put("HCJ", ada.cookie, set),
      ),
    );

    expect(answers.map((answer) => answer.status)).toEqual([200, 200, 200, 200, 200]);
    // Each audited change starts where the one before it ended.
    const rows = (await hiddenAudits(ada.account.id)).map(
      (row) => row.data as { from: string[]; to: string[] },
    );
    const stored = await read("HCJ", ada.cookie);
    const ends = new Set(rows.map((row) => row.to.join()));
    for (const row of rows) {
      expect(row.from.length === 0 || ends.has(row.from.join())).toBe(true);
    }
    expect(
      rows.filter((row) => !rows.some((other) => other.from.join() === row.to.join())),
    ).toHaveLength(1);
    expect(rows.some((row) => row.to.join() === stored.join())).toBe(true);
  });
});
