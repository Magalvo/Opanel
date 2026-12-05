// The rules of creating and updating a task, at the task-change module's interface (WT-20
// decisions 6 to 8, WS-168, WS-169): plain values in, the answer out, no database.
import { describe, expect, it } from "vitest";

import type { CreateTaskRequest, UpdateTaskRequest } from "@/lib/schemas/tasks";
import { humanActor } from "@/server/auth/actor";

import {
  type ChangingTask,
  checkCreate,
  type CheckFacts,
  checkUpdate,
  type CreateFacts,
  decideCreate,
  type DecideFacts,
  decideUpdate,
  type ParentTask,
} from "./task-change";

const actor = humanActor({ accountId: "actor", role: "member" });

function task(overrides: Partial<ChangingTask> = {}): ChangingTask {
  return {
    id: "task",
    project_id: "project",
    version: 3,
    title: "Title",
    description: "",
    type: "task",
    severity: null,
    priority: "none",
    due_date: null,
    story_points: null,
    assignee_team_id: null,
    assignee_account_id: null,
    epic_id: null,
    parent_task_id: null,
    sprint_id: null,
    sprint_state: null,
    column_id: "todo",
    labels: [],
    ...overrides,
  };
}

function parentTask(overrides: Partial<ParentTask> = {}): ParentTask {
  return {
    id: "parent",
    project_id: "project",
    parent_task_id: null,
    epic_id: null,
    sprint_id: null,
    sprint_state: null,
    ...overrides,
  };
}

function input(overrides: Partial<UpdateTaskRequest> = {}): UpdateTaskRequest {
  return { version: 3, ...overrides };
}

function check(before: ChangingTask, request: UpdateTaskRequest, facts: Partial<CheckFacts> = {}) {
  return checkUpdate(before, request, { sprintsEnabled: false, ...facts });
}

function decide(
  before: ChangingTask,
  request: UpdateTaskRequest,
  facts: Partial<DecideFacts> = {},
) {
  return decideUpdate(before, request, {
    actor,
    parent: undefined,
    placement: { sprintId: before.sprint_id, columnId: before.column_id },
    ...facts,
  });
}

/** A `400` naming one field, as the service throws it. */
function invalid(path: string, message: string) {
  return {
    kind: "refused",
    problem: { status: 400, code: "invalid_request", errors: [{ path, message }] },
  };
}

function refused(code: string) {
  return { kind: "refused", problem: { code } };
}

/** A parent and a task both under the sub-task limit. */
const UNDER_LIMIT = { subtasks: { ofTask: 0, ofParent: 0 } };

