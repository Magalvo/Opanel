import type { Severity } from "@/lib/schemas/bug-reports";
import type { LabelRef } from "@/lib/schemas/labels";
import type { SprintState } from "@/lib/schemas/sprints";
import {
  RECORDED_TASK_FIELDS,
  sameFieldValue,
  TASK_FIELDS,
  type TaskFieldColumn,
  type TaskFieldName,
} from "@/lib/schemas/task-fields";
import {
  ONLY_BUGS,
  type Priority,
  type TaskType,
  type UpdateTaskRequest,
} from "@/lib/schemas/tasks";
import type { Actor } from "@/server/auth/actor";
import {
  accountInactive,
  type ApiError,
  invalidRequest,
  sprintCompleted,
  sprintsDisabled,
  tooManySubtasks,
} from "@/server/http/errors";

import type { Wanted } from "./sprint-placement";
import { placeChangeEvents, type TaskEvent, type TaskPlace } from "./task-events";

// The task-change module (WT-20 decision 6, WS-168): the rules of updating a task. Pure: the
// service takes the locks and reads the facts; this answers the new values and the history
// entries, or the rule that failed; the service writes what it answers.

/** At most this many live sub-tasks per parent (WT-09 decision 3). */
export const MAX_SUBTASKS = 100;
export const SUBTASK_EPIC = "A sub-task's epic is its parent's.";
export const SUBTASK_SPRINT = "A sub-task's sprint is its parent's.";

/** The locked task, read by its column names: the service's row fits it as it is. */
export interface ChangingTask {
  id: string;
  project_id: string;
  version: number;
  title: string;
  description: string;
  type: TaskType;
  severity: Severity | null;
  priority: Priority;
  due_date: string | null;
  story_points: number | null;
  assignee_team_id: string | null;
  assignee_account_id: string | null;
  epic_id: string | null;
  parent_task_id: string | null;
  sprint_id: string | null;
  sprint_state: SprintState | null;
  column_id: string | null;
  labels: readonly LabelRef[];
}

/** A task as the parent rules read it. */
export interface ParentTask {
  id: string;
  project_id: string;
  parent_task_id: string | null;
  epic_id: string | null;
  sprint_id: string | null;
  sprint_state: SprintState | null;
}

/** A label as the history writes it: id and name (WS-107 section 5). */
export interface NamedLabel {
  id: string;
  name: string;
}

/** What the service read for `checkUpdate`. */
export interface CheckFacts {
  sprintsEnabled: boolean;
  /**
   * The parent after the write, as read: the live task `parentId` names, else the task's own
   * parent when `parentId` is not sent; undefined when there is none.
   */
  parent?: ParentTask | undefined;
  /** When `parentId` names a live task: the live sub-tasks of the task, and of that task. */
  subtasks?: { ofTask: number; ofParent: number } | undefined;
}

/** What the service read for `decideUpdate`. A fact it did not read counts as missing. */
export interface DecideFacts {
  actor: Actor;
  /** The parent `checkUpdate` answered. */
  parent: ParentTask | undefined;
  /** The task's place after the write: kept, or what `placeFor` answered. */
  placement: TaskPlace;
  /** Whether the team `assigneeTeamId` names exists. */
  teamExists?: boolean | undefined;
  /** The account `assigneeAccountId` names, if it is a person; `null` if not. */
  person?: { active: boolean } | null | undefined;
  /** Whether the epic `epicId` names is the project's. */
  epicInProject?: boolean | undefined;
  /** The project's labels among `labelIds`. */
  labels?: readonly NamedLabel[] | undefined;
}

/** The update cannot be applied to the version it is based on (`409 version_conflict`). */
export interface Stale {
  kind: "stale";
}

/** A rule refused the update with this problem. */
export interface Refused {
  kind: "refused";
  problem: ApiError;
}

export interface Checked {
  kind: "checked";
  parent: ParentTask | undefined;
  /** What to ask `placeFor`, or undefined when the task keeps its place. */
  wanted: Wanted | undefined;
}

/** A task's editable fields after an update, one per catalogue entry (WS-167). */
export interface TaskValues {
  title: string;
  description: string;
  type: TaskType;
  severity: Severity | null;
  priority: Priority;
  dueDate: string | null;
  storyPoints: number | null;
  assigneeTeamId: string | null;
  assigneeAccountId: string | null;
  epicId: string | null;
  parentId: string | null;
  sprintId: string | null;
}

