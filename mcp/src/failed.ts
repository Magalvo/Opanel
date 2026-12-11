import { McpServer } from "@modelcontextprotocol/server";

import { VERSION } from "./version";

// The failed state (WS-234): a server that cannot start still serves, so the assistant can
// show why. It offers only `symdeck_whoami`, whose answer is the cause and its fix, and its
// instructions say the same. It makes no API call.

/** The cause, as start-up wrote it to stderr (already redacted), and what to do next. */
export function failedStateText(message: string): string {
  return (
    `Symdeck's MCP server could not start, so it offers only symdeck_whoami. ${message} ` +
    "After fixing it, restart the MCP server; the Troubleshooting section of docs/mcp.md " +
    "explains each message."
  );
}

export function buildFailedServer(message: string): McpServer {
  const text = failedStateText(message);
  const server = new McpServer({ name: "symdeck", version: VERSION }, { instructions: text });
  server.registerTool(
    "symdeck_whoami",
    {
      title: "Who am I in Symdeck",
      description:
        "Symdeck's MCP server could not start: call this tool to see why, and tell the " +
        "person setting it up.",
      annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true },
    },
    () => ({ isError: true, content: [{ type: "text", text }] }),
  );
  return server;
}