describe("checkUpdate: the rules before placement (WS-168)", () => {
  it("refuses a stale version before any other rule", () => {
    expect(check(task(), input({ version: 2, parentId: "missing" }))).toEqual({ kind: "stale" });
  });

  it("refuses a parent that is missing, the task itself, of another project, a sub-task, or too full", () => {
    expect(check(task(), input({ parentId: "OPA-9" }))).toMatchObject(
      invalid("parentId", "No live task with this id or key."),
    );
    expect(
      check(task(), input({ parentId: "task" }), {
        parent: parentTask({ id: "task" }),
        ...UNDER_LIMIT,
      }),
    ).toMatchObject(invalid("parentId", "A task cannot be its own parent."));
    expect(
      check(task(), input({ parentId: "parent" }), {
        parent: parentTask({ project_id: "other" }),
        ...UNDER_LIMIT,
      }),
    ).toMatchObject(invalid("parentId", "Not a task of this project."));
    expect(
      check(task(), input({ parentId: "parent" }), {
        parent: parentTask({ parent_task_id: "grandparent" }),
        ...UNDER_LIMIT,
      }),
    ).toMatchObject(invalid("parentId", "A sub-task cannot have sub-tasks."));
    expect(
      check(task(), input({ parentId: "parent" }), {
        parent: parentTask(),
        subtasks: { ofTask: 0, ofParent: 100 },
      }),
    ).toMatchObject(refused("too_many_subtasks"));
    expect(
      check(task(), input({ parentId: "parent" }), {
        parent: parentTask(),
        subtasks: { ofTask: 0, ofParent: 99 },
      }),
    ).toMatchObject({ kind: "checked", parent: { id: "parent" } });
  });

  it("refuses making a task with sub-tasks a sub-task", () => {
    expect(
      check(task(), input({ parentId: "parent" }), {
        parent: parentTask(),
        subtasks: { ofTask: 1, ofParent: 100 },
      }),
    ).toMatchObject(invalid("parentId", "A task with sub-tasks cannot become a sub-task."));
  });

  it("keeps the parent it has without checking it again", () => {
    const full = { parent: parentTask(), subtasks: { ofTask: 0, ofParent: 100 } };
    const subtask = task({ parent_task_id: "parent" });
    expect(check(subtask, input({ parentId: "parent" }), full)).toEqual({
      kind: "checked",
      parent: full.parent,
      wanted: undefined,
    });
    expect(check(subtask, input({ title: "New" }), { parent: full.parent })).toEqual({
      kind: "checked",
      parent: full.parent,
      wanted: undefined,
    });
    expect(check(subtask, input({ parentId: null }))).toEqual({
      kind: "checked",
      parent: undefined,
      wanted: undefined,
    });
  });

  it("refuses a sub-task's epic other than its parent's, kept or new", () => {
    const parent = parentTask({ epic_id: "epic" });
    const message = "A sub-task's epic is its parent's.";
    expect(
      check(task({ parent_task_id: "parent" }), input({ epicId: "other" }), { parent }),
    ).toMatchObject(invalid("epicId", message));
    expect(
      check(task(), input({ parentId: "parent", epicId: null }), { parent, ...UNDER_LIMIT }),
    ).toMatchObject(invalid("epicId", message));
    expect(
      check(task(), input({ parentId: "parent", epicId: "epic" }), { parent, ...UNDER_LIMIT }),
    ).toMatchObject({ kind: "checked" });
  });

  it("refuses a new parent in a completed sprint", () => {
    const parent = parentTask({ sprint_id: "old", sprint_state: "completed" });
    expect(check(task(), input({ parentId: "parent" }), { parent, ...UNDER_LIMIT })).toMatchObject(
      refused("sprint_completed"),
    );
    // A sub-task of a completed sprint's record keeps its parent.
    expect(
      check(task({ parent_task_id: "parent" }), input({ title: "New" }), { parent }),
    ).toMatchObject({ kind: "checked" });
  });

  it("refuses a sprint without sprints, leaving a completed sprint, and a sub-task's other sprint", () => {
    const subtaskSprint = invalid("sprintId", "A sub-task's sprint is its parent's.");
    const parent = parentTask({ sprint_id: "next", sprint_state: "planned" });
    const subtask = task({ parent_task_id: "parent", sprint_id: "next", sprint_state: "planned" });

    expect(check(task(), input({ sprintId: "next" }))).toMatchObject(refused("sprints_disabled"));
    expect(check(subtask, input({ sprintId: null }), { parent })).toMatchObject(subtaskSprint);
    expect(check(task({ sprint_id: "next" }), input({ sprintId: null }))).toMatchObject({
      kind: "checked",
    });

    const enabled = { sprintsEnabled: true };
    const done = task({ sprint_id: "old", sprint_state: "completed" });
    expect(check(done, input({ sprintId: "next" }), enabled)).toMatchObject(
      refused("sprint_completed"),
    );
    expect(check(done, input({ sprintId: "old" }), enabled)).toMatchObject({ kind: "checked" });
    expect(check(subtask, input({ sprintId: "other" }), { ...enabled, parent })).toMatchObject(
      subtaskSprint,
    );
    expect(check(subtask, input({ sprintId: "next" }), { ...enabled, parent })).toMatchObject({
      kind: "checked",
    });
  });

  it("asks for the sprint sent, or a new parent's to follow, or nothing", () => {
    const enabled = { sprintsEnabled: true };
    expect(check(task(), input({ sprintId: "next" }), enabled)).toMatchObject({
      wanted: { kind: "sprint", sprintId: "next" },
    });
    expect(check(task(), input({ sprintId: "next" }), enabled)).not.toMatchObject({
      wanted: { follow: true },
    });
    const parent = parentTask({ sprint_id: "active", sprint_state: "active" });
    expect(
      check(task(), input({ parentId: "parent" }), { ...enabled, parent, ...UNDER_LIMIT }),
    ).toEqual({
      kind: "checked",
      parent,
      wanted: { kind: "sprint", sprintId: "active", follow: true },
    });
    expect(check(task(), input({ title: "New" }), enabled)).toEqual({
      kind: "checked",
      parent: undefined,
      wanted: undefined,
    });
  });
});

