// The task field catalogue (WT-20 decisions 2 to 4, WS-167): one entry per editable field
// of a task. The update's columns and history, the activity read's named references, the
// timeline's labels and the API's description of history fields are built from it. Shared
// by the server, the browser and the MCP server, so it holds no server code.

/** How a field's old and new values compare when deciding whether it changed. */
export type FieldComparison = "exact" | "number" | "date";

/** What the activity read resolves a field's id to, by name (WS-117 section 3). */
export type FieldReference = "accounts" | "teams" | "epics" | "tasks" | "sprints";

export interface TaskFieldEntry {
  /** The `tasks` table's column. */
  readonly column: string;
  /** Whether the task history records a change to it. */
  readonly recorded: boolean;
  readonly comparison: FieldComparison;
  /** Its name in the activity timeline: "changed the {label}". */
  readonly label: string;
  readonly reference?: FieldReference;
}

/** Keyed by API name, in the order an update records its history entries. */
export const TASK_FIELDS = {
  title: { column: "title", recorded: true, comparison: "exact", label: "title" },
  description: {
    column: "description",
    recorded: true,
    comparison: "exact",
    label: "description",
  },
  type: { column: "type", recorded: true, comparison: "exact", label: "type" },
  severity: { column: "severity", recorded: true, comparison: "exact", label: "severity" },
  priority: { column: "priority", recorded: true, comparison: "exact", label: "priority" },
  dueDate: { column: "due_date", recorded: true, comparison: "date", label: "due date" },
  storyPoints: {
    column: "story_points",
    recorded: true,
    comparison: "number",
    label: "story points",
  },
  assigneeTeamId: {
    column: "assignee_team_id",
    recorded: true,
    comparison: "exact",
    label: "team",
    reference: "teams",
  },
  assigneeAccountId: {
    column: "assignee_account_id",
    recorded: true,
    comparison: "exact",
    label: "assignee",
    reference: "accounts",
  },
  epicId: {
    column: "epic_id",
    recorded: true,
    comparison: "exact",
    label: "epic",
    reference: "epics",
  },
  parentId: {
    column: "parent_task_id",
    recorded: true,
    comparison: "exact",
    label: "parent",
    reference: "tasks",
  },
  sprintId: {
    column: "sprint_id",
    recorded: true,
    comparison: "exact",
    label: "sprint",
    reference: "sprints",
  },
} as const satisfies Record<string, TaskFieldEntry>;

export type TaskFieldName = keyof typeof TASK_FIELDS;
export type TaskFieldColumn = (typeof TASK_FIELDS)[TaskFieldName]["column"];

export const TASK_FIELD_NAMES = Object.keys(TASK_FIELDS) as TaskFieldName[];

type RecordedTaskField = {
  [Name in TaskFieldName]: (typeof TASK_FIELDS)[Name]["recorded"] extends true ? Name : never;
}[TaskFieldName];

/** A field's entry as any entry: its literal values widened. */
function entryOf(name: TaskFieldName): TaskFieldEntry {
  return TASK_FIELDS[name];
}

export const RECORDED_TASK_FIELDS = TASK_FIELD_NAMES.filter(
  (name): name is RecordedTaskField => entryOf(name).recorded,
);

/**
 * A history entry's changed field: a recorded field, or `labels`, recorded apart because a
 * task's labels are rows of `task_labels`, not a column. A plain string on the wire.
 */
export type TaskHistoryField = RecordedTaskField | "labels";

export const TASK_HISTORY_FIELDS: readonly TaskHistoryField[] = [...RECORDED_TASK_FIELDS, "labels"];

const RECORDED_LABELS = Object.fromEntries(
  RECORDED_TASK_FIELDS.map((name) => [name, TASK_FIELDS[name].label]),
) as Record<RecordedTaskField, string>;

/** Every history field's name in the timeline. */
export const TASK_HISTORY_LABELS: Readonly<Record<TaskHistoryField, string>> = {
  ...RECORDED_LABELS,
  labels: "labels",
};

function isTaskHistoryField(field: string): field is TaskHistoryField {
  return Object.hasOwn(TASK_HISTORY_LABELS, field);
}

/** The timeline's name of a history field read from the wire, if it is one. */
export function historyFieldLabel(field: string): string | undefined {
  return isTaskHistoryField(field) ? TASK_HISTORY_LABELS[field] : undefined;
}

/** What a history field's ids name, if they name anything. */
export function fieldReference(field: string): FieldReference | undefined {
  if (!Object.hasOwn(TASK_FIELDS, field)) return undefined;
  return entryOf(field as TaskFieldName).reference;
}

/** A date or a `YYYY-MM-DD` string, as its day. */
function dayOf(value: unknown): unknown {
  if (value instanceof Date) return value.toISOString().slice(0, 10);
  return typeof value === "string" ? value.slice(0, 10) : value;
}

/** Whether `a` and `b` are the same value of a field compared by `comparison`. */
export function sameFieldValue(comparison: FieldComparison, a: unknown, b: unknown): boolean {
  if (a === null || b === null) return a === b;
  switch (comparison) {
    case "exact":
      return a === b;
    case "number":
      return Number(a) === Number(b);
    case "date":
      return dayOf(a) === dayOf(b);
  }
}
