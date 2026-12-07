import { formatTimestamp, type MessageKey } from "@/lib/i18n";
import type { ApiToken } from "@/lib/schemas/agents";
import type { AgentRole, AgentScope } from "@/lib/schemas/permissions";

// What the Agents page calls things (WS-077). The sentences live in the catalog (WI-189).
// Admins read the sentence; the scope codes stay the codes, and agent authors find them in
// the OpenAPI document. `EXPIRY_OPTIONS` keeps its English labels because the token-expiry
// help (WI-184) lists them; the dialog reads `agents.expiry.*`.

export const AGENT_ROLE_KEY: Readonly<Record<AgentRole, MessageKey>> = {
  qa_agent: "agents.role.qa",
  worker_agent: "agents.role.worker",
};

export const AGENT_ROLE_DESCRIPTION_KEY: Readonly<Record<AgentRole, MessageKey>> = {
  qa_agent: "agents.role.qaDescription",
  worker_agent: "agents.role.workerDescription",
};

export const SCOPE_KEY: Readonly<Record<AgentScope, MessageKey>> = {
  "projects:read": "agents.scope.projectsRead",
  "tasks:read": "agents.scope.tasksRead",
  "reports:write": "agents.scope.reportsWrite",
  "comments:write": "agents.scope.commentsWrite",
  "tasks:write": "agents.scope.tasksWrite",
};

export const TOKEN_STATUS_KEY: Readonly<Record<ApiToken["status"], MessageKey>> = {
  active: "agents.tokenStatus.active",
  expired: "agents.tokenStatus.expired",
  revoked: "agents.tokenStatus.revoked",
};

export const EXPIRY_OPTIONS = [
  { value: "30", label: "30 days" },
  { value: "90", label: "90 days" },
  { value: "365", label: "1 year" },
  { value: "never", label: "No expiry" },
] as const;

export const EXPIRY_KEY: Readonly<Record<(typeof EXPIRY_OPTIONS)[number]["value"], MessageKey>> = {
  "30": "agents.expiry.days30",
  "90": "agents.expiry.days90",
  "365": "agents.expiry.year",
  never: "agents.expiry.never",
};

const TOKEN_FAILURE: Readonly<Record<string, MessageKey>> = {
  too_many_tokens: "agents.token.tooMany",
  agent_disabled: "agents.token.disabled",
};

/** The catalog sentence for a token-creation failure, or the generic one. */
export function tokenFailureKey(code: string | null): MessageKey {
  return (code === null ? undefined : TOKEN_FAILURE[code]) ?? "agents.token.failed";
}

/** A moment in the interface language, or `never` when there is none. */
export function formatTimestampOrNever(
  language: string,
  value: string | null,
  never: string,
): string {
  return value === null ? never : formatTimestamp(language, value);
}
