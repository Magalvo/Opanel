"use client";

import { type ReactNode, useEffect, useId, useRef, useState } from "react";

import { AccountName } from "@/components/account-name";
import { TYPE_LABELS } from "@/components/board/task-card";
import { FieldHelp } from "@/components/field-help/field-help";
import { LabelChips } from "@/components/labels/label-chip";
import { LabelPicker } from "@/components/labels/label-picker";
import { Markdown } from "@/components/markdown";
import { MarkdownEditor } from "@/components/markdown-editor";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToday } from "@/hooks/use-today";
import { ApiFailure } from "@/lib/api-client";
import { SEVERITIES, type Severity, severitySchema } from "@/lib/schemas/bug-reports";
import type { Column } from "@/lib/schemas/columns";
import type { Epic } from "@/lib/schemas/epics";
import type { Label } from "@/lib/schemas/labels";
import type { Person } from "@/lib/schemas/people";
import type { Sprint, SprintRef } from "@/lib/schemas/sprints";
import {
  PRIORITIES,
  type Priority,
  prioritySchema,
  STORY_POINTS_MAX,
  STORY_POINTS_STEP,
  type Task,
  taskSchema,
  taskTitleSchema,
  type TaskType,
  taskTypeSchema,
  type UpdateTaskRequest,
} from "@/lib/schemas/tasks";
import type { TeamSummary } from "@/lib/schemas/teams";

import { updateTask } from "./api";
import { SEVERITY_LABELS } from "./bug-labels";
import { isOverdue } from "./due-date";
import { ParentField } from "./parent-field";
import { PersonField, personLabel } from "./person-field";
import { DueDateText, formatPoints, PRIORITY_LABELS, PriorityIcon } from "./task-meta";

const SELECT =
  "h-8 w-full min-w-0 rounded-lg border border-input bg-transparent px-2 text-base outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-50 md:text-sm dark:bg-input/30";

function formatTime(iso: string): string {
  return new Date(iso).toLocaleString();
}

/** A sprint's name, then its state in muted text (WS-143 section 2). */
function SprintName({ sprint }: Readonly<{ sprint: SprintRef }>) {
  return (
    <>
      {sprint.name} <span className="text-muted-foreground">{sprint.state}</span>
    </>
  );
}

function Row({ term, children }: Readonly<{ term: string; children: React.ReactNode }>) {
  return (
    <>
      <dt className="text-muted-foreground">{term}</dt>
      <dd className="min-w-0 break-words">{children}</dd>
    </>
  );
}

interface Draft {
  title: string;
  type: TaskType;
  /** Shown and sent only while the type is `bug` (WS-091 section 3). */
  severity: Severity | null;
  description: string;
  teamId: string;
  assignee: Person | null;
  epicId: string;
  priority: Priority;
  /** `""` for none, as a date input holds it (WS-110 section 4). */
  dueDate: string;
  /** `""` for none, as a number input holds it (WS-139 section 6). */
  storyPoints: string;
  /** The chosen labels, in the order they were chosen (WS-108 section 3). */
  labelIds: string[];
}

/** Two sets of label ids are the same whatever their order. */
function sameIds(a: readonly string[], b: readonly string[]): boolean {
  const set = new Set(a);
  return a.length === b.length && b.every((each) => set.has(each));
}

/** A draft value as compared between versions: label ids as a set, the rest as they are. */
function sameValue(a: Draft[keyof Draft], b: Draft[keyof Draft]): boolean {
  if (Array.isArray(a) && Array.isArray(b)) return sameIds(a, b);
  return a === b;
}

function draftOf(task: Task): Draft {
  return {
    title: task.title,
    type: task.type,
    severity: task.severity,
    description: task.description,
    teamId: task.assigneeTeam?.id ?? "",
    assignee: task.assignee,
    epicId: task.epic?.id ?? "",
    priority: task.priority,
    dueDate: task.dueDate ?? "",
    storyPoints: task.storyPoints === null ? "" : String(task.storyPoints),
    labelIds: task.labels.map((label) => label.id),
  };
}

