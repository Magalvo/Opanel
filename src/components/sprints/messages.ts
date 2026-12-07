// The sentences of the sprint rules (WS-143 section 3, WS-144 section 9), shared by the task
// page, the board and the backlog, so each refusal reads the same everywhere.
import { ApiFailure } from "@/lib/api-client";
import { type MessageKey, type T, translatorFor } from "@/lib/i18n";

/** What to do about each refusal of the sprint rules (WS-143 section 3), in the catalog. */
const SPRINT_RULES: Readonly<Record<string, MessageKey>> = {
  no_active_sprint: "sprintRules.no_active_sprint",
  subtask_follows_parent: "sprintRules.subtask_follows_parent",
  sprint_completed: "sprintRules.sprint_completed",
  sprints_disabled: "sprintRules.sprints_disabled",
};

const english = translatorFor("en");

/**
 * The sentence for a refusal of the sprint rules; `null` for any other failure. In the
 * language of `t`, English without it (WI-184).
 */
export function sprintRuleSentence(failure: unknown, t: T = english): string | null {
  if (!(failure instanceof ApiFailure) || failure.code === null) return null;
  const key = SPRINT_RULES[failure.code];
  return key === undefined ? null : t(key);
}

// The other sprint sentences (WI-188): keys, which each caller resolves with its own `t`.

/** Another sprint is active: refused when starting one, or turning sprints off. */
export const SPRINT_ACTIVE: MessageKey = "sprints.activeSprint";

/** A start of a sprint that is no longer planned. */
export const SPRINT_NOT_PLANNED: MessageKey = "sprints.notPlanned";

/** A completion of a sprint that is no longer active. */
export const SPRINT_NOT_ACTIVE: MessageKey = "sprints.notActive";

/** Why a sprint confirmation can no longer be used (WS-149), in `t`'s language. */
export function sprintManagementUnavailable(archived: boolean, t: T = english): string {
  return t(archived ? "board.projectArchived" : "sprints.cannotManage");
}

/** A sub-task dragged to another section of the backlog, refused before any request. */
export const SUBTASK_STAYS: MessageKey = "sprints.subtaskStays";
