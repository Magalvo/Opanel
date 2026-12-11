import { eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { z } from "zod";

import { inviteResponseSchema } from "@/lib/schemas/accounts";
import { problemSchema } from "@/lib/schemas/problem";
import { projectSchema } from "@/lib/schemas/projects";
import { taskSchema } from "@/lib/schemas/tasks";
import { teamSchema } from "@/lib/schemas/teams";
import {
  apiRequest,
  bearerRequest,
  createTestAccount,
  createTestAgent,
  createTestToken,
  holdAccountLock,
  signInCookie,
  waitForAdvisoryLockWaiter,
} from "@/server/auth/testing";
import { getDb } from "@/server/db/client";
import { auditLog } from "@/server/db/schema";

import { POST as acceptLink } from "../../account-links/accept/route";
import { PATCH as updateAccount } from "../../accounts/[accountId]/route";
import { POST as inviteAccount } from "../../accounts/route";
import { GET as getTask } from "../../tasks/[taskId]/route";
import { DELETE as removeMember } from "../../teams/[teamId]/members/[accountId]/route";
import { POST as addMember } from "../../teams/[teamId]/members/route";
import { POST as createTeam } from "../../teams/route";
import { POST as grantAccess } from "../[projectId]/access/[accountId]/route";
import { GET as getAccess } from "../[projectId]/access/route";
import { POST as grantTeamAccess } from "../[projectId]/access/teams/[teamId]/route";
import { POST as recoverAccess } from "../[projectId]/access-recovery/route";
import { POST as archiveProject } from "../[projectId]/archive/route";
import { GET as getProject } from "../[projectId]/route";
import { POST as addTask } from "../[projectId]/tasks/route";
import { POST as createProject } from "../route";
import { GET as listRecovery } from "./route";

const recoveryPath = "/api/v1/projects/access-recovery";

async function person(role: "admin" | "manager" | "member", name: string) {
  const email = `${name}@example.com`;
  const account = await createTestAccount({ role, email, name });
  return { id: account.id, cookie: await signInCookie(email) };
}

async function project(
  cookie: string,
  key: string,
  name: string,
  visibility: "restricted" | "organization" = "restricted",
) {
  const response = await createProject(
    apiRequest("POST", "/api/v1/projects", {
      cookie,
      body: { key, name, visibility, description: "Private description" },
    }),
    undefined,
  );
  expect(response.status).toBe(201);
  return projectSchema.parse(await response.json());
}

async function deactivate(cookie: string, accountId: string) {
  const response = await updateAccount(
    apiRequest("PATCH", `/api/v1/accounts/${accountId}`, { cookie, body: { active: false } }),
    { params: Promise.resolve({ accountId }) },
  );
  expect(response.status).toBe(200);
}

function params(projectId: string) {
  return { params: Promise.resolve({ projectId }) };
}

function recover(projectId: string, accountId: string, cookie?: string) {
  return recoverAccess(
    apiRequest("POST", `/api/v1/projects/${projectId}/access-recovery`, {
      ...(cookie === undefined ? {} : { cookie }),
      body: { accountId },
    }),
    params(projectId),
  );
}

function grant(projectId: string, accountId: string, cookie: string) {
  return grantAccess(
    apiRequest("POST", `/api/v1/projects/${projectId}/access/${accountId}`, { cookie }),
    { params: Promise.resolve({ projectId, accountId }) },
  );
}

describe("project access recovery", () => {
  it("pages only recoverable project identifiers for a human Admin", async () => {
    const admin = await person("admin", "admin");
    const incumbent = await person("manager", "incumbent");
    const departed = await person("manager", "departed");
    const agent = await createTestAgent();
    const token = await createTestToken(agent.id);
    await project(incumbent.cookie, "KEEP", "A managed project");
    await project(departed.cookie, "OPEN", "B open project", "organization");
    const first = await project(departed.cookie, "ONE", "C orphan");
    const second = await project(departed.cookie, "TWO", "D orphan");
    await deactivate(admin.cookie, departed.id);

    expect((await listRecovery(apiRequest("GET", recoveryPath), undefined)).status).toBe(401);
    expect((await listRecovery(bearerRequest(recoveryPath, token.token), undefined)).status).toBe(
      403,
    );
    const list = (cookie: string, query = "") =>
      listRecovery(apiRequest("GET", recoveryPath + query, { cookie }), undefined);
    expect((await list(incumbent.cookie)).status).toBe(403);
    const page = await list(admin.cookie, "?limit=1");
    expect(page.status).toBe(200);
    const body: unknown = await page.json();
    expect(body).toEqual({
      items: [{ id: first.id, key: first.key, name: first.name }],
      nextCursor: expect.any(String) as unknown,
    });
    const cursor = z.object({ nextCursor: z.string() }).parse(body).nextCursor;
    const next = await list(admin.cookie, `?limit=1&cursor=${encodeURIComponent(cursor)}`);
    expect(next.status).toBe(200);
    expect(await next.json()).toEqual({
      items: [{ id: second.id, key: second.key, name: second.name }],
      nextCursor: null,
    });
  });

  it("counts a Manager who reaches the project through a granted team (WS-207)", async () => {
    const admin = await person("admin", "admin");
    const departed = await person("manager", "departed");
    const keeper = await person("manager", "keeper");
    const recipient = await person("manager", "recipient");
    const target = await project(departed.cookie, "TEAM", "Team-managed project");
    const created = await createTeam(
      apiRequest("POST", "/api/v1/teams", { cookie: admin.cookie, body: { name: "Keepers" } }),
      undefined,
    );
    expect(created.status).toBe(201);
    const team = teamSchema.parse(await created.json());
    const membersPath = `/api/v1/teams/${team.id}/members`;
    const joined = await addMember(
      apiRequest("POST", membersPath, { cookie: admin.cookie, body: { accountId: keeper.id } }),
      { params: Promise.resolve({ teamId: team.id }) },
    );
    expect(joined.status).toBe(200);
    const granted = await grantTeamAccess(
      apiRequest("POST", `/api/v1/projects/${target.id}/access/teams/${team.id}`, {
        cookie: departed.cookie,
      }),
      { params: Promise.resolve({ projectId: target.id, teamId: team.id }) },
    );
    expect(granted.status).toBe(200);
    await deactivate(admin.cookie, departed.id);

    const listed = async () => {
      const response = await listRecovery(
        apiRequest("GET", recoveryPath, { cookie: admin.cookie }),
        undefined,
      );
      expect(response.status).toBe(200);
      const body = z.object({ items: z.array(z.object({ id: z.string() })) });
      return body.parse(await response.json()).items.map(({ id }) => id);
    };
    expect(await listed()).not.toContain(target.id);
    expect((await recover(target.id, recipient.id, admin.cookie)).status).toBe(409);

    const left = await removeMember(
      apiRequest("DELETE", `${membersPath}/${keeper.id}`, { cookie: admin.cookie }),
      { params: Promise.resolve({ teamId: team.id, accountId: keeper.id }) },
    );
    expect(left.status).toBe(204);
    expect(await listed()).toContain(target.id);
    expect((await recover(target.id, recipient.id, admin.cookie)).status).toBe(204);
  });

  it("restores management and records both actions while preserving the Admin's content boundary", async () => {
    const admin = await person("admin", "admin");
    const departed = await person("manager", "departed");
    const recipient = await person("manager", "recipient");
    const target = await project(departed.cookie, "REST", "Restricted project");
    const path = `/api/v1/projects/${target.id}`;
    const created = await addTask(
      apiRequest("POST", path + "/tasks", {
        cookie: departed.cookie,
        body: { title: "Private ticket" },
      }),
      params(target.id),
    );
    expect(created.status).toBe(201);
    const task = taskSchema.parse(await created.json());
    await deactivate(admin.cookie, departed.id);

    async function readStatuses(cookie: string) {
      const project = await getProject(apiRequest("GET", path, { cookie }), params(target.id));
      const ticket = await getTask(apiRequest("GET", `/api/v1/tasks/${task.id}`, { cookie }), {
        params: Promise.resolve({ taskId: task.id }),
      });
      return [project.status, ticket.status];
    }

    expect(await readStatuses(admin.cookie)).toEqual([404, 404]);
    expect((await recover(target.id, recipient.id, admin.cookie)).status).toBe(204);
    expect(await readStatuses(admin.cookie)).toEqual([404, 404]);
    expect((await grant(target.id, admin.id, admin.cookie)).status).toBe(404);
    expect(
      (
        await getAccess(
          apiRequest("GET", path + "/access", { cookie: recipient.cookie }),
          params(target.id),
        )
      ).status,
    ).toBe(200);
    expect((await grant(target.id, admin.id, recipient.cookie)).status).toBe(200);
    expect(await readStatuses(admin.cookie)).toEqual([200, 200]);

    const entries = await getDb().select().from(auditLog).where(eq(auditLog.entityId, target.id));
    expect(entries.filter((entry) => entry.actorAccountId === admin.id)).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          action: "project.access_recovered",
          data: { accountId: recipient.id },
        }),
        expect.objectContaining({
          action: "project.access_granted",
          data: { accountId: recipient.id },
        }),
      ]),
    );
    expect(entries).toContainEqual(
      expect.objectContaining({
        action: "project.access_granted",
        actorAccountId: recipient.id,
        data: { accountId: admin.id },
      }),
    );
  });

  it("refuses ineligible recovery attempts and serializes concurrent recovery of an archived project", async () => {
    const admin = await person("admin", "admin");
    const departed = await person("manager", "departed");
    const recipient = await person("manager", "recipient");
    const member = await person("member", "member");
    const agent = await createTestAgent();
    const token = await createTestToken(agent.id);
    const invite = await inviteAccount(
      apiRequest("POST", "/api/v1/accounts", {
        cookie: admin.cookie,
        body: { name: "Invited", email: "invited@example.com", role: "manager" },
      }),
      undefined,
    );
    expect(invite.status).toBe(201);
    const pending = inviteResponseSchema.parse(await invite.json()).account;
    const open = await project(departed.cookie, "OPEN", "Open project", "organization");
    const target = await project(departed.cookie, "REST", "Archived project");
    const path = `/api/v1/projects/${target.id}`;
    expect((await grant(target.id, pending.id, departed.cookie)).status).toBe(200);
    expect((await recover(target.id, recipient.id)).status).toBe(401);
    expect(
      (
        await recoverAccess(
          bearerRequest(path + "/access-recovery", token.token, {
            method: "POST",
            body: JSON.stringify({ accountId: recipient.id }),
          }),
          params(target.id),
        )
      ).status,
    ).toBe(403);
    expect((await recover(target.id, recipient.id, recipient.cookie)).status).toBe(403);
    expect((await recover(target.id, recipient.id, admin.cookie)).status).toBe(409);
    expect((await recover(open.id, recipient.id, admin.cookie)).status).toBe(404);
    const unknownId = crypto.randomUUID();
    expect((await recover(unknownId, recipient.id, admin.cookie)).status).toBe(404);
    expect(
      (
        await archiveProject(
          apiRequest("POST", path + "/archive", {
            cookie: departed.cookie,
            body: { version: target.version },
          }),
          params(target.id),
        )
      ).status,
    ).toBe(200);
    await deactivate(admin.cookie, departed.id);

    for (const accountId of [admin.id, departed.id, member.id, pending.id, agent.id, unknownId]) {
      const refused = await recover(target.id, accountId, admin.cookie);
      expect(refused.status).toBe(400);
      expect(problemSchema.parse(await refused.json()).errors?.[0]?.path).toBe("accountId");
    }
    const attempts = await Promise.all([
      recover(target.id, recipient.id, admin.cookie),
      recover(target.id, recipient.id, admin.cookie),
    ]);
    expect(attempts.map(({ status }) => status).sort()).toEqual([204, 409]);
    const entries = await getDb().select().from(auditLog).where(eq(auditLog.entityId, target.id));
    expect(entries.filter((entry) => entry.action === "project.access_recovered")).toHaveLength(1);
    expect(
      entries.filter(
        (entry) => entry.action === "project.access_granted" && entry.actorAccountId === admin.id,
      ),
    ).toHaveLength(1);
  });

  it("rechecks a granted Manager's eligibility if invitation acceptance is already in progress", async () => {
    const admin = await person("admin", "admin");
    const departed = await person("manager", "departed");
    const recipient = await person("manager", "recipient");
    const target = await project(departed.cookie, "REST", "Restricted project");
    const invite = await inviteAccount(
      apiRequest("POST", "/api/v1/accounts", {
        cookie: admin.cookie,
        body: { name: "Invited", email: "invited@example.com", role: "manager" },
      }),
      undefined,
    );
    expect(invite.status).toBe(201);
    const { account: pending, link } = inviteResponseSchema.parse(await invite.json());
    expect((await grant(target.id, pending.id, departed.cookie)).status).toBe(200);
    await deactivate(admin.cookie, departed.id);

    // Pause acceptance in its transaction before it can set the Manager's password.
    const lock = await holdAccountLock(pending.id);
    let acceptance: Promise<Response>;
    let recovery: Promise<Response>;
    try {
      acceptance = acceptLink(
        apiRequest("POST", "/api/v1/account-links/accept", {
          body: { token: new URL(link.url).hash.slice(1), password: "A new Manager password" },
        }),
        undefined,
      );
      await waitForAdvisoryLockWaiter(5000, 1);
      recovery = recover(target.id, recipient.id, admin.cookie);
      await Promise.race([recovery, waitForAdvisoryLockWaiter(5000, 2)]);
    } finally {
      await lock.release();
    }

    expect((await acceptance).status).toBe(200);
    expect((await recovery).status).toBe(409);
  }, 15_000);
});