/** Only what changed, as the update request expects it. */
function changesOf(task: Task, draft: Draft): Omit<UpdateTaskRequest, "version"> {
  const changes: Omit<UpdateTaskRequest, "version"> = {};
  if (draft.title !== task.title) changes.title = draft.title;
  if (draft.type !== task.type) changes.type = draft.type;
  // The server clears a severity when the type leaves `bug` (WS-088 section 2).
  if (draft.type === "bug" && draft.severity !== task.severity) changes.severity = draft.severity;
  if (draft.description !== task.description) changes.description = draft.description;
  if (draft.teamId !== (task.assigneeTeam?.id ?? "")) {
    changes.assigneeTeamId = draft.teamId === "" ? null : draft.teamId;
  }
  if ((draft.assignee?.id ?? null) !== (task.assignee?.id ?? null)) {
    changes.assigneeAccountId = draft.assignee?.id ?? null;
  }
  if (draft.epicId !== (task.epic?.id ?? "")) {
    changes.epicId = draft.epicId === "" ? null : draft.epicId;
  }
  if (draft.priority !== task.priority) changes.priority = draft.priority;
  // An emptied date clears it: `null` (WS-102 section 4).
  if (draft.dueDate !== (task.dueDate ?? "")) {
    changes.dueDate = draft.dueDate === "" ? null : draft.dueDate;
  }
  // Emptied points clear them: `null` (WS-139 section 6).
  const points = draft.storyPoints === "" ? null : Number(draft.storyPoints);
  if (points !== task.storyPoints) changes.storyPoints = points;
  // Only when the set changed, so a save of other fields needs no labels:write (WS-108).
  if (
    !sameIds(
      draft.labelIds,
      task.labels.map((label) => label.id),
    )
  ) {
    changes.labelIds = draft.labelIds;
  }
  return changes;
}

/** A conflict's `current` task, when the problem carries one. */
export function currentOf(failure: ApiFailure): Task | null {
  if (typeof failure.body !== "object" || failure.body === null) return null;
  const parsed = taskSchema.safeParse((failure.body as { current?: unknown }).current);
  return parsed.success ? parsed.data : null;
}

export interface DetailsProps {
  task: Task;
  columns: readonly Column[];
  teams: readonly TeamSummary[];
  epics: readonly Epic[];
  /** The project's labels, for the picker (WS-108 section 3). */
  labels: readonly Label[];
  projectKey: string;
  canWriteLabels: boolean;
  onLabelCreated: (label: Label) => void;
  reloadLabels: () => Promise<readonly Label[]>;
  editable: boolean;
  busy: boolean;
  /** How many conflicts the screen has shown: a new one starts the form again. */
  conflicts: number;
  /** Runs a write; the detail shows its outcome. */
  onSaved: (task: Task, message: string) => void;
  onConflict: (current: Task) => void;
  onFailure: (failure: unknown, fallback: string) => void;
  /** A column, or `null` for the backlog (WS-109 section 5). */
  onMove: (columnId: string | null) => void;
  /** Whether the project works in sprints: the "Sprint" field shows only then (WS-143). */
  sprintsEnabled: boolean;
  /** The active and planned sprints the select offers, by start date. */
  sprints: readonly Sprint[];
  /** A sprint, or `null` for none: sent at once, as a move is (WS-143 section 2). */
  onSprint: (sprintId: string | null) => void;
  setBusy: (busy: boolean) => void;
  /**
   * The version a save is based on, when it is not the task's: the version the viewer
   * started editing from, after someone else changed the task (WS-049 section 3).
   */
  saveVersion?: number | null;
  /** Whether the form has unsaved edits. */
  onDirtyChange?: (dirty: boolean) => void;
  /** What follows the description in the main column: sub-tasks, links, activity (WS-156). */
  rest?: ReactNode;
}

