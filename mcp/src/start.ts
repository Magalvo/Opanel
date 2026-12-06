import { type AgentMe, meContract } from "@/lib/schemas/auth";

import { type ApiClient, createApiClient, type ToolFailure } from "./api";
import { readConfig } from "./config";
import { NOT_AN_AGENT } from "./errors";
import { createRedactor, type Redactor } from "./redact";
import { VERSION } from "./version";

// Start-up (WS-099 section 2): the configuration, then `GET /me`, before serving anything.

export interface StartIo {
  env: Readonly<Record<string, string | undefined>>;
  fetch: typeof fetch;
  /** Where messages go. Never stdout, which is the MCP channel. */
  stderr: { write(text: string): unknown };
}

export type Prepared = { ok: true; me: AgentMe; api: ApiClient; redact: Redactor } | { ok: false };

/** `GET /api/v1/me`, as the messages name it. */
const ME = `${meContract.method.toUpperCase()} ${meContract.path}`;

function failureMessage(failure: ToolFailure, url: string): string {
  if (failure.kind === "unreachable") return failure.message;
  if (failure.kind === "unexpected_response") {
    return `${url} does not look like a Symdeck server: ${ME} gave an unexpected answer (status ${String(failure.status)}).`;
  }
  if (failure.status === 401) {
    return "OPANEL_TOKEN was rejected: it is wrong, revoked or expired. Create a new token for the agent in Symdeck.";
  }
  if (failure.code === "agent_disabled") {
    return "The agent account of OPANEL_TOKEN is disabled. An Admin can enable it in Symdeck.";
  }
  return `${ME} failed: ${String(failure.status)} ${failure.code} (request ${failure.requestId}).`;
}

export async function prepare(io: StartIo): Promise<Prepared> {
  const fail = (message: string, redact: Redactor = (text) => text): Prepared => {
    io.stderr.write(`symdeck-mcp: ${redact(message)}\n`);
    return { ok: false };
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
