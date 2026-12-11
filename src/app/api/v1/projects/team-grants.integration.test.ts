import { describe, expect, it } from "vitest";

import { projectPageSchema } from "@/lib/schemas/projects";
import { taskListItemPageSchema } from "@/lib/schemas/tasks";
import { teamSchema } from "@/lib/schemas/teams";
import { apiRequest, createTestAccount, signInCookie } from "@/server/auth/testing";

import { GET as search } from "../tasks/route";
import { DELETE as removeMember } from "../teams/[teamId]/members/[accountId]/route";
import { POST as addMember } from "../teams/[teamId]/members/route";
import { POST as createTeam } from "../teams/route";
import { GET as getProject, PATCH as patchProject } from "./[projectId]/route";
import { POST as createTask } from "./[projectId]/tasks/route";
import { POST as createProject, GET as listProjects } from "./route";

async function setup() {
  await createTestAccount({ name: "Manager", email: "manager@example.com", role: "manager" });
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
  const response = await createTeam(
    apiRequest("POST", "/api/v1/teams", { cookie: managerCookie, body: { name: "Frontend" } }),
    undefined,
  );
  expect(response.status).toBe(201);
  const team = teamSchema.parse(await response.json());
  return { managerCookie, memberCookie, member, team, projectId, projectPath, projectParams };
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
    const { POST: grantTeam } = await import("./[projectId]/access/teams/[teamId]/route");
    const granted = await grantTeam(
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
});