/** The two parts of the details, which the layout places (WS-156 section 1). */
interface Parts {
  content: ReactNode;
  properties: ReactNode;
}

/**
 * The task's fields (WS-038 section 2). Editable: one form saved with one `PATCH` carrying
 * only the changed fields and the `version`, plus the column select, which moves at once.
 * Otherwise the same values as text.
 */
export function DetailsSection(props: Readonly<DetailsProps>) {
  const id = useId();
  const { task, columns, editable } = props;
  const column = columns.find((item) => item.id === task.columnId);
  const today = useToday();
  // A backlog task has no column, so it is never done (WT-07 decision 7).
  const overdue = isOverdue(task.dueDate, column?.category === "done", today);

  const parent = (
    <ParentField
      task={task}
      projectKey={props.projectKey}
      editable={editable}
      busy={props.busy}
      setBusy={props.setBusy}
      onSaved={props.onSaved}
      onConflict={props.onConflict}
      onFailure={props.onFailure}
      currentOf={currentOf}
    />
  );

  /** The content and the properties, as two items of the section's grid (WS-156). */
  function frame({ content, properties }: Parts) {
    return (
      <>
        <div className="grid min-w-0 gap-4 @3xl:col-start-1 @3xl:row-start-1">{content}</div>
        <aside
          aria-label="Properties"
          className="grid min-w-0 gap-4 self-start rounded-xl border bg-card p-4 @3xl:col-start-2 @3xl:row-span-2 @3xl:row-start-1"
        >
          {parent}
          {properties}
        </aside>
      </>
    );
  }

  /** The values as text, for a Viewer, an archived project or a deleted task. */
  function readOnly() {
    return frame({
      content:
        task.description.trim() === "" ? (
          <p className="text-sm text-muted-foreground">No description.</p>
        ) : (
          <Markdown>{task.description}</Markdown>
        ),
      properties: (
        <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 text-sm">
          <Row term="Type">
            <Badge variant="outline">{TYPE_LABELS[task.type]}</Badge>
          </Row>
          {task.type === "bug" && (
            <Row term="Severity">
              {task.severity === null ? "None" : SEVERITY_LABELS[task.severity]}
            </Row>
          )}
          <Row term="Column">
            {task.columnId === null ? "In backlog" : (column?.name ?? "Unknown")}
          </Row>
          <Row term="Team">{task.assigneeTeam?.name ?? "No team"}</Row>
          <Row term="Person">{task.assignee === null ? "No one" : personLabel(task.assignee)}</Row>
          <Row term="Epic">{task.epic?.title ?? "No epic"}</Row>
          {props.sprintsEnabled && (
            <Row term="Sprint">
              {task.sprint === null ? "No sprint" : <SprintName sprint={task.sprint} />}
            </Row>
          )}
          <Row term="Priority">
            <span className="inline-flex items-center gap-1.5">
              <PriorityIcon priority={task.priority} />
              {PRIORITY_LABELS[task.priority]}
            </span>
          </Row>
          <Row term="Due date">
            {task.dueDate === null ? (
              "None"
            ) : (
              <DueDateText dueDate={task.dueDate} overdue={overdue} />
            )}
          </Row>
          <Row term="Story points">
            {task.storyPoints === null ? "None" : formatPoints(task.storyPoints)}
          </Row>
          <Row term="Labels">
            {task.labels.length === 0 ? "None" : <LabelChips labels={task.labels} />}
          </Row>
          <Row term="Reporter">
            <AccountName account={task.reporter} />
          </Row>
          <Row term="Created">{formatTime(task.createdAt)}</Row>
          <Row term="Updated">{formatTime(task.updatedAt)}</Row>
        </dl>
      ),
    });
  }

  /*
   * Content, properties, then the rest, in this DOM order at every width. On a wide
   * container the properties take a second column beside both and stay in view: the
   * section is a subgrid of the outer grid, so the rest sits under the content without
   * entering the "Details" region (WS-156 section 1).
   */
  return (
    <div className="grid min-w-0 gap-5 @3xl:grid-cols-[minmax(0,1fr)_17rem] @3xl:grid-rows-[auto_1fr] @3xl:gap-x-8">
      <section
        aria-labelledby={`${id}-heading`}
        className="grid min-w-0 gap-5 @3xl:col-span-2 @3xl:col-start-1 @3xl:row-span-2 @3xl:row-start-1 @3xl:grid-cols-subgrid @3xl:grid-rows-subgrid"
      >
        <h3 id={`${id}-heading`} className="sr-only">
          Details
        </h3>
        {editable ? <DetailsForm {...props} frame={frame} /> : readOnly()}
      </section>
      {props.rest !== undefined && (
        <div className="grid min-w-0 gap-5 self-start @3xl:col-start-1 @3xl:row-start-2">
          {props.rest}
        </div>
      )}
    </div>
  );
}

