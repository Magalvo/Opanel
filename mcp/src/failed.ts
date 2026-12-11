import { McpServer } from "@modelcontextprotocol/server";

import { messageError } from "./errors";
import type { Redactor } from "./redact";
import { SERVER_INFO } from "./tools";
import { WHOAMI } from "./tools/whoami";

// The failed state (WS-234): a server that cannot start still serves, so the assistant can
// show why. It offers only `symdeck_whoami`, whose answer is the cause and its fix, and its
// instructions say the same. It makes no API call.

/** The cause, as start-up wrote it to stderr, and what to do next. */
export function failedStateText(message: string): string {
  return (
    `Symdeck's MCP server could not start, so it offers only symdeck_whoami. ${message} ` +
    "After fixing it, restart the MCP server; the Troubleshooting section of docs/mcp.md " +
    "explains each message."
  );
}

export function buildFailedServer(message: string, redact: Redactor): McpServer {
  const text = redact(failedStateText(message));
  const server = new McpServer(SERVER_INFO, { instructions: text });
  server.registerTool(
    WHOAMI.name,
    {
      title: WHOAMI.title,
      description:
        "Symdeck's MCP server could not start: call this tool to see why, and tell the " +
        "person setting it up.",
      annotations: WHOAMI.annotations,
    },
    () => messageError(text, redact),
  );
  return server;
}
