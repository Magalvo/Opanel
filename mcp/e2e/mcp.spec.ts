import { spawn } from "node:child_process";

import { expect, test } from "@playwright/test";

import { agentMeSchema } from "@/lib/schemas/auth";

import { agentWithToken, environment, SERVER, startServer } from "./agent";

// WS-099 tests E1 to E3: the built server, started over stdio by the SDK's own client,
// against the running app with a real agent token.

/** Runs the server to its exit, as an assistant would start it, and keeps its stderr. */
function runToExit(
  token: string,
): Promise<{ code: number | null; stderr: string; stdout: string }> {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [SERVER], { env: environment(token) });
    let stderr = "";
    let stdout = "";
    child.stderr.on("data", (chunk: Buffer) => (stderr += chunk.toString()));
    child.stdout.on("data", (chunk: Buffer) => (stdout += chunk.toString()));
    child.on("error", reject);
    child.on("close", (code) => {
      resolve({ code, stderr, stdout });
    });
  });
}

test("an agent's assistant lists its tools and asks who it is, then a revoked token stops it", async ({
  request,
}) => {
  const agent = await agentWithToken(request);

  const { client, stderr } = await startServer(agent.token);
  try {
    // E1: the tools of a qa_agent (WS-100 adds the read tools, WS-104 the comment, WS-105
    // the bug report, WS-132 the reads of the backlog, labels, epics, search and activity,
    // WS-143 the sprints).
    const { tools } = await client.listTools();
    expect(tools.map((tool) => tool.name)).toEqual([
      "symdeck_whoami",
      "symdeck_list_projects",
      "symdeck_get_board",
      "symdeck_get_backlog",
      "symdeck_list_labels",
      "symdeck_list_epics",
      "symdeck_list_sprints",
      "symdeck_list_teams",
      "symdeck_find_people",
      "symdeck_search_tasks",
      "symdeck_get_task",
      "symdeck_get_task_activity",
      "symdeck_add_comment",
      "symdeck_submit_bug_report",
    ]);

    // E2: the agent, as the API knows it.
    const result = await client.callTool({ name: "symdeck_whoami", arguments: {} });
    expect(result.isError).not.toBe(true);
    expect(agentMeSchema.parse(result.structuredContent)).toEqual({
      id: agent.agentId,
      kind: "agent",
      name: agent.name,
      role: "qa_agent",
      permissions: agent.scopes,
      projectIds: null,
    });
    expect(JSON.stringify(result)).not.toContain(agent.token);
  } finally {
    await client.close();
  }
  expect(stderr()).not.toContain(agent.token);

  // E3: a revoked token stops the server at start, with a message that never holds it.
  await agent.revoke();
  const run = await runToExit(agent.token);
  expect(run.code).toBe(1);
  expect(run.stderr).toMatch(/OPANEL_TOKEN was rejected/);
  expect(run.stderr).not.toContain(agent.token);
  expect(run.stdout).toBe("");
});