function DetailsForm({
  task,
  columns,
  teams,
  epics,
  labels,
  projectKey,
  canWriteLabels,
  onLabelCreated,
  reloadLabels,
  busy,
  conflicts,
  onSaved,
  onConflict,
  onFailure,
  onMove,
  sprintsEnabled,
  sprints,
  onSprint,
  setBusy,
  saveVersion = null,
  onDirtyChange,
  frame,
}: Readonly<DetailsProps & { frame: (parts: Parts) => ReactNode }>) {
  const id = useId();
  const formId = `${id}-form`;
  const dueDateInput = useRef<HTMLInputElement>(null);
  const [draft, setDraft] = useState<Draft>(() => draftOf(task));
  const [errors, setErrors] = useState<Record<string, string>>({});
  // A new version of the task. After a conflict the form starts again from what the
  // server holds; after a save or a move, edits not saved yet are kept and every other field
  // takes the new value. The form stays mounted, so the keyboard focus stays where it was.
  const [basedOn, setBasedOn] = useState({ task, conflicts });
  if (basedOn.task !== task || basedOn.conflicts !== conflicts) {
    const fresh = draftOf(task);
    if (basedOn.conflicts === conflicts) {
      const before = draftOf(basedOn.task);
      for (const key of Object.keys(fresh) as (keyof Draft)[]) {
        if (!sameValue(draft[key], before[key])) Object.assign(fresh, { [key]: draft[key] });
      }
    }
    setBasedOn({ task, conflicts });
    setDraft(fresh);
    setErrors({});
  }
  const changes = changesOf(task, draft);
  const changed = Object.keys(changes).length > 0;

  useEffect(() => {
    onDirtyChange?.(changed);
  }, [changed, onDirtyChange]);
  useEffect(
    () => () => {
      onDirtyChange?.(false);
    },
    [onDirtyChange],
  );

  function set<Key extends keyof Draft>(key: Key, value: Draft[Key]) {
    setDraft((current) => ({ ...current, [key]: value }));
  }

  const ownEpicMissing = task.epic !== null && !epics.some((epic) => epic.id === task.epic?.id);

  async function save(event: React.SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!taskTitleSchema.safeParse(draft.title).success) {
      setErrors({
        title: draft.title.trim() === "" ? "Enter a title." : "Use at most 200 characters.",
      });
      return;
    }
    setErrors({});
    setBusy(true);
    try {
      onSaved(
        await updateTask(task.key, { ...changes, version: saveVersion ?? task.version }),
        "Saved.",
      );
    } catch (failure) {
      if (failure instanceof ApiFailure && failure.code === "version_conflict") {
        const current = currentOf(failure);
        if (current !== null) {
          onConflict(current);
          return;
        }
      }
      if (failure instanceof ApiFailure && failure.errors.length > 0) {
        setErrors(Object.fromEntries(failure.errors.map((error) => [error.path, error.message])));
      }
      onFailure(failure, "Could not save the task. Try again.");
    } finally {
      setBusy(false);
    }
  }

  /**
   * Enter in a field that sits outside the form, joined to it by `form`, saves as it did
   * inside it: browsers do, but not every one finds a submit button outside the form.
   */
  function submitOnEnter(event: React.KeyboardEvent<HTMLInputElement>) {
    if (event.key !== "Enter") return;
    event.preventDefault();
    event.currentTarget.form?.requestSubmit();
  }

  function described(field: string) {
    return errors[field] === undefined
      ? {}
      : { "aria-invalid": true, "aria-describedby": `${id}-${field}-error` };
  }

  function errorText(field: string) {
    const message = errors[field];
    return message === undefined ? null : (
      <p id={`${id}-${field}-error`} className="text-sm text-destructive">
        {message}
      </p>
    );
  }

  return frame({
    content: (
      <form
        id={formId}
        onSubmit={(event) => void save(event)}
        className="grid min-w-0 gap-4"
        noValidate
      >
        <div className="grid min-w-0 gap-1.5">
          <label htmlFor={`${id}-title`} className="text-sm font-medium">
            Title
          </label>
          <Input
            id={`${id}-title`}
            value={draft.title}
            autoComplete="off"
            onChange={(event) => {
              set("title", event.target.value);
            }}
            {...described("title")}
          />
          {errorText("title")}
        </div>
        <MarkdownEditor
          label="Description"
          value={draft.description}
          error={errors.description ?? null}
          onChange={(value) => {
            set("description", value);
          }}
        />
      </form>
    ),
    properties: (
      <>
        <div className="grid gap-4 @md:grid-cols-2 @3xl:grid-cols-1">
          <div className="grid min-w-0 gap-1.5">
            <div className="flex items-center gap-1">
              <label htmlFor={`${id}-type`} className="text-sm font-medium">
                Type
              </label>
              <FieldHelp field="taskType" />
            </div>
            <select
              id={`${id}-type`}
              value={draft.type}
              className={SELECT}
              onChange={(event) => {
                set("type", taskTypeSchema.parse(event.target.value));
              }}
            >
              {taskTypeSchema.options.map((option) => (
                <option key={option} value={option}>
                  {TYPE_LABELS[option]}
                </option>
              ))}
            </select>
          </div>
          {draft.type === "bug" && (
            <div className="grid min-w-0 gap-1.5">
              <div className="flex items-center gap-1">
                <label htmlFor={`${id}-severity`} className="text-sm font-medium">
                  Severity
                </label>
                <FieldHelp field="severity" />
              </div>
              <select
                id={`${id}-severity`}
                value={draft.severity ?? ""}
                className={SELECT}
                onChange={(event) => {
                  const value = event.target.value;
                  set("severity", value === "" ? null : severitySchema.parse(value));
                }}
                {...described("severity")}
              >
                <option value="">No severity</option>
                {SEVERITIES.map((severity) => (
                  <option key={severity} value={severity}>
                    {SEVERITY_LABELS[severity]}
                  </option>
                ))}
              </select>
              {errorText("severity")}
            </div>
          )}
          <div className="grid min-w-0 gap-1.5">
            <label htmlFor={`${id}-column`} className="text-sm font-medium">
              Column
            </label>
            <select
              id={`${id}-column`}
              value={task.columnId ?? ""}
              disabled={busy}
              className={SELECT}
              onChange={(event) => {
                const value = event.target.value;
                onMove(value === "" ? null : value);
              }}
            >
              {/* The backlog first, then the board's columns (WS-109 section 5). */}
              <option value="">Backlog</option>
              {columns.map((column) => (
                <option key={column.id} value={column.id}>
                  {column.name}
                </option>
              ))}
            </select>
          </div>
          <div className="grid min-w-0 gap-1.5">
            <div className="flex items-center gap-1">
              <label htmlFor={`${id}-team`} className="text-sm font-medium">
                Team
              </label>
              <FieldHelp field="team" />
            </div>
            <select
              id={`${id}-team`}
              value={draft.teamId}
              className={SELECT}
              onChange={(event) => {
                set("teamId", event.target.value);
              }}
            >
              <option value="">No team</option>
              {teams.map((team) => (
                <option key={team.id} value={team.id}>
                  {team.name}
                </option>
              ))}
            </select>
          </div>
          <div className="grid min-w-0 gap-1.5">
            <div className="flex items-center gap-1">
              <label htmlFor={`${id}-epic`} className="text-sm font-medium">
                Epic
              </label>
              <FieldHelp field="epic" />
            </div>
            <select
              id={`${id}-epic`}
              value={draft.epicId}
              className={SELECT}
              // A sub-task's epic is its parent's (WT-09 decision 2, WS-135 section 3).
              disabled={task.parent !== null}
              aria-describedby={task.parent !== null ? `${id}-epic-note` : undefined}
              onChange={(event) => {
                set("epicId", event.target.value);
              }}
            >
              <option value="">No epic</option>
              {epics.map((epic) => (
                <option key={epic.id} value={epic.id}>
                  {epic.title}
                </option>
              ))}
              {ownEpicMissing && task.epic !== null && (
                <option value={task.epic.id}>{task.epic.title} (closed)</option>
              )}
            </select>
            {task.parent !== null && (
              <p id={`${id}-epic-note`} className="text-xs text-muted-foreground">
                Follows its parent.
              </p>
            )}
          </div>
          {sprintsEnabled && (
            <SprintField
              id={`${id}-sprint`}
              task={task}
              sprints={sprints}
              busy={busy}
              onSprint={onSprint}
            />
          )}
          <div className="grid min-w-0 gap-1.5">
            <div className="flex items-center gap-1">
              <label htmlFor={`${id}-priority`} className="text-sm font-medium">
                Priority
              </label>
              <FieldHelp field="priority" />
            </div>
            <select
              id={`${id}-priority`}
              value={draft.priority}
              className={SELECT}
              onChange={(event) => {
                set("priority", prioritySchema.parse(event.target.value));
              }}
              {...described("priority")}
            >
              {PRIORITIES.map((priority) => (
                <option key={priority} value={priority}>
                  {PRIORITY_LABELS[priority]}
                </option>
              ))}
            </select>
            {errorText("priority")}
          </div>
          <div className="grid min-w-0 gap-1.5">
            <div className="flex items-center gap-1">
              <label htmlFor={`${id}-due-date`} className="text-sm font-medium">
                Due date
              </label>
              <FieldHelp field="dueDate" />
            </div>
            <div className="flex min-w-0 items-center gap-2">
              <Input
                ref={dueDateInput}
                id={`${id}-due-date`}
                type="date"
                form={formId}
                onKeyDown={submitOnEnter}
                value={draft.dueDate}
                className="min-w-0"
                onChange={(event) => {
                  set("dueDate", event.target.value);
                }}
                {...described("dueDate")}
              />
              {draft.dueDate !== "" && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    set("dueDate", "");
                    dueDateInput.current?.focus();
                  }}
                >
                  {/* The visible text starts the name (WCAG 2.5.3). */}
                  {"Clear "}
                  <span className="sr-only">due date</span>
                </Button>
              )}
            </div>
            {errorText("dueDate")}
          </div>
          <div className="grid min-w-0 gap-1.5">
            <div className="flex items-center gap-1">
              <label htmlFor={`${id}-story-points`} className="text-sm font-medium">
                Story points
              </label>
              <FieldHelp field="storyPoints" />
            </div>
            <Input
              id={`${id}-story-points`}
              type="number"
              form={formId}
              onKeyDown={submitOnEnter}
              inputMode="decimal"
              min={0}
              max={STORY_POINTS_MAX}
              step={STORY_POINTS_STEP}
              value={draft.storyPoints}
              className="min-w-0"
              onChange={(event) => {
                set("storyPoints", event.target.value);
              }}
              {...described("storyPoints")}
            />
            {errorText("storyPoints")}
          </div>
          <div className="@md:col-span-2 @3xl:col-span-1">
            <LabelPicker
              projectKey={projectKey}
              labels={labels}
              held={task.labels}
              value={draft.labelIds}
              onChange={(ids) => {
                set("labelIds", ids);
              }}
              canCreate={canWriteLabels}
              onCreated={onLabelCreated}
              reloadLabels={reloadLabels}
              disabled={busy}
              error={errors.labelIds ?? null}
            />
          </div>
          <div className="@md:col-span-2 @3xl:col-span-1">
            <PersonField
              value={draft.assignee}
              disabled={busy}
              onChange={(person) => {
                set("assignee", person);
              }}
            />
          </div>
        </div>
        <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 text-sm">
          <Row term="Reporter">
            <AccountName account={task.reporter} />
          </Row>
          <Row term="Created">{formatTime(task.createdAt)}</Row>
          <Row term="Updated">{formatTime(task.updatedAt)}</Row>
        </dl>
        {/* Outside the form, joined to it by its id; pinned to the foot of the screen while the panel is on it (WS-156). */}
        <div className="sticky bottom-0 -mx-4 -mb-4 rounded-b-xl border-t bg-card px-4 py-3">
          <Button type="submit" form={formId} disabled={!changed || busy}>
            Save changes
          </Button>
        </div>
      </>
    ),
  });
}