export interface Decided {
  kind: "decided";
  values: TaskValues;
  /** The task's labels after the write, by name; only when they change. */
  labels?: NamedLabel[];
  /** The history entries, in the order they are recorded. */
  history: TaskEvent[];
}

function refused(problem: ApiError): Refused {
  return { kind: "refused", problem };
}

function fieldError(path: string, message: string): Refused {
  return refused(invalidRequest([{ path, message }], "The request body is not valid."));
}

/**
 * A parent the input names, checked against WT-09 decision 1 (WS-133 section 3). Counts the
 * service did not read refuse, as any missing fact does: no sub-tasks is not assumed.
 */
function parentRule(
  task: ChangingTask,
  parent: ParentTask | undefined,
  subtasks: CheckFacts["subtasks"],
): Refused | undefined {
  if (!parent) return fieldError("parentId", "No live task with this id or key.");
  if (parent.id === task.id) return fieldError("parentId", "A task cannot be its own parent.");
  if (parent.project_id !== task.project_id) {
    return fieldError("parentId", "Not a task of this project.");
  }
  if (parent.parent_task_id !== null) {
    return fieldError("parentId", "A sub-task cannot have sub-tasks.");
  }
  if ((subtasks?.ofTask ?? 1) > 0) {
    return fieldError("parentId", "A task with sub-tasks cannot become a sub-task.");
  }
  if ((subtasks?.ofParent ?? MAX_SUBTASKS) >= MAX_SUBTASKS) return refused(tooManySubtasks());
  return undefined;
}

/** A sprint the input sends, before placement reads it (WS-141 section 3). */
function sprintRule(
  task: ChangingTask,
  parent: ParentTask | undefined,
  sprintId: string | null,
  enabled: boolean,
): Refused | undefined {
  if (!enabled && sprintId !== null) return refused(sprintsDisabled());
  // A completed sprint is a record: no task leaves it (WS-141 deviation B).
  if (enabled && task.sprint_state === "completed" && sprintId !== task.sprint_id) {
    return refused(sprintCompleted());
  }
  if (parent && sprintId !== parent.sprint_id) return fieldError("sprintId", SUBTASK_SPRINT);
  return undefined;
}

/**
 * The rules of an update before its placement: the version, the parent, the sub-task's epic
 * and sprint, and the completed sprint. Answers the parent after the write and what to ask
 * placement.
 */
export function checkUpdate(
  task: ChangingTask,
  input: UpdateTaskRequest,
  facts: CheckFacts,
): Stale | Refused | Checked {
  if (task.version !== input.version) return { kind: "stale" };

  // The parent after the write: kept, replaced or cleared (WS-133 section 3).
  let parent: ParentTask | undefined;
  if (input.parentId === undefined) {
    parent = facts.parent;
  } else if (input.parentId !== null) {
    parent = facts.parent;
    const sameParent = parent?.id === task.parent_task_id;
    const failed = sameParent ? undefined : parentRule(task, parent, facts.subtasks);
    if (failed) return failed;
  }
  if (parent !== undefined && input.epicId !== undefined && input.epicId !== parent.epic_id) {
    return fieldError("epicId", SUBTASK_EPIC);
  }
  const newParent = parent !== undefined && parent.id !== task.parent_task_id;
  // A completed sprint is a record: no task joins it (WS-141 deviation B).
  if (newParent && parent?.sprint_state === "completed") return refused(sprintCompleted());

  // The sprint asked, or a new parent's (WS-141 sections 6 and 7).
  let wanted: Wanted | undefined;
  if (input.sprintId !== undefined) {
    const failed = sprintRule(task, parent, input.sprintId, facts.sprintsEnabled);
    if (failed) return failed;
    wanted = { kind: "sprint", sprintId: input.sprintId };
  } else if (newParent) {
    wanted = { kind: "sprint", sprintId: parent?.sprint_id ?? null, follow: true };
  }
  return { kind: "checked", parent, wanted };
}

/** Labels as the history writes them, by name. */
function namedLabels(labels: readonly LabelRef[]): NamedLabel[] {
  return labels.map((label) => ({ id: label.id, name: label.name }));
}

