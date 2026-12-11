import { eq } from "drizzle-orm";
import { afterEach, describe, expect, it } from "vitest";

import { projectTeamGrantPageSchema } from "@/lib/schemas/project-access";
import { projectPageSchema, projectSchema } from "@/lib/schemas/projects";
import { taskListItemPageSchema } from "@/lib/schemas/tasks";
import { teamSchema } from "@/lib/schemas/teams";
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
import { type FrameReader, readFrames } from "@/server/http/event-stream-testing";
import { closeEventHub } from "@/server/services/event-hub";

import { GET as search } from "../tasks/route";
import { DELETE as removeMember } from "../teams/[teamId]/members/[accountId]/route";
import { POST as addMember } from "../teams/[teamId]/members/route";
import { DELETE as deleteTeam } from "../teams/[teamId]/route";
import { POST as createTeam } from "../teams/route";
import {
  DELETE as revokeDirect,
  POST as grantDirect,
} from "./[projectId]/access/[accountId]/route";
import {
  DELETE as revokeTeamGrant,
  POST as grantTeamAccess,
} from "./[projectId]/access/teams/[teamId]/route";
import { GET as listGrants } from "./[projectId]/access/teams/route";
import { GET as events } from "./[projectId]/events/route";
import { GET as getProject, PATCH as patchProject } from "./[projectId]/route";
import { POST as createTask } from "./[projectId]/tasks/route";
import { POST as createProject, GET as listProjects } from "./route";

const streams: FrameReader[] = [];

afterEach(async () => {
  await Promise.all(streams.splice(0).map((stream) => stream.cancel()));
  await closeEventHub();
});

async function setup() {
  const manager = await createTestAccount({
    name: "Manager",
    email: "manager@example.com",
    role: "manager",
  });
  const member = await createTestAccount({
    name: "Member",
    email: "member@example.com",
    role: "member",
  });
  const managerCookie = await signInCookie("manager@example.com");
  const memberCookie = await signInCookie("member@example.com");
  const projectId = "REST";
  const projectParams = { params: Promise.resolve({ projectId }) };
  const projectPath = "/api/v1/projects/REST";
  const project = await createProject(
    apiRequest("POST", "/api/v1/projects", {
      cookie: managerCookie,
      body: { key: projectId, name: "Restricted project", visibility: "restricted" },
    }),
    undefined,
  );
  expect(project.status).toBe(201);
  const projectUuid = projectSchema.parse(await project.json()).id;
  const team = await makeTeam(managerCookie, "Frontend");
  return {
    manager,
    managerCookie,
    memberCookie,
    member,
    team,
    projectId,
    projectUuid,
    projectPath,
    projectParams,
  };
}

async function makeTeam(cookie: string, name: string) {
  const response = await createTeam(
    apiRequest("POST", "/api/v1/teams", { cookie, body: { name } }),
    undefined,
  );
  expect(response.status).toBe(201);
  return teamSchema.parse(await response.json());
}

