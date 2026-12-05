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
  type CreateTaskRequest,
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

// The task-change module (WT-20 decisions 6 and 7, WS-168, WS-169): the rules of creating and
// updating a task. Pure: the service takes the locks and reads the facts; this answers the
// new values and the history entries, or the rule that failed; the service writes what it
// answers.

/** At most this many live sub-tasks per parent (WT-09 decision 3). */
export const MAX_SUBTASKS = 100;
export const SUBTASK_EPIC = "A sub-task's epic is its parent's.";
export const SUBTASK_SPRINT = "A sub-task's sprint is its parent's.";
export const NOT_A_COLUMN = "Not a column of this project.";
const SPRINT_AND_COLUMN = "A column goes with the active sprint, the backlog with any other.";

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
 * A parent the input names, checked against WT-09 decision 1 (WS-133 section 3). `taskId` is
 * the task becoming a sub-task, undefined for one being created. Counts the service did not
 * read refuse, as any missing fact does: no sub-tasks is not assumed.
 */
function parentRule(
  taskId: string | undefined,
  projectId: string,
  parent: ParentTask | undefined,
  subtasks: CheckFacts["subtasks"],
): Refused | undefined {
  if (!parent) return fieldError("parentId", "No live task with this id or key.");
  if (parent.id === taskId) return fieldError("parentId", "A task cannot be its own parent.");
  if (parent.project_id !== projectId) {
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

/** A sub-task's epic, sent or kept, is its parent's (WS-133 section 4). */
function subtaskEpicRule(parent: ParentTask, epicId: string | null | undefined) {
  return epicId !== undefined && epicId !== parent.epic_id
    ? fieldError("epicId", SUBTASK_EPIC)
    : undefined;
}

/** A completed sprint is a record: no task joins it (WS-141 deviation B). */
function completedParentRule(parent: ParentTask): Refused | undefined {
  return parent.sprint_state === "completed" ? refused(sprintCompleted()) : undefined;
}

/** A sprint asked in a project without sprints (WS-141 section 3). */
function sprintsOffRule(enabled: boolean, sprintId: string | null): Refused | undefined {
  return !enabled && sprintId !== null ? refused(sprintsDisabled()) : undefined;
}

/**
 * A sprint the input sends, before placement reads it (WS-141 section 3), given the task's
 * sprint before the write (none for a creation).
 */
function sprintRule(
  task: Pick<ChangingTask, "sprint_id" | "sprint_state">,
  parent: ParentTask | undefined,
  sprintId: string | null,
  enabled: boolean,
): Refused | undefined {
  const off = sprintsOffRule(enabled, sprintId);
  if (off) return off;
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
    const failed = sameParent
      ? undefined
      : parentRule(task.id, task.project_id, parent, facts.subtasks);
    if (failed) return failed;
  }
  const epicFailed = parent && subtaskEpicRule(parent, input.epicId);
  if (epicFailed) return epicFailed;
  const newParent = parent !== undefined && parent.id !== task.parent_task_id;
  const completed = newParent && parent ? completedParentRule(parent) : undefined;
  if (completed) return completed;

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

/** A team the write names: it exists. */
function teamRule(teamExists: boolean | undefined): Refused | undefined {
  return teamExists === true ? undefined : fieldError("assigneeTeamId", "There is no such team.");
}

/** A person the write names: a person (WS-026), and active. */
function personRule(person: { active: boolean } | null | undefined): Refused | undefined {
  if (!person) return fieldError("assigneeAccountId", "Not a person who can be assigned.");
  return person.active ? undefined : refused(accountInactive());
}

/** An epic the write names on a task with no parent: the project's (WS-033). */
function epicRule(epicInProject: boolean | undefined): Refused | undefined {
  return epicInProject === true ? undefined : fieldError("epicId", "Not an epic of this project.");
}

/** The labels `labelIds` names, all of the project (WS-107), or the refusal. */
function labelsRule(
  ids: readonly string[],
  labels: readonly NamedLabel[] | undefined,
): Refused | NamedLabel[] {
  return labels?.length === ids.length
    ? [...labels]
    : fieldError("labelIds", "Not a label of this project.");
}

/** Only bugs have a severity (WS-088). */
function severityRule(type: TaskType, severity: Severity | null | undefined) {
  return type !== "bug" && severity !== undefined && severity !== null
    ? fieldError("severity", ONLY_BUGS)
    : undefined;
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
  // A task that stops being a bug loses its severity (WS-088).
  const severityFailed = severityRule(type, input.severity);
  if (severityFailed) return severityFailed;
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

  // A team, person or epic is checked only when it changes.
  const newTeam = values.assigneeTeamId !== null && values.assigneeTeamId !== task.assignee_team_id;
  const newPerson =
    values.assigneeAccountId !== null && values.assigneeAccountId !== task.assignee_account_id;
  const newEpic = parent === undefined && values.epicId !== null && values.epicId !== task.epic_id;
  const failed =
    (newTeam ? teamRule(facts.teamExists) : undefined) ??
    (newPerson ? personRule(facts.person) : undefined) ??
    (newEpic ? epicRule(facts.epicInProject) : undefined);
  if (failed) return failed;
  const labelsBefore = namedLabels(task.labels);
  let labelsAfter = labelsBefore;
  if (input.labelIds !== undefined) {
    const labels = labelsRule(input.labelIds, facts.labels);
    if (!Array.isArray(labels)) return labels;
    labelsAfter = labels;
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

/** What the service read for `checkCreate`. A fact it did not read counts as missing. */
export interface CreateFacts {
  projectId: string;
  sprintsEnabled: boolean;
  activeSprintId: string | null;
  /**
   * The column as read: the one `columnId` names or, in a project without sprints and with
   * no `columnId`, the first; `null` when none is asked; undefined when it was not found.
   */
  column: string | null | undefined;
  /** Whether the team `assigneeTeamId` names exists. */
  teamExists?: boolean | undefined;
  /** The account `assigneeAccountId` names, if it is a person; `null` if not. */
  person?: { active: boolean } | null | undefined;
  /** The live task `parentId` names. */
  parent?: ParentTask | undefined;
  /** The live sub-tasks of that task. */
  parentSubtasks?: number | undefined;
  /** Whether the epic `epicId` names is the project's. */
  epicInProject?: boolean | undefined;
  /** The project's labels among `labelIds`. */
  labels?: readonly NamedLabel[] | undefined;
}

export interface CreateChecked {
  kind: "checked";
  parent: ParentTask | undefined;
  /** What to ask `placeFor`. */
  wanted: Wanted;
  /** The labels to give the task, by name; undefined when `labelIds` is not sent. */
  labels: NamedLabel[] | undefined;
}

/** A task being created has no sprint before the write. */
const NO_SPRINT = { sprint_id: null, sprint_state: null };

/** What a creation asks of placement (WS-141 section 4), or the refusal. */
function createWanted(
  input: CreateTaskRequest,
  facts: CreateFacts,
  column: string | null,
  parent: ParentTask | undefined,
): Refused | Wanted {
  if (column !== null) {
    if (
      facts.sprintsEnabled &&
      input.sprintId !== undefined &&
      input.sprintId !== facts.activeSprintId
    ) {
      return fieldError("sprintId", SPRINT_AND_COLUMN);
    }
    return { kind: "column", columnId: column };
  }
  if (input.sprintId !== undefined) {
    if (input.columnId === null && input.sprintId === facts.activeSprintId) {
      return fieldError("sprintId", SPRINT_AND_COLUMN);
    }
    return (
      sprintRule(NO_SPRINT, parent, input.sprintId, facts.sprintsEnabled) ?? {
        kind: "sprint",
        sprintId: input.sprintId,
      }
    );
  }
  if (input.columnId === null) return { kind: "backlog" };
  return { kind: "sprint", sprintId: parent?.sprint_id ?? null, follow: true };
}

/**
 * The rules of a creation before its placement, in the order the service once checked
 * them: the sprint, the column, the team, the person, the parent, the sub-task's epic, the
 * completed sprint, the epic, the labels, then the place asked. Answers the parent, what to
 * ask placement and the labels.
 */
export function checkCreate(input: CreateTaskRequest, facts: CreateFacts): Refused | CreateChecked {
  const sprintsOff = sprintsOffRule(facts.sprintsEnabled, input.sprintId ?? null);
  if (sprintsOff) return sprintsOff;
  const { column } = facts;
  if (column === undefined) return fieldError("columnId", NOT_A_COLUMN);
  const named =
    (input.assigneeTeamId === undefined ? undefined : teamRule(facts.teamExists)) ??
    (input.assigneeAccountId === undefined ? undefined : personRule(facts.person));
  if (named) return named;

  // A sub-task takes its parent's epic (WS-133 sections 3 and 4).
  let parent: ParentTask | undefined;
  if (input.parentId !== undefined) {
    parent = facts.parent;
    // A task being created has no sub-tasks.
    const subtasks = { ofTask: 0, ofParent: facts.parentSubtasks ?? MAX_SUBTASKS };
    const failed =
      parentRule(undefined, facts.projectId, parent, subtasks) ??
      (parent && (subtaskEpicRule(parent, input.epicId) ?? completedParentRule(parent)));
    if (failed) return failed;
  } else if (input.epicId !== undefined) {
    const failed = epicRule(facts.epicInProject);
    if (failed) return failed;
  }
  let labels: NamedLabel[] | undefined;
  if (input.labelIds !== undefined) {
    const found = labelsRule(input.labelIds, facts.labels);
    if (!Array.isArray(found)) return found;
    labels = found;
  }

  const wanted = createWanted(input, facts, column, parent);
  if (wanted.kind === "refused") return wanted;
  return { kind: "checked", parent, wanted, labels };
}

/** What `decideCreate` needs: what `checkCreate` and placement answered. */
export interface CreateDecideFacts {
  parent: ParentTask | undefined;
  placement: TaskPlace;
}

export interface CreateDecided {
  kind: "decided";
  values: TaskValues;
}

/**
 * The rules of a creation after its placement: severity only on bugs, which the request
 * schema also checks (WT-20 decision 7). Answers the new task's values.
 */
export function decideCreate(
  input: CreateTaskRequest,
  facts: CreateDecideFacts,
): Refused | CreateDecided {
  const type = input.type ?? "task";
  const failed = severityRule(type, input.severity);
  if (failed) return failed;
  const { parent } = facts;
  const values = {
    title: input.title,
    description: input.description ?? "",
    type,
    severity: input.severity ?? null,
    priority: input.priority ?? "none",
    dueDate: input.dueDate ?? null,
    storyPoints: input.storyPoints ?? null,
    assigneeTeamId: input.assigneeTeamId ?? null,
    assigneeAccountId: input.assigneeAccountId ?? null,
    epicId: parent === undefined ? (input.epicId ?? null) : parent.epic_id,
    parentId: parent?.id ?? null,
    sprintId: facts.placement.sprintId,
  } satisfies Record<TaskFieldName, unknown> & TaskValues;
  return { kind: "decided", values };
}