function sameLabels(a: readonly NamedLabel[], b: readonly NamedLabel[]): boolean {
  const ids = new Set(a.map((label) => label.id));
  return a.length === b.length && b.every((label) => ids.has(label.id));
}

/** A catalogue field's value in the task; a column the task lacks fails to compile. */
function oldValue(task: ChangingTask, column: TaskFieldColumn): unknown {
  return task[column];
}

/**
 * The fields an update records one by one, in the catalogue's order (WS-167). The sprint is
 * recorded with the place, after `moved` (canonical doc 0003 section 9).
 */
const UPDATE_RECORDED = RECORDED_TASK_FIELDS.filter((name) => name !== "sprintId");

/**
 * The rules of an update after its placement: severity only on bugs, the team, the person,
 * the epic and the labels. Answers the new values, the labels when they change, and the
 * history entries.
 */
export function decideUpdate(
  task: ChangingTask,
  input: UpdateTaskRequest,
  facts: DecideFacts,
): Refused | Decided {
  const { parent, placement } = facts;
  const type = input.type ?? task.type;
  // Only bugs have a severity; a task that stops being a bug loses it (WS-088).
  if (type !== "bug" && input.severity !== undefined && input.severity !== null) {
    return fieldError("severity", ONLY_BUGS);
  }
  const values = {
    title: input.title ?? task.title,
    description: input.description ?? task.description,
    type,
    severity: type !== "bug" ? null : input.severity === undefined ? task.severity : input.severity,
    priority: input.priority ?? task.priority,
    dueDate: input.dueDate === undefined ? task.due_date : input.dueDate,
    storyPoints: input.storyPoints === undefined ? task.story_points : input.storyPoints,
    assigneeTeamId:
      input.assigneeTeamId === undefined ? task.assignee_team_id : input.assigneeTeamId,
    assigneeAccountId:
      input.assigneeAccountId === undefined ? task.assignee_account_id : input.assigneeAccountId,
    epicId:
      parent !== undefined
        ? parent.epic_id
        : input.epicId === undefined
          ? task.epic_id
          : input.epicId,
    parentId: parent?.id ?? null,
    sprintId: placement.sprintId,
  } satisfies Record<TaskFieldName, unknown> & TaskValues;

  if (
    values.assigneeTeamId !== null &&
    values.assigneeTeamId !== task.assignee_team_id &&
    facts.teamExists !== true
  ) {
    return fieldError("assigneeTeamId", "There is no such team.");
  }
  if (values.assigneeAccountId !== null && values.assigneeAccountId !== task.assignee_account_id) {
    if (!facts.person) return fieldError("assigneeAccountId", "Not a person who can be assigned.");
    if (!facts.person.active) return refused(accountInactive());
  }
  if (
    parent === undefined &&
    values.epicId !== null &&
    values.epicId !== task.epic_id &&
    facts.epicInProject !== true
  ) {
    return fieldError("epicId", "Not an epic of this project.");
  }
  const labelsBefore = namedLabels(task.labels);
  let labelsAfter = labelsBefore;
  if (input.labelIds !== undefined) {
    if (facts.labels?.length !== input.labelIds.length) {
      return fieldError("labelIds", "Not a label of this project.");
    }
    labelsAfter = [...facts.labels];
  }
  const labelsChanged = !sameLabels(labelsBefore, labelsAfter);

  const { actor } = facts;
  const history: TaskEvent[] = UPDATE_RECORDED.flatMap((name): TaskEvent[] => {
    const before = oldValue(task, TASK_FIELDS[name].column);
    const after = values[name];
    return sameFieldValue(TASK_FIELDS[name].comparison, before, after)
      ? []
      : [
          {
            taskId: task.id,
            actor,
            type: "field_changed",
            field: name,
            oldValue: before,
            newValue: after,
          },
        ];
  });
  if (labelsChanged) {
    history.push({
      taskId: task.id,
      actor,
      type: "field_changed",
      field: "labels",
      oldValue: labelsBefore,
      newValue: labelsAfter,
    });
  }
  history.push(
    ...placeChangeEvents(
      actor,
      task.id,
      { columnId: task.column_id, sprintId: task.sprint_id },
      placement,
    ),
  );
  return { kind: "decided", values, ...(labelsChanged ? { labels: labelsAfter } : {}), history };
}