describe("restricted project team grants", () => {
  it("applies current membership to discovery, search and reads while preserving role limits", async () => {
    const { managerCookie, memberCookie, member, team, projectId, projectPath, projectParams } =
      await setup();
    const ticket = await createTask(
      apiRequest("POST", `${projectPath}/tasks`, {
        cookie: managerCookie,
        body: { title: "Team-visible ticket" },
      }),
      projectParams,
    );
    expect(ticket.status).toBe(201);

    async function expectReachable(allowed: boolean) {
      const read = await getProject(
        apiRequest("GET", projectPath, { cookie: memberCookie }),
        projectParams,
      );
      expect(read.status).toBe(allowed ? 200 : 404);
      const list = await listProjects(
        apiRequest("GET", "/api/v1/projects", { cookie: memberCookie }),
        undefined,
      );
      expect(projectPageSchema.parse(await list.json()).items.map(({ key }) => key)).toEqual(
        allowed ? [projectId] : [],
      );
      const found = await search(
        apiRequest("GET", "/api/v1/tasks?q=Team-visible", { cookie: memberCookie }),
        undefined,
      );
      expect(
        taskListItemPageSchema.parse(await found.json()).items.map(({ title }) => title),
      ).toEqual(allowed ? ["Team-visible ticket"] : []);
    }

    await expectReachable(false);
    const granted = await grantTeamAccess(
      apiRequest("POST", `${projectPath}/access/teams/${team.id}`, { cookie: managerCookie }),
      { params: Promise.resolve({ projectId, teamId: team.id }) },
    );
    expect(granted.status).toBe(200);
    await expectReachable(false);

    const membersPath = `/api/v1/teams/${team.id}/members`;
    const joined = await addMember(
      apiRequest("POST", membersPath, { cookie: managerCookie, body: { accountId: member.id } }),
      { params: Promise.resolve({ teamId: team.id }) },
    );
    expect(joined.status).toBe(200);
    await expectReachable(true);
    const edit = await patchProject(
      apiRequest("PATCH", projectPath, { cookie: memberCookie, body: { name: "New", version: 1 } }),
      projectParams,
    );
    expect(edit.status).toBe(403);

    const left = await removeMember(
      apiRequest("DELETE", `${membersPath}/${member.id}`, { cookie: managerCookie }),
      { params: Promise.resolve({ teamId: team.id, accountId: member.id }) },
    );
    expect(left.status).toBe(204);
    await expectReachable(false);
  });

  it("restricts grant management and lists and audits effective team grants", async () => {
    const {
      manager,
      managerCookie,
      memberCookie,
      team,
      projectId,
      projectUuid,
      projectPath,
      projectParams,
    } = await setup();
    const backend = await makeTeam(managerCookie, "Backend");
    await createTestAccount({ email: "outsider@example.com", role: "manager" });
    const outsiderCookie = await signInCookie("outsider@example.com");
    const path = `${projectPath}/access/teams`;
    const change = (method: "POST" | "DELETE", teamId: string, cookie = managerCookie) =>
      (method === "POST" ? grantTeamAccess : revokeTeamGrant)(
        apiRequest(method, `${path}/${teamId}`, { cookie }),
        { params: Promise.resolve({ projectId, teamId }) },
      );
    expect((await change("POST", team.id, memberCookie)).status).toBe(403);
    expect((await change("DELETE", team.id, memberCookie)).status).toBe(403);
    expect((await change("POST", team.id, outsiderCookie)).status).toBe(404);
    expect((await change("DELETE", team.id, outsiderCookie)).status).toBe(404);
    expect(
      (await listGrants(apiRequest("GET", path, { cookie: memberCookie }), projectParams)).status,
    ).toBe(403);
    expect(
      (await listGrants(apiRequest("GET", path, { cookie: outsiderCookie }), projectParams)).status,
    ).toBe(404);
    const agent = await createTestAgent();
    const { token } = await createTestToken(agent.id);
    expect((await listGrants(bearerRequest(path, token), projectParams)).status).toBe(403);
    expect((await change("POST", crypto.randomUUID())).status).toBe(400);

    const openPath = "/api/v1/projects/OPEN";
    expect(
      (
        await createProject(
          apiRequest("POST", "/api/v1/projects", {
            cookie: managerCookie,
            body: { key: "OPEN", name: "Open project" },
          }),
          undefined,
        )
      ).status,
    ).toBe(201);
    const openList = await listGrants(
      apiRequest("GET", `${openPath}/access/teams`, { cookie: managerCookie }),
      {
        params: Promise.resolve({ projectId: "OPEN" }),
      },
    );
    expect(openList.status).toBe(200);
    expect(projectTeamGrantPageSchema.parse(await openList.json())).toEqual({
      items: [],
      nextCursor: null,
    });
    for (const [method, handler] of [
      ["POST", grantTeamAccess],
      ["DELETE", revokeTeamGrant],
    ] as const) {
      expect(
        (
          await handler(
            apiRequest(method, `${openPath}/access/teams/${team.id}`, { cookie: managerCookie }),
            { params: Promise.resolve({ projectId: "OPEN", teamId: team.id }) },
          )
        ).status,
      ).toBe(400);
    }

    for (const id of [team.id, backend.id, team.id]) {
      expect((await change("POST", id)).status).toBe(200);
    }
    const page = async (cursor = "") => {
      const request = apiRequest("GET", `${path}?limit=1${cursor}`, { cookie: managerCookie });
      const response = await listGrants(request, projectParams);
      expect(response.status).toBe(200);
      return projectTeamGrantPageSchema.parse(await response.json());
    };
    const first = await page();
    expect(first.items).toEqual([{ id: backend.id, name: "Backend" }]);
    expect(first.nextCursor).toBeTruthy();
    expect(await page(`&cursor=${encodeURIComponent(first.nextCursor ?? "")}`)).toEqual({
      items: [{ id: team.id, name: "Frontend" }],
      nextCursor: null,
    });
    expect((await change("DELETE", team.id)).status).toBe(204);
    expect((await change("DELETE", team.id)).status).toBe(204);
    expect(await page()).toEqual({
      items: [{ id: backend.id, name: "Backend" }],
      nextCursor: null,
    });

    const rows = await getDb()
      .select()
      .from(auditLog)
      .where(eq(auditLog.entityId, projectUuid))
      .orderBy(auditLog.id);
    expect(
      rows
        .filter(({ action }) => action.startsWith("project.team_access_"))
        .map(({ actorAccountId, action, data }) => ({ actorAccountId, action, data })),
    ).toEqual([
      {
        actorAccountId: manager.id,
        action: "project.team_access_granted",
        data: { teamId: team.id },
      },
      {
        actorAccountId: manager.id,
        action: "project.team_access_granted",
        data: { teamId: backend.id },
      },
      {
        actorAccountId: manager.id,
        action: "project.team_access_revoked",
        data: { teamId: team.id },
      },
    ]);
  });

  it.each([
    { change: "remove member and rejoin", extra: "none", closes: true, reachable: true },
    { change: "remove member", extra: "direct", closes: false, reachable: true },
    { change: "revoke team", extra: "none", closes: true, reachable: false },
    { change: "delete team", extra: "none", closes: true, reachable: false },
    { change: "delete team", extra: "another team", closes: false, reachable: true },
    { change: "revoke direct", extra: "direct", closes: false, reachable: true },
  ])(
    "applies Live sync after $change with extra grant: $extra",
    async ({ change, extra, closes, reachable }) => {
      const {
        manager,
        managerCookie,
        memberCookie,
        member,
        team,
        projectId,
        projectUuid,
        projectPath,
        projectParams,
      } = await setup();
      const teamPath = `/api/v1/teams/${team.id}`;
      const teamParams = { params: Promise.resolve({ teamId: team.id }) };
      const memberParams = { params: Promise.resolve({ teamId: team.id, accountId: member.id }) };
      const grantPath = `${projectPath}/access/teams/${team.id}`;
      const grantParams = { params: Promise.resolve({ projectId, teamId: team.id }) };
      const directPath = `${projectPath}/access/${member.id}`;
      const directParams = { params: Promise.resolve({ projectId, accountId: member.id }) };
      const request = (method: "POST" | "DELETE", path: string) =>
        apiRequest(method, path, { cookie: managerCookie });
      const join = (teamId: string) =>
        addMember(
          apiRequest("POST", `/api/v1/teams/${teamId}/members`, {
            cookie: managerCookie,
            body: { accountId: member.id },
          }),
          { params: Promise.resolve({ teamId }) },
        );
      expect((await join(team.id)).status).toBe(200);
      expect((await grantTeamAccess(request("POST", grantPath), grantParams)).status).toBe(200);
      if (extra === "direct") {
        expect((await grantDirect(request("POST", directPath), directParams)).status).toBe(200);
      }
      if (extra === "another team") {
        const another = await makeTeam(managerCookie, "Also granted");
        expect((await join(another.id)).status).toBe(200);
        expect(
          (
            await grantTeamAccess(request("POST", `${projectPath}/access/teams/${another.id}`), {
              params: Promise.resolve({ projectId, teamId: another.id }),
            })
          ).status,
        ).toBe(200);
      }

      const openStream = async (cookie: string) => {
        const response = await events(
          apiRequest("GET", `${projectPath}/events`, { cookie }),
          projectParams,
        );
        expect(response.status).toBe(200);
        const stream = readFrames(response);
        streams.push(stream);
        return stream;
      };
      const stream = await openStream(memberCookie);
      const unaffected = await openStream(managerCookie);
      const publishTicket = async (title: string) => {
        const created = await createTask(
          apiRequest("POST", `${projectPath}/tasks`, { cookie: managerCookie, body: { title } }),
          projectParams,
        );
        expect(created.status).toBe(201);
      };
      await publishTicket("Before revocation");
      expect(await stream.nextEvent()).toMatchObject({ event: "task.created" });
      expect(await unaffected.nextEvent()).toMatchObject({ event: "task.created" });

      if (change.startsWith("remove member")) {
        const removed = await removeMember(
          request("DELETE", `${teamPath}/members/${member.id}`),
          memberParams,
        );
        expect(removed.status).toBe(204);
        if (change === "remove member and rejoin") {
          expect((await join(team.id)).status).toBe(200);
        }
      } else if (change === "revoke team") {
        expect((await revokeTeamGrant(request("DELETE", grantPath), grantParams)).status).toBe(204);
      } else if (change === "delete team") {
        expect((await deleteTeam(request("DELETE", teamPath), teamParams)).status).toBe(204);
        const rows = await getDb()
          .select()
          .from(auditLog)
          .where(eq(auditLog.entityId, projectUuid));
        expect(rows).toContainEqual(
          expect.objectContaining({
            action: "project.team_access_revoked",
            actorAccountId: manager.id,
            data: { teamId: team.id },
          }),
        );
      } else {
        expect((await revokeDirect(request("DELETE", directPath), directParams)).status).toBe(204);
      }
      await publishTicket("After revocation");
      const next = await stream.nextEvent();
      if (closes) expect(next).toBe("closed");
      else expect(next).toMatchObject({ event: "task.created" });
      expect(await unaffected.nextEvent()).toMatchObject({ event: "task.created" });

      const read = await getProject(
        apiRequest("GET", projectPath, { cookie: memberCookie }),
        projectParams,
      );
      expect(read.status).toBe(reachable ? 200 : 404);
    },
  );
});