/**
 * The task's sprint, in a project with sprints (WS-143 section 2): a select of "No sprint",
 * the active and the planned sprints; disabled for a sub-task, which follows its parent;
 * text for a task of a completed sprint, which only a move takes out of the record.
 */
function SprintField({
  id,
  task,
  sprints,
  busy,
  onSprint,
}: Readonly<{
  id: string;
  task: Task;
  sprints: readonly Sprint[];
  busy: boolean;
  onSprint: (sprintId: string | null) => void;
}>) {
  const own = task.sprint;
  if (own?.state === "completed") {
    return (
      <div className="grid min-w-0 gap-1.5">
        <div className="flex items-center gap-1">
          <span id={`${id}-term`} className="text-sm font-medium">
            Sprint
          </span>
          <FieldHelp field="sprint" />
        </div>
        <p aria-labelledby={`${id}-term`} className="text-sm">
          <SprintName sprint={own} />
        </p>
        <p className="text-xs text-muted-foreground">
          Moving this task takes it out of the sprint&apos;s record.
        </p>
      </div>
    );
  }
  const subtask = task.parent !== null;
  const ownMissing = own !== null && !sprints.some((sprint) => sprint.id === own.id);
  return (
    <div className="grid min-w-0 gap-1.5">
      <div className="flex items-center gap-1">
        <label htmlFor={id} className="text-sm font-medium">
          Sprint
        </label>
        <FieldHelp field="sprint" />
      </div>
      <select
        id={id}
        value={own?.id ?? ""}
        className={SELECT}
        disabled={busy || subtask}
        aria-describedby={subtask ? `${id}-note` : undefined}
        onChange={(event) => {
          const value = event.target.value;
          onSprint(value === "" ? null : value);
        }}
      >
        <option value="">No sprint</option>
        {sprints.map((sprint) => (
          <option key={sprint.id} value={sprint.id}>
            {sprint.name} ({sprint.state})
          </option>
        ))}
        {ownMissing && (
          <option value={own.id}>
            {own.name} ({own.state})
          </option>
        )}
      </select>
      {subtask && (
        <p id={`${id}-note`} className="text-xs text-muted-foreground">
          A sub-task&apos;s sprint is its parent&apos;s.
        </p>
      )}
    </div>
  );
}
