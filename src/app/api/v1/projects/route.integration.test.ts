import { eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { z } from "zod";

import { problemSchema } from "@/lib/schemas/problem";
import { projectAccessSchema } from "@/lib/schemas/project-access";
import { projectPageSchema, projectSchema } from "@/lib/schemas/projects";
import { taskListItemPageSchema, taskSchema } from "@/lib/schemas/tasks";
import {
  apiRequest,
  bearerRequest,
  createTestAccount,
  createTestAgent,
  createTestToken,
  signInCookie,
} from "@/server/auth/testing";
import { getDb } from "@/server/db/client";
import { auditLog } from "@/server/db/schema";

import { GET as activity } from "../tasks/[taskId]/activity/route";
import { GET as taskReports } from "../tasks/[taskId]/bug-reports/route";
import { GET as comments } from "../tasks/[taskId]/comments/route";
import { POST as link } from "../tasks/[taskId]/links/route";
import { GET as getTask, PATCH as updateTask } from "../tasks/[taskId]/route";
import { GET as search } from "../tasks/route";
import { DELETE as revoke, POST as grant } from "./[projectId]/access/[accountId]/route";
import { GET as getAccess } from "./[projectId]/access/route";
import { POST as archive } from "./[projectId]/archive/route";
import { GET as backlog } from "./[projectId]/backlog/route";
import { GET as columns } from "./[projectId]/columns/route";
import { GET as epics } from "./[projectId]/epics/route";
import { GET as labels } from "./[projectId]/labels/route";
import { GET as getOne, PATCH } from "./[projectId]/route";
import { GET as sprints } from "./[projectId]/sprints/route";
import { GET as tasks, POST as addTask } from "./[projectId]/tasks/route";
import { POST as unarchive } from "./[projectId]/unarchive/route";
import { GET, POST } from "./route";

function project(projectId: string) {
  return { params: Promise.resolve({ projectId }) };
}

async function cookieFor(role: "viewer" | "member" | "manager" | "admin") {
  await createTestAccount({ name: role, email: `${role}@example.com`, role });
  return signInCookie(`${role}@example.com`);
}

const versionConflictSchema = problemSchema.extend({
  code: z.literal("version_conflict"),
  current: projectSchema,
});

describe("project endpoints", () => {
  it("limits a restricted project to its directly granted audience", async () => {
    const managerCookie = await cookieFor("manager");
    const member = await createTestAccount({
      name: "Granted member",
      email: "granted@example.com",
      role: "member",
    });
    const memberCookie = await signInCookie("granted@example.com");
    const outsiderCookie = await cookieFor("viewer");

    const open = await POST(
      apiRequest("POST", "/api/v1/projects", {
        cookie: managerCookie,
        body: { key: "OPEN", name: "Organization project" },
      }),
      undefined,
    );
    expect(open.status).toBe(201);

    const restricted = await POST(
      apiRequest("POST", "/api/v1/projects", {
        cookie: managerCookie,
        body: {
          key: "REST",
          name: "Restricted project",
          visibility: "restricted",
          directGrantAccountIds: [member.id],
        },
      }),
      undefined,
    );
    expect(restricted.status).toBe(201);
    const created = projectSchema.parse(await restricted.json());

    for (const cookie of [managerCookie, memberCookie]) {
      const byId = await getOne(
        apiRequest("GET", "/api/v1/projects/" + created.id, { cookie }),
        project(created.id),
      );
      expect(byId.status).toBe(200);
      expect(projectSchema.parse(await byId.json())).toEqual(created);
      const list = await GET(apiRequest("GET", "/api/v1/projects", { cookie }), undefined);
      expect(projectPageSchema.parse(await list.json()).items.map((item) => item.key)).toEqual([
        "OPEN",
        "REST",
      ]);
    }

    const hidden = await getOne(
      apiRequest("GET", "/api/v1/projects/REST", { cookie: outsiderCookie }),
      project("REST"),
    );
    const unknown = await getOne(
      apiRequest("GET", "/api/v1/projects/MISSING", { cookie: outsiderCookie }),
      project("MISSING"),
    );
    expect(hidden.status).toBe(unknown.status);
    const list = await GET(
      apiRequest("GET", "/api/v1/projects", { cookie: outsiderCookie }),
      undefined,
    );
    expect(projectPageSchema.parse(await list.json()).items.map((item) => item.key)).toEqual([
      "OPEN",
    ]);
  });

  it("filters project discovery before selecting a page and cursor", async () => {
    const cookie = await cookieFor("manager");
    const outsider = await cookieFor("viewer");
    for (const [key, name, visibility] of [
      ["REST", "A restricted project", "restricted"],
      ["BETA", "B visible project", "organization"],
      ["ZETA", "Z visible project", "organization"],
    ] as const) {
      expect(
        (
          await POST(
            apiRequest("POST", "/api/v1/projects", { cookie, body: { key, name, visibility } }),
            undefined,
          )
        ).status,
      ).toBe(201);
    }
    const first = projectPageSchema.parse(
      await (
        await GET(apiRequest("GET", "/api/v1/projects?limit=1", { cookie: outsider }), undefined)
      ).json(),
    );
    expect(first.items.map((row) => row.key)).toEqual(["BETA"]);
    if (first.nextCursor === null)
      throw new Error("Missing cursor for the remaining visible project.");
    const second = projectPageSchema.parse(
      await (
        await GET(
          apiRequest(
            "GET",
            `/api/v1/projects?limit=1&cursor=${encodeURIComponent(first.nextCursor)}`,
            { cookie: outsider },
          ),
          undefined,
        )
      ).json(),
    );
    expect(second.items.map((row) => row.key)).toEqual(["ZETA"]);
    expect(second.nextCursor).toBeNull();
  });

  it("omits restricted tickets from search and from a link in another project", async () => {
    const cookie = await cookieFor("manager");
    const outsiderAccount = await createTestAccount({
      email: "member@example.com",
      role: "member",
    });
    const outsider = await signInCookie("member@example.com");
    async function createTicket(key: string, restricted: boolean) {
      const created = await POST(
        apiRequest("POST", "/api/v1/projects", {
          cookie,
          body: { key, name: key, visibility: restricted ? "restricted" : "organization" },
        }),
        undefined,
      );
      expect(created.status).toBe(201);
      const added = await addTask(
        apiRequest("POST", `/api/v1/projects/${key}/tasks`, {
          cookie,
          body: {
            title: "Shared search term",
            ...(restricted ? { assigneeAccountId: outsiderAccount.id } : {}),
          },
        }),
        project(key),
      );
      expect(added.status).toBe(201);
      return taskSchema.parse(await added.json());
    }
    const visible = await createTicket("OPEN", false);
    const hidden = await createTicket("REST", true);
    const visibleParams = { params: Promise.resolve({ taskId: visible.id }) };
    const path = `/api/v1/tasks/${visible.id}`;
    const linked = await link(
      apiRequest("POST", `${path}/links`, {
        cookie,
        body: { direction: "outgoing", type: "blocks", taskId: hidden.id },
      }),
      visibleParams,
    );
    expect(linked.status).toBe(200);

    const results = await search(
      apiRequest("GET", "/api/v1/tasks?q=Shared&limit=1&sort=-key", { cookie: outsider }),
      undefined,
    );
    const searchPage = taskListItemPageSchema.parse(await results.json());
    expect(searchPage.items.map((task) => task.id)).toEqual([visible.id]);
    expect(searchPage.nextCursor).toBeNull();
    const read = await getTask(apiRequest("GET", path, { cookie: outsider }), visibleParams);
    expect(taskSchema.parse(await read.json()).links).toEqual([]);
    const history = await activity(
      apiRequest("GET", `${path}/activity`, { cookie: outsider }),
      visibleParams,
    );
    expect(history.status).toBe(200);
    const activityBody = await history.text();
    expect(activityBody).not.toContain(hidden.key);
    expect(activityBody).not.toContain(hidden.id);

    async function taskWriteProblem(taskId: string) {
      const response = await updateTask(
        apiRequest("PATCH", `/api/v1/tasks/${taskId}`, {
          cookie: outsider,
          body: { title: "Hidden", version: 1 },
        }),
        { params: Promise.resolve({ taskId }) },
      );
      expect(response.status).toBe(404);
      return problemSchema.parse(await response.json()).detail;
    }
    expect
      .soft(await taskWriteProblem(hidden.id))
      .toBe(await taskWriteProblem(crypto.randomUUID()));

    async function parentProblem(parentId: string, method: "POST" | "PATCH") {
      const response =
        method === "POST"
          ? await addTask(
              apiRequest("POST", "/api/v1/projects/OPEN/tasks", {
                cookie: outsider,
                body: { title: "Without a visible parent", parentId },
              }),
              project("OPEN"),
            )
          : await updateTask(
              apiRequest("PATCH", path, {
                cookie: outsider,
                body: { parentId, version: visible.version + 1 },
              }),
              visibleParams,
            );
      expect(response.status).toBe(400);
      return problemSchema.parse(await response.json()).errors;
    }
    for (const method of ["POST", "PATCH"] as const) {
      expect
        .soft(await parentProblem(hidden.key, method))
        .toEqual(await parentProblem("MISSING-1", method));
    }
  });

  it("does not create a project when its initial audience contains an unknown account", async () => {
    const cookie = await cookieFor("manager");
    const created = await POST(
      apiRequest("POST", "/api/v1/projects", {
        cookie,
        body: {
          key: "REST",
          name: "Restricted project",
          visibility: "restricted",
          directGrantAccountIds: [crypto.randomUUID()],
        },
      }),
      undefined,
    );
    expect(created.status).toBe(400);
    const read = await getOne(
      apiRequest("GET", "/api/v1/projects/REST", { cookie }),
      project("REST"),
    );
    expect(read.status).toBe(404);
  });

  it("applies and audits explicit grants while preserving account permissions and token limits", async () => {
    const manager = await createTestAccount({ email: "manager@example.com", role: "manager" });
    const managerCookie = await signInCookie("manager@example.com");
    const viewer = await createTestAccount({ email: "viewer@example.com", role: "viewer" });
    const viewerCookie = await signInCookie("viewer@example.com");
    const admin = await cookieFor("admin");
    const grantedAgent = await createTestAgent({ name: "Granted" });
    const limitedAgent = await createTestAgent({ name: "Token limited", projectIds: [] });
    const ungrantedAgent = await createTestAgent({ name: "Ungrant" });
    const grantedToken = await createTestToken(grantedAgent.id);
    const limitedToken = await createTestToken(limitedAgent.id);
    const ungrantedToken = await createTestToken(ungrantedAgent.id);

    const created = await POST(
      apiRequest("POST", "/api/v1/projects", {
        cookie: managerCookie,
        body: { key: "REST", name: "Restricted project", visibility: "restricted" },
      }),
      undefined,
    );
    expect(created.status).toBe(201);
    const target = projectSchema.parse(await created.json());
    const enableSprints = await PATCH(
      apiRequest("PATCH", "/api/v1/projects/REST", {
        cookie: managerCookie,
        body: { version: 1, sprintsEnabled: true },
      }),
      project("REST"),
    );
    expect(enableSprints.status).toBe(200);
    const task = await addTask(
      apiRequest("POST", "/api/v1/projects/REST/tasks", {
        cookie: managerCookie,
        body: { title: "Restricted task" },
      }),
      project("REST"),
    );
    expect(task.status).toBe(201);
    const ticket = taskSchema.parse(await task.json());
    const projectReads = {
      columns,
      epics,
      labels,
      sprints,
      tasks,
      backlog,
    };
    const taskReads = { comments, activity, "bug-reports": taskReports };
    async function readStatuses(cookie: string) {
      return Promise.all([
        ...Object.entries(projectReads).map(
          async ([segment, route]) =>
            (
              await route(
                apiRequest("GET", `/api/v1/projects/REST/${segment}`, { cookie }),
                project("REST"),
              )
            ).status,
        ),
        ...Object.entries(taskReads).map(
          async ([segment, route]) =>
            (
              await route(apiRequest("GET", `/api/v1/tasks/${ticket.id}/${segment}`, { cookie }), {
                params: Promise.resolve({ taskId: ticket.id }),
              })
            ).status,
        ),
      ]);
    }
    expect(new Set(await readStatuses(viewerCookie))).toEqual(new Set([404]));
    const accessPath = "/api/v1/projects/REST/access";
    const getPath = "/api/v1/projects/REST";
    const changeGrant = (method: "POST" | "DELETE", accountId: string, cookie: string) =>
      (method === "POST" ? grant : revoke)(
        apiRequest(method, `${accessPath}/${accountId}`, { cookie }),
        { params: Promise.resolve({ projectId: target.id, accountId }) },
      );

    expect((await changeGrant("POST", viewer.id, viewerCookie)).status).toBe(403);
    expect(
      (await getOne(apiRequest("GET", getPath, { cookie: admin }), project("REST"))).status,
    ).toBe(404);
    for (const recipient of [viewer, grantedAgent, limitedAgent]) {
      expect((await changeGrant("POST", recipient.id, managerCookie)).status).toBe(200);
    }
    expect((await changeGrant("POST", viewer.id, managerCookie)).status).toBe(200);
    expect(new Set(await readStatuses(viewerCookie))).toEqual(new Set([200]));
    const access = await getAccess(
      apiRequest("GET", accessPath, { cookie: managerCookie }),
      project("REST"),
    );
    expect(access.status).toBe(200);
    const grants = projectAccessSchema.parse(await access.json());
    expect(grants.visibility).toBe("restricted");
    expect(grants.directGrants.map((account) => account.id)).toContain(grantedAgent.id);
    expect(
      (await getOne(apiRequest("GET", getPath, { cookie: viewerCookie }), project("REST"))).status,
    ).toBe(200);
    expect(
      (
        await PATCH(
          apiRequest("PATCH", getPath, {
            cookie: viewerCookie,
            body: { name: "Denied", version: 1 },
          }),
          project("REST"),
        )
      ).status,
    ).toBe(403);
    expect((await getOne(bearerRequest(getPath, grantedToken.token), project("REST"))).status).toBe(
      200,
    );
    expect((await getOne(bearerRequest(getPath, limitedToken.token), project("REST"))).status).toBe(
      403,
    );
    expect(
      (await getOne(bearerRequest(getPath, ungrantedToken.token), project("REST"))).status,
    ).toBe(404);

    expect((await changeGrant("DELETE", viewer.id, managerCookie)).status).toBe(204);
    expect((await changeGrant("DELETE", viewer.id, managerCookie)).status).toBe(204);
    expect(
      (await getOne(apiRequest("GET", getPath, { cookie: viewerCookie }), project("REST"))).status,
    ).toBe(404);

    expect(new Set(await readStatuses(viewerCookie))).toEqual(new Set([404]));
    const audited = await getDb().select().from(auditLog).where(eq(auditLog.entityId, target.id));
    expect(audited.filter((entry) => entry.action.startsWith("project.access_"))).toHaveLength(5);
    expect(audited).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          actorAccountId: manager.id,
          action: "project.access_revoked",
          data: { accountId: viewer.id },
        }),
        expect.objectContaining({
          actorAccountId: manager.id,
          action: "project.access_granted",
          data: { accountId: grantedAgent.id },
        }),
      ]),
    );
  });

  it("create, list, read by key, update, conflict, archive and unarchive", async () => {
    const cookie = await cookieFor("manager");

    const created = await POST(
      apiRequest("POST", "/api/v1/projects", { cookie, body: { key: "OPA", name: "Opanel" } }),
      undefined,
    );
    expect(created.status).toBe(201);
    const opa = projectSchema.parse(await created.json());

    const list = await GET(apiRequest("GET", "/api/v1/projects", { cookie }), undefined);
    expect(projectPageSchema.parse(await list.json()).items.map((item) => item.key)).toEqual([
      "OPA",
    ]);

    const byKey = await getOne(
      apiRequest("GET", "/api/v1/projects/OPA", { cookie }),
      project("OPA"),
    );
    expect(projectSchema.parse(await byKey.json())).toEqual(opa);

    const updated = await PATCH(
      apiRequest("PATCH", `/api/v1/projects/${opa.id}`, {
        cookie,
        body: { name: "New", version: 1 },
      }),
      project(opa.id),
    );
    expect(updated.status).toBe(200);
    expect(projectSchema.parse(await updated.json()).version).toBe(2);

    const stale = await PATCH(
      apiRequest("PATCH", "/api/v1/projects/OPA", { cookie, body: { name: "Old", version: 1 } }),
      project("OPA"),
    );
    expect(stale.status).toBe(409);
    expect(versionConflictSchema.parse(await stale.json()).current.name).toBe("New");

    const archived = await archive(
      apiRequest("POST", "/api/v1/projects/OPA/archive", { cookie }),
      project("OPA"),
    );
    expect(archived.status).toBe(200);
    expect(projectSchema.parse(await archived.json()).archivedAt).not.toBeNull();

    const blocked = await PATCH(
      apiRequest("PATCH", "/api/v1/projects/OPA", { cookie, body: { name: "X", version: 2 } }),
      project("OPA"),
    );
    expect(blocked.status).toBe(409);
    expect(await blocked.json()).toMatchObject({ code: "project_archived" });

    const restored = await unarchive(
      apiRequest("POST", "/api/v1/projects/OPA/unarchive", { cookie }),
      project("OPA"),
    );
    expect(projectSchema.parse(await restored.json()).archivedAt).toBeNull();
  });

  it("answers 409 project_key_taken, 400 for invalid input and 404 for an unknown project", async () => {
    const cookie = await cookieFor("admin");
    await POST(
      apiRequest("POST", "/api/v1/projects", { cookie, body: { key: "OPA", name: "O" } }),
      undefined,
    );

    const taken = await POST(
      apiRequest("POST", "/api/v1/projects", { cookie, body: { key: "OPA", name: "Other" } }),
      undefined,
    );
    const lower = await POST(
      apiRequest("POST", "/api/v1/projects", { cookie, body: { key: "web", name: "W" } }),
      undefined,
    );
    const unknown = await getOne(
      apiRequest("GET", "/api/v1/projects/NOPE", { cookie }),
      project("NOPE"),
    );

    expect(taken.status).toBe(409);
    expect(await taken.json()).toMatchObject({ code: "project_key_taken" });
    expect(lower.status).toBe(400);
    expect(unknown.status).toBe(404);
  });

  it("lets every role read, gives 403 to Viewer and Member on the four writes, and 401 without a session", async () => {
    const managerCookie = await cookieFor("manager");
    await POST(
      apiRequest("POST", "/api/v1/projects", {
        cookie: managerCookie,
        body: { key: "OPA", name: "O" },
      }),
      undefined,
    );

    const writes = (cookie?: string) => {
      const options = cookie === undefined ? {} : { cookie };
      return [
        POST(
          apiRequest("POST", "/api/v1/projects", { ...options, body: { key: "NEW", name: "N" } }),
          undefined,
        ),
        PATCH(
          apiRequest("PATCH", "/api/v1/projects/OPA", {
            ...options,
            body: { name: "Y", version: 1 },
          }),
          project("OPA"),
        ),
        archive(apiRequest("POST", "/api/v1/projects/OPA/archive", options), project("OPA")),
        unarchive(apiRequest("POST", "/api/v1/projects/OPA/unarchive", options), project("OPA")),
      ];
    };
    const reads = (cookie?: string) => {
      const options = cookie === undefined ? {} : { cookie };
      return [
        GET(apiRequest("GET", "/api/v1/projects", options), undefined),
        getOne(apiRequest("GET", "/api/v1/projects/OPA", options), project("OPA")),
      ];
    };
    const statuses = async (responses: Promise<Response>[]) =>
      (await Promise.all(responses)).map((response) => response.status);

    for (const role of ["viewer", "member"] as const) {
      const cookie = await cookieFor(role);
      expect(await statuses(writes(cookie)), role).toEqual([403, 403, 403, 403]);
      expect(await statuses(reads(cookie)), role).toEqual([200, 200]);
    }
    expect(await statuses(writes())).toEqual([401, 401, 401, 401]);
    expect(await statuses(reads())).toEqual([401, 401]);
  });
});