describe("decideUpdate: the rules after placement, the values and the history (WS-168)", () => {
  it("refuses a severity on a task that is not a bug, and clears it when a bug stops being one", () => {
    const onlyBugs = invalid("severity", "Only a bug has a severity.");
    expect(decide(task(), input({ severity: "high" }))).toMatchObject(onlyBugs);
    const bug = task({ type: "bug", severity: "high" });
    expect(decide(bug, input({ type: "story", severity: "low" }))).toMatchObject(onlyBugs);
    expect(decide(bug, input({ type: "story" }))).toMatchObject({
      kind: "decided",
      values: { type: "story", severity: null },
    });
    expect(decide(bug, input({ severity: null }))).toMatchObject({
      values: { severity: null },
    });
    expect(decide(task(), input({ type: "bug", severity: "low" }))).toMatchObject({
      values: { type: "bug", severity: "low" },
    });
  });

  it("refuses a new team that does not exist; does not check a kept one", () => {
    const noTeam = invalid("assigneeTeamId", "There is no such team.");
    expect(decide(task(), input({ assigneeTeamId: "team" }))).toMatchObject(noTeam);
    expect(decide(task(), input({ assigneeTeamId: "team" }), { teamExists: false })).toMatchObject(
      noTeam,
    );
    expect(decide(task(), input({ assigneeTeamId: "team" }), { teamExists: true })).toMatchObject({
      values: { assigneeTeamId: "team" },
    });
    expect(
      decide(task({ assignee_team_id: "team" }), input({ assigneeTeamId: "team" })),
    ).toMatchObject({ kind: "decided" });
    expect(
      decide(task({ assignee_team_id: "team" }), input({ assigneeTeamId: null })),
    ).toMatchObject({ values: { assigneeTeamId: null } });
  });

  it("refuses a new assignee who is not a person or is disabled; does not check a kept one", () => {
    const notPerson = invalid("assigneeAccountId", "Not a person who can be assigned.");
    expect(decide(task(), input({ assigneeAccountId: "agent" }), { person: null })).toMatchObject(
      notPerson,
    );
    expect(decide(task(), input({ assigneeAccountId: "agent" }))).toMatchObject(notPerson);
    expect(
      decide(task(), input({ assigneeAccountId: "gone" }), { person: { active: false } }),
    ).toMatchObject(refused("account_inactive"));
    expect(
      decide(task(), input({ assigneeAccountId: "ana" }), { person: { active: true } }),
    ).toMatchObject({ values: { assigneeAccountId: "ana" } });
    expect(
      decide(task({ assignee_account_id: "gone" }), input({ assigneeAccountId: "gone" })),
    ).toMatchObject({ kind: "decided" });
  });

  it("refuses a new epic of another project; a sub-task's epic is its parent's", () => {
    const notEpic = invalid("epicId", "Not an epic of this project.");
    expect(decide(task(), input({ epicId: "epic" }), { epicInProject: false })).toMatchObject(
      notEpic,
    );
    expect(decide(task(), input({ epicId: "epic" }))).toMatchObject(notEpic);
    expect(decide(task(), input({ epicId: "epic" }), { epicInProject: true })).toMatchObject({
      values: { epicId: "epic" },
    });
    expect(decide(task({ epic_id: "epic" }), input({ epicId: null }))).toMatchObject({
      values: { epicId: null },
    });
    // A sub-task's epic is its parent's, checked by `checkUpdate`, never against the project.
    const parent = parentTask({ epic_id: "epic" });
    expect(decide(task(), input({ parentId: "parent" }), { parent })).toMatchObject({
      values: { epicId: "epic", parentId: "parent" },
    });
  });

  it("refuses a label not of the project; answers the labels only when they change", () => {
    const bug = { id: "bug", name: "bug" };
    const ui = { id: "ui", name: "ui" };
    expect(decide(task(), input({ labelIds: ["bug", "ui"] }), { labels: [bug] })).toMatchObject(
      invalid("labelIds", "Not a label of this project."),
    );
    expect(decide(task(), input({ labelIds: ["bug"] }))).toMatchObject(
      invalid("labelIds", "Not a label of this project."),
    );
    const labelled = task({ labels: [{ ...bug, colour: "red" }] });
    const same = decide(labelled, input({ labelIds: ["bug"] }), { labels: [bug] });
    expect(same).toMatchObject({ kind: "decided", history: [] });
    expect(same).not.toHaveProperty("labels");
    expect(
      decide(labelled, input({ labelIds: ["ui", "bug"] }), { labels: [bug, ui] }),
    ).toMatchObject({ labels: [bug, ui] });
    expect(decide(labelled, input({ labelIds: [] }), { labels: [] })).toMatchObject({
      labels: [],
    });
  });

  it("answers every field's new value, kept when not sent", () => {
    const before = task({
      type: "bug",
      severity: "low",
      priority: "high",
      due_date: "2026-12-31",
      story_points: 3,
      assignee_team_id: "team",
      assignee_account_id: "ana",
      epic_id: "epic",
      sprint_id: "next",
      sprint_state: "planned",
    });
    expect(decide(before, input({ title: "New" }))).toEqual({
      kind: "decided",
      values: {
        title: "New",
        description: "",
        type: "bug",
        severity: "low",
        priority: "high",
        dueDate: "2026-12-31",
        storyPoints: 3,
        assigneeTeamId: "team",
        assigneeAccountId: "ana",
        epicId: "epic",
        parentId: null,
        sprintId: "next",
      },
      history: [
        {
          taskId: "task",
          actor,
          type: "field_changed",
          field: "title",
          oldValue: "Title",
          newValue: "New",
        },
      ],
    });
    expect(
      decide(before, input({ dueDate: null, storyPoints: null, priority: "low" })),
    ).toMatchObject({ values: { dueDate: null, storyPoints: null, priority: "low" } });
    expect(
      decide(before, input({ sprintId: null }), {
        placement: { sprintId: null, columnId: null },
      }),
    ).toMatchObject({ values: { sprintId: null } });
  });

  it("records changed fields in catalogue order, then labels, moved and the sprint", () => {
    const before = task({ sprint_id: null, column_id: "todo" });
    const answer = decide(
      before,
      input({
        storyPoints: 2,
        title: "New",
        priority: "high",
        assigneeTeamId: "team",
        labelIds: ["bug"],
        sprintId: "next",
      }),
      {
        teamExists: true,
        labels: [{ id: "bug", name: "bug" }],
        placement: { sprintId: "next", columnId: null },
      },
    );
    expect(answer).toMatchObject({ kind: "decided" });
    if (answer.kind !== "decided") return;
    expect(answer.history.map((entry) => [entry.type, entry.field])).toEqual([
      ["field_changed", "title"],
      ["field_changed", "priority"],
      ["field_changed", "storyPoints"],
      ["field_changed", "assigneeTeamId"],
      ["field_changed", "labels"],
      ["moved", undefined],
      ["field_changed", "sprintId"],
    ]);
    expect(answer.history.at(-3)).toEqual({
      taskId: "task",
      actor,
      type: "field_changed",
      field: "labels",
      oldValue: [],
      newValue: [{ id: "bug", name: "bug" }],
    });
    expect(answer.history.at(-2)).toEqual({
      taskId: "task",
      actor,
      type: "moved",
      oldValue: { columnId: "todo" },
      newValue: { columnId: null },
    });
    expect(answer.history.at(-1)).toEqual({
      taskId: "task",
      actor,
      type: "field_changed",
      field: "sprintId",
      oldValue: null,
      newValue: "next",
    });
  });

  it("compares story points as numbers and due dates as days", () => {
    const before = task({ story_points: 3.5, due_date: "2026-12-31" });
    expect(decide(before, input({ storyPoints: 3.5, dueDate: "2026-12-31" }))).toMatchObject({
      kind: "decided",
      history: [],
    });
  });
});

