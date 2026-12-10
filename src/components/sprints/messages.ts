// The sprint sentences for states the client finds itself (WI-188), shared by the board and
// the backlog. A refusal of the API reads its Problem sentence instead (WS-204).
import { type MessageKey, type T, translatorFor } from "@/lib/i18n";

const english = translatorFor("en");

/** Why a sprint confirmation can no longer be used (WS-149), in `t`'s language. */
export function sprintManagementUnavailable(archived: boolean, t: T = english): string {
  return t(archived ? "problems.project_archived" : "sprints.cannotManage");
}

/** A sub-task dragged to another section of the backlog, refused before any request. */
export const SUBTASK_STAYS: MessageKey = "sprints.subtaskStays";
