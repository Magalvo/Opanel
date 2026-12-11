import { expect, test } from "@playwright/test";

import { agentMeSchema } from "@/lib/schemas/auth";

import { agentWithToken, startServer } from "./agent";

// WS-099 tests E1 to E3: the built server, started over stdio by the SDK's own client,
// against the running app with a real agent token.

test("an agent's assistant lists its tools and asks who it is, then a revoked token names its cause", async ({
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

  // E3, the failed state (WS-234 test 6): a revoked token still completes the handshake, but
  // offers only symdeck_whoami, whose answer names the cause; nothing holds the token.
  await agent.revoke();
  const failed = await startServer(agent.token);
  try {
    const { tools } = await failed.client.listTools();
    expect(tools.map((tool) => tool.name)).toEqual(["symdeck_whoami"]);
    expect(failed.client.getInstructions()).toMatch(/OPANEL_TOKEN was rejected/);

    const result = await failed.client.callTool({ name: "symdeck_whoami", arguments: {} });
    expect(result.isError).toBe(true);
    expect(JSON.stringify(result.content)).toMatch(/OPANEL_TOKEN was rejected/);
    expect(JSON.stringify(result)).not.toContain(agent.token);
  } finally {
    await failed.client.close();
  }
  expect(failed.stderr()).toMatch(/symdeck-mcp: OPANEL_TOKEN was rejected/);
  expect(failed.stderr()).not.toContain(agent.token);
});