function creation(overrides: Partial<CreateTaskRequest> = {}): CreateTaskRequest {
  return { title: "New", ...overrides };
}

function checkNew(request: CreateTaskRequest, facts: Partial<CreateFacts> = {}) {
  return checkCreate(request, {
    projectId: "project",
    sprintsEnabled: false,
    activeSprintId: null,
    column: "todo",
    ...facts,
  });
}

describe("checkCreate: the rules of a creation before placement (WS-169)", () => {
  it("refuses a sprint without sprints, before the column", () => {
    expect(checkNew(creation({ sprintId: "next" }), { column: undefined })).toMatchObject(
      refused("sprints_disabled"),
    );
  });

  it("refuses a column it did not find, before the team", () => {
    expect(
      checkNew(creation({ columnId: "gone", assigneeTeamId: "gone" }), { column: undefined }),
    ).toMatchObject(invalid("columnId", "Not a column of this project."));
  });

  it("refuses a team that does not exist, and a person who is not one or is disabled", () => {
    expect(checkNew(creation({ assigneeTeamId: "team" }), { teamExists: false })).toMatchObject(
      invalid("assigneeTeamId", "There is no such team."),
    );
    expect(checkNew(creation({ assigneeTeamId: "team" }))).toMatchObject(
      invalid("assigneeTeamId", "There is no such team."),
    );
    expect(
      checkNew(creation({ assigneeTeamId: "team", assigneeAccountId: "agent" }), {
        teamExists: true,
        person: null,
      }),
    ).toMatchObject(invalid("assigneeAccountId", "Not a person who can be assigned."));
    expect(
      checkNew(creation({ assigneeAccountId: "gone" }), { person: { active: false } }),
    ).toMatchObject(refused("account_inactive"));
    expect(
      checkNew(creation({ assigneeAccountId: "ana" }), { person: { active: true } }),
    ).toMatchObject({ kind: "checked" });
  });

  it("refuses a parent that is missing, of another project, a sub-task, or too full", () => {
    expect(
      checkNew(creation({ parentId: "OPA-9", assigneeAccountId: "ana" }), {
        person: { active: true },
      }),
    ).toMatchObject(invalid("parentId", "No live task with this id or key."));
    expect(
      checkNew(creation({ parentId: "parent" }), {
        parent: parentTask({ project_id: "other" }),
        parentSubtasks: 0,
      }),
    ).toMatchObject(invalid("parentId", "Not a task of this project."));
    expect(
      checkNew(creation({ parentId: "parent" }), {
        parent: parentTask({ parent_task_id: "grandparent" }),
        parentSubtasks: 0,
      }),
    ).toMatchObject(invalid("parentId", "A sub-task cannot have sub-tasks."));
    expect(
      checkNew(creation({ parentId: "parent" }), { parent: parentTask(), parentSubtasks: 100 }),
    ).toMatchObject(refused("too_many_subtasks"));
    expect(checkNew(creation({ parentId: "parent" }), { parent: parentTask() })).toMatchObject(
      refused("too_many_subtasks"),
    );
    expect(
      checkNew(creation({ parentId: "parent" }), { parent: parentTask(), parentSubtasks: 99 }),
    ).toMatchObject({ kind: "checked", parent: { id: "parent" } });
  });

  it("refuses a sub-task's epic other than its parent's, and a parent in a completed sprint", () => {
    const parent = parentTask({ epic_id: "epic", sprint_id: "done", sprint_state: "completed" });
    expect(
      checkNew(creation({ parentId: "parent", epicId: "other" }), { parent, parentSubtasks: 0 }),
    ).toMatchObject(invalid("epicId", "A sub-task's epic is its parent's."));
    expect(
      checkNew(creation({ parentId: "parent", epicId: "epic" }), { parent, parentSubtasks: 0 }),
    ).toMatchObject(refused("sprint_completed"));
  });

  it("refuses an epic of another project, and a label not of the project", () => {
    expect(checkNew(creation({ epicId: "epic" }), { epicInProject: false })).toMatchObject(
      invalid("epicId", "Not an epic of this project."),
    );
    expect(
      checkNew(creation({ epicId: "epic", labelIds: ["bug", "gone"] }), {
        epicInProject: true,
        labels: [{ id: "bug", name: "bug" }],
      }),
    ).toMatchObject(invalid("labelIds", "Not a label of this project."));
    expect(
      checkNew(creation({ labelIds: ["bug"] }), { labels: [{ id: "bug", name: "bug" }] }),
    ).toMatchObject({ kind: "checked", labels: [{ id: "bug", name: "bug" }] });
    expect(checkNew(creation())).toMatchObject({ kind: "checked", labels: undefined });
  });

  it("refuses a column with a sprint other than the active one, and the active sprint in the backlog", () => {
    const sprints = { sprintsEnabled: true, activeSprintId: "now" };
    const message = "A column goes with the active sprint, the backlog with any other.";
    expect(
      checkNew(creation({ columnId: "todo", sprintId: "next", labelIds: ["gone"] }), {
        ...sprints,
        labels: [],
      }),
    ).toMatchObject(invalid("labelIds", "Not a label of this project."));
    expect(checkNew(creation({ columnId: "todo", sprintId: "next" }), sprints)).toMatchObject(
      invalid("sprintId", message),
    );
    expect(
      checkNew(creation({ columnId: null, sprintId: "now" }), { ...sprints, column: null }),
    ).toMatchObject(invalid("sprintId", message));
  });

  it("refuses a sub-task's sprint other than its parent's", () => {
    const parent = parentTask({ sprint_id: "next", sprint_state: "planned" });
    expect(
      checkNew(creation({ parentId: "parent", sprintId: "later" }), {
        sprintsEnabled: true,
        column: null,
        parent,
        parentSubtasks: 0,
      }),
    ).toMatchObject(invalid("sprintId", "A sub-task's sprint is its parent's."));
    expect(
      checkNew(creation({ parentId: "parent", columnId: null, sprintId: "next" }), {
        sprintsEnabled: true,
        column: null,
        parent,
        parentSubtasks: 0,
      }),
    ).toMatchObject({ kind: "checked", wanted: { kind: "sprint", sprintId: "next" } });
  });

  it("asks for the column, the sprint sent, the backlog, or the parent's sprint to follow", () => {
    expect(checkNew(creation())).toEqual({
      kind: "checked",
      parent: undefined,
      wanted: { kind: "column", columnId: "todo" },
      labels: undefined,
    });
    const sprints = { sprintsEnabled: true, activeSprintId: "now", column: null };
    expect(checkNew(creation({ sprintId: "next" }), sprints)).toMatchObject({
      wanted: { kind: "sprint", sprintId: "next" },
    });
    expect(checkNew(creation({ columnId: null }), sprints)).toMatchObject({
      wanted: { kind: "backlog" },
    });
    expect(
      checkNew(creation({ parentId: "parent" }), {
        ...sprints,
        parent: parentTask({ sprint_id: "now", sprint_state: "active" }),
        parentSubtasks: 0,
      }),
    ).toMatchObject({ wanted: { kind: "sprint", sprintId: "now" } });
    expect(checkNew(creation(), sprints)).toMatchObject({
      wanted: { kind: "sprint", sprintId: null },
    });
  });
});

