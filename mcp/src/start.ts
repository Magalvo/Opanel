import type { McpServer } from "@modelcontextprotocol/server";

import { type AgentMe, meContract } from "@/lib/schemas/auth";

import { type ApiClient, createApiClient, type ToolFailure } from "./api";
import { readConfig } from "./config";
import { NOT_AN_AGENT } from "./errors";
import { buildFailedServer } from "./failed";
import { createRedactor, type Redactor } from "./redact";
import { buildServer, TOOLS } from "./tools";
import { VERSION } from "./version";

// Start-up (WS-099 section 2): the configuration, then `GET /me`, before serving anything.
// A failure is served too, in the failed state (WS-234).

export interface StartIo {
  env: Readonly<Record<string, string | undefined>>;
  fetch: typeof fetch;
  /** Where messages go. Never stdout, which is the MCP channel. */
  stderr: { write(text: string): unknown };
}

/**
 * A failure carries its sentence, as written to stderr and already redacted, and the
 * redactor, which is the identity when the configuration held no valid token.
 */
export type Prepared =
  | { ok: true; me: AgentMe; api: ApiClient; redact: Redactor }
  | { ok: false; message: string; redact: Redactor };

/** `GET /api/v1/me`, as the messages name it. */
const ME = `${meContract.method.toUpperCase()} ${meContract.path}`;

function failureMessage(failure: ToolFailure, url: string): string {
  if (failure.kind === "unreachable") return failure.message;
  if (failure.kind === "unexpected_response") {
    return `${url} does not look like a Symdeck server: ${ME} gave an unexpected answer (status ${String(failure.status)}).`;
  }
  if (failure.status === 401) {
    // The API answers 401 for both (WS-215 follow-up, WS-234 decision 3).
    return (
      "OPANEL_TOKEN was rejected: it is wrong, revoked or expired, or its agent account is " +
      "disabled. Create a new token for the agent in Symdeck, or ask an Admin to enable the agent."
    );
  }
  if (failure.code === "agent_disabled") {
    return "The agent account of OPANEL_TOKEN is disabled. An Admin can enable it in Symdeck.";
  }
  return `${ME} failed: ${String(failure.status)} ${failure.code} (request ${failure.requestId}).`;
}

export async function prepare(io: StartIo): Promise<Prepared> {
  const fail = (message: string, redact: Redactor = (text) => text): Prepared => {
    const redacted = redact(message);
    io.stderr.write(`symdeck-mcp: ${redacted}\n`);
    return { ok: false, message: redacted, redact };
  };

  const read = readConfig(io.env);
  if (!read.ok) return fail(read.message);
  const { url, token } = read.config;
  const redact = createRedactor(token);
  if (read.warning !== null) io.stderr.write(`symdeck-mcp: ${redact(read.warning)}\n`);

  const api = createApiClient({ baseUrl: url, token, fetch: io.fetch, version: VERSION });
  const me = await api.call(meContract);
  if (!me.ok) return fail(failureMessage(me.error, url), redact);
  if (me.value.kind !== "agent") {
    return fail(NOT_AN_AGENT, redact);
  }
  return { ok: true, me: me.value, api, redact };
}

/** The server to serve: the agent's tools, or the failed state that names the cause. */
export function serverFor(prepared: Prepared): McpServer {
  if (!prepared.ok) return buildFailedServer(prepared.message, prepared.redact);
  const { api, redact, me } = prepared;
  return buildServer(TOOLS, { api, redact }, me.permissions);
}