describe("decideCreate: the new task's values (WS-169)", () => {
  const placement = { sprintId: null, columnId: "todo" };

  it("refuses a severity on a task that is not a bug", () => {
    expect(
      decideCreate(creation({ severity: "high" }), { parent: undefined, placement }),
    ).toMatchObject(invalid("severity", "Only a bug has a severity."));
    expect(
      decideCreate(creation({ type: "bug", severity: "high" }), { parent: undefined, placement }),
    ).toMatchObject({ kind: "decided", values: { type: "bug", severity: "high" } });
  });

  it("answers the new task's values: defaults, the parent's epic and the placement's sprint", () => {
    expect(decideCreate(creation(), { parent: undefined, placement })).toEqual({
      kind: "decided",
      values: {
        title: "New",
        description: "",
        type: "task",
        severity: null,
        priority: "none",
        dueDate: null,
        storyPoints: null,
        assigneeTeamId: null,
        assigneeAccountId: null,
        epicId: null,
        parentId: null,
        sprintId: null,
      },
    });
    expect(
      decideCreate(
        creation({
          description: "Body",
          priority: "high",
          dueDate: "2026-12-31",
          storyPoints: 2.5,
          assigneeTeamId: "team",
          assigneeAccountId: "ana",
        }),
        {
          parent: parentTask({ epic_id: "epic" }),
          placement: { sprintId: "now", columnId: "todo" },
        },
      ),
    ).toMatchObject({
      values: {
        description: "Body",
        priority: "high",
        dueDate: "2026-12-31",
        storyPoints: 2.5,
        assigneeTeamId: "team",
        assigneeAccountId: "ana",
        epicId: "epic",
        parentId: "parent",
        sprintId: "now",
      },
    });
    expect(
      decideCreate(creation({ epicId: "epic" }), { parent: undefined, placement }),
    ).toMatchObject({ values: { epicId: "epic" } });
  });
});
