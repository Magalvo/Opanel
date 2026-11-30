// Task families stay in one sprint (WS-145 tests 2 to 9): turning sprints on, restoring a
// sub-task, and the two rules of WT-10 decisions 5 and 9 after every write path.
import { eq, sql } from "drizzle-orm";
import { describe, expect, it } from "vitest";

import type { Task } from "@/lib/schemas/tasks";
import { createTestAccount, testActor } from "@/server/auth/testing";
import { getDb } from "@/server/db/client";
import { taskEvents } from "@/server/db/schema";
import { ApiError } from "@/server/http/errors";

import { deleteColumn, listColumns } from "./columns";
import { listenForEvents } from "./events-testing";
import { createProject, getProject, updateProject } from "./projects";
import {
  completeSprint,
  createSprint,
  deleteSprint,
  getSprint,
  listSprints,
  startSprint,
} from "./sprints";
import {
  createTask,
  deleteTask,
  getTask,
  listBacklog,
  moveTask,
  restoreTask,
  updateTask,
} from "./tasks";

const DATES = { startDate: "2026-12-01", endDate: "2026-12-14" };

type Ref = Pick<Task, "id">;

/**
 * The rules WI-145 guards, read from the database: in a project with sprints, a live task
 * has a column exactly while its sprint is active or completed (WT-10 decision 5), and a
 * live sub-task is in its parent's sprint (decision 9). Fails naming every task that
 * breaks one.
 */
async function expectSprintRules(projectId: string, step = "") {
  const broken = await getDb().execute(sql`
    select t.title, t.column_id is not null as on_board, s.name as sprint, s.state,
      parent.title as parent, parent_sprint.name as parent_sprint
    from tasks t
    left join sprints s on s.id = t.sprint_id
    left join tasks parent on parent.id = t.parent_task_id
    left join sprints parent_sprint on parent_sprint.id = parent.sprint_id
    where t.project_id = ${projectId} and t.deleted_at is null
      and ((t.column_id is not null) <> coalesce(s.state in ('active', 'completed'), false)
        or (t.parent_task_id is not null and t.sprint_id is distinct from parent.sprint_id))
    order by t.number`);
  expect([...broken], step).toEqual([]);
}

/** A project without sprints, its three columns, a Manager and a Member. */
async function setup() {
  const manager = testActor(
    await createTestAccount({ name: "Manager", email: "manager@example.com", role: "manager" }),
  );
  const mia = testActor(
    await createTestAccount({ name: "Mia", email: "mia@example.com", role: "member" }),
  );
  const { id: projectId } = await createProject(manager, { key: "OPA", name: "Opanel" });
  const [todo, doing, done] = (await listColumns(manager, "OPA")).items;
  if (!todo || !doing || !done) throw new Error("no columns");

  const version = async (task: Ref) => (await getTask(mia, task.id)).version;
  const sprintVersion = async (sprint: Ref) => (await getSprint(manager, sprint.id)).version;
  return {
    manager,
    mia,
    projectId,
    todo,
    doing,
    done,
    /** Turns sprints on or off. Once they are on, both rules must hold. */
    async sprints(enabled: boolean) {
      const project = await getProject(manager, "OPA");
      await updateProject(manager, "OPA", { sprintsEnabled: enabled, version: project.version });
      if (enabled) await expectSprintRules(projectId, "sprints on");
    },
    /** A new task: in a column or, with none, in the backlog. */
    create(title: string, columnId: string | null = null) {
      return createTask(mia, "OPA", { title, columnId });
    },
    createIn(sprint: Ref, title: string) {
      return createTask(mia, "OPA", { title, sprintId: sprint.id });
    },
    /** A new sub-task: with no `columnId`, where the default puts it. */
    createSub(parent: Ref, title: string, columnId?: string | null) {
      return createTask(mia, "OPA", {
        title,
        parentId: parent.id,
        ...(columnId === undefined ? {} : { columnId }),
      });
    },
    async move(task: Ref, columnId: string | null, extra: { sprintId?: string | null } = {}) {
      return moveTask(mia, task.id, { columnId, ...extra, version: await version(task) });
    },
    async edit(task: Ref, input: { sprintId?: string | null; parentId?: string | null }) {
      return updateTask(mia, task.id, { ...input, version: await version(task) });
    },
    remove(task: Ref) {
      return deleteTask(manager, task.id);
    },
    restore(task: Ref) {
      return restoreTask(manager, task.id);
    },
    sprint(name: string) {
      return createSprint(manager, "OPA", { name, ...DATES });
    },
    async start(sprint: Ref) {
      return startSprint(manager, sprint.id, { version: await sprintVersion(sprint) });
    },
    async complete(sprint: Ref, moveUnfinishedTo: string | null = null) {
      return completeSprint(manager, sprint.id, {
        moveUnfinishedTo,
        version: await sprintVersion(sprint),
      });
    },
    async active() {
      const sprint = (await listSprints(manager, "OPA", { limit: 50 })).items.find(
        (item) => item.state === "active",
      );
      if (!sprint) throw new Error("no active sprint");
      return sprint;
    },
    async sprintNames() {
      return (await listSprints(mia, "OPA", { limit: 50 })).items.map((sprint) => sprint.name);
    },
    async backlog() {
      return (await listBacklog(mia, "OPA", { limit: 100 })).items.map((task) => task.title);
    },
  };
}

type Setup = Awaited<ReturnType<typeof setup>>;

async function rowOf(task: Ref) {
  const [row] = await getDb().execute<{
    column_id: string | null;
    sprint_id: string | null;
    parent_task_id: string | null;
    position: string;
    version: number;
  }>(sql`
    select column_id, sprint_id, parent_task_id, position, version from tasks
    where id = ${task.id}`);
  if (!row) throw new Error("no task");
  return row;
}

async function placeOf(task: Ref) {
  const row = await rowOf(task);
  return { columnId: row.column_id, sprintId: row.sprint_id };
}

async function historyOf(task: Ref) {
  return getDb()
    .select()
    .from(taskEvents)
    .where(eq(taskEvents.taskId, task.id))
    .orderBy(taskEvents.id);
}

/** The whole row and its history: equal before and after when nothing wrote the task. */
async function written(task: Ref) {
  const [row] = await getDb().execute<{ row: unknown }>(
    sql`select to_jsonb(t) as row from tasks t where t.id = ${task.id}`,
  );
  return { row: row?.row, history: await historyOf(task) };
}

/** A task's last entries, as type, field, old value, new value and who made the change. */
async function lastEntries(task: Ref, count: number) {
  return (await historyOf(task))
    .slice(-count)
    .map((e) => [e.type, e.field, e.oldValue, e.newValue, e.actorAccountId]);
}

async function columnTitles(columnId: string) {
  const rows = await getDb().execute<{ title: string }>(sql`
    select title from tasks where column_id = ${columnId} and deleted_at is null
    order by position collate "C", id`);
  return rows.map((row) => row.title);
}

/** A sprint's whole row, frozen progress included. */
async function sprintRow(sprint: Ref) {
  const [row] = await getDb().execute<{ row: unknown }>(
    sql`select to_jsonb(s) as row from sprints s where s.id = ${sprint.id}`,
  );
  return row?.row;
}

async function lastStarted() {
  const [row] = await getDb().execute<{ data: unknown }>(sql`
    select data from audit_log where action = 'sprint.started' order by id desc limit 1`);
  return row?.data;
}

async function errorCode(promise: Promise<unknown>) {
  try {
    await promise;
  } catch (error) {
    if (error instanceof ApiError) return error.code;
    throw error;
  }
  return "no error";
}

/** The events `write` sends, as type, entity and version. */
async function eventsOf(write: () => Promise<unknown>) {
  const listener = await listenForEvents();
  try {
    await write();
    await listener.settle();
    return listener.events().map((e) => [e.type, e.entityId, e.version]);
  } finally {
    await listener.close();
  }
}

describe("turning sprints on, a family partly on the board (WS-145 test 2)", () => {
  it("brings a parent's backlog sub-task along, with entries, versions, events and the count", async () => {
    const s = await setup();
    const parent = await s.create("Parent", s.doing.id);
    const sub = await s.createSub(parent, "Sub", null);
    const solo = await s.create("Solo", s.todo.id);
    const loose = await s.create("Loose");

    const events = await eventsOf(() => s.sprints(true));

    const sprint = await s.active();
    expect(await placeOf(parent)).toEqual({ columnId: s.doing.id, sprintId: sprint.id });
    expect(await placeOf(sub)).toEqual({ columnId: s.todo.id, sprintId: sprint.id });
    expect(await placeOf(loose)).toEqual({ columnId: null, sprintId: null });
    expect((await rowOf(loose)).version).toBe(1);
    expect(await lastEntries(sub, 2)).toEqual([
      ["moved", null, { columnId: null }, { columnId: s.todo.id }, s.manager.accountId],
      ["field_changed", "sprintId", null, sprint.id, s.manager.accountId],
    ]);
    expect((await historyOf(parent)).map((e) => e.type)).toEqual(["created", "field_changed"]);
    expect(await lastEntries(parent, 1)).toEqual([
      ["field_changed", "sprintId", null, sprint.id, s.manager.accountId],
    ]);
    expect(events).toEqual([
      ["task.updated", solo.id, 2],
      ["task.updated", parent.id, 2],
      ["task.moved", sub.id, 2],
      // Its sub-task changed column, so the parent is announced (as `announceParents`).
      ["task.updated", parent.id, 2],
      ["sprint.changed", sprint.id, 1],
      ["project.changed", s.projectId, 2],
    ]);
    expect(await lastStarted()).toMatchObject({ name: "Sprint 1", tasks: 3 });
    expect(sprint.progress.totalTasks).toBe(3);
  });

  it("brings a sub-task's backlog parent along, and its other sub-tasks", async () => {
    const s = await setup();
    const parent = await s.create("Parent");
    const sub = await s.createSub(parent, "Sub", s.done.id);
    const other = await s.createSub(parent, "Other sub", null);

    const events = await eventsOf(() => s.sprints(true));

    const sprint = await s.active();
    expect(await placeOf(parent)).toEqual({ columnId: s.todo.id, sprintId: sprint.id });
    expect(await placeOf(sub)).toEqual({ columnId: s.done.id, sprintId: sprint.id });
    expect(await placeOf(other)).toEqual({ columnId: s.todo.id, sprintId: sprint.id });
    expect(await columnTitles(s.todo.id)).toEqual(["Parent", "Other sub"]);
    expect(events).toEqual([
      ["task.moved", parent.id, 2],
      ["task.updated", sub.id, 2],
      ["task.moved", other.id, 2],
      ["task.updated", parent.id, 2],
      ["sprint.changed", sprint.id, 1],
      ["project.changed", s.projectId, 2],
    ]);
    expect(await lastStarted()).toMatchObject({ tasks: 3 });
  });

  it("puts them at the bottom of the first column: families by their head's place, the head first", async () => {
    const s = await setup();
    // Two heads in the backlog, not in the order of their creation, each with a sub-task on
    // the board; the first one's other sub-tasks are ranked against their creation too.
    const second = await s.create("Backlog second");
    const first = await s.create("Backlog first");
    await moveTask(s.mia, first.id, { columnId: null, beforeTaskId: second.id, version: 1 });
    await s.createSub(second, "Second's card", s.done.id);
    await s.createSub(first, "First's card", s.doing.id);
    const firstB = await s.createSub(first, "First's B", null);
    const firstA = await s.createSub(first, "First's A", null);
    await moveTask(s.mia, firstA.id, { columnId: null, beforeTaskId: firstB.id, version: 1 });
    // Two heads on the board: the one in the later column was created first.
    const later = await s.create("Later", s.done.id);
    const earlier = await s.create("Earlier", s.doing.id);
    await s.createSub(later, "Later's sub", null);
    await s.createSub(earlier, "Earlier's sub", null);
    await s.create("Already there", s.todo.id);
    // A deleted task keeps its place at the bottom, so it counts.
    const gone = await s.create("Gone", s.todo.id);
    await s.remove(gone);

    await s.sprints(true);

    expect(await columnTitles(s.todo.id)).toEqual([
      "Already there",
      "Earlier's sub",
      "Later's sub",
      "Backlog first",
      "First's A",
      "First's B",
      "Backlog second",
    ]);
    const [top] = await getDb().execute<{ position: string }>(sql`
      select position from tasks where title = 'Earlier''s sub'`);
    expect((top?.position ?? "") > (await rowOf(gone)).position).toBe(true);
    expect(await columnTitles(s.doing.id)).toEqual(["First's card", "Earlier"]);
    expect(await s.backlog()).toEqual([]);
  });

  it("brings along a parent in a planned sprint that its sub-task left for a column", async () => {
    const s = await setup();
    await s.sprints(true);
    const next = await s.sprint("Next");
    const parent = await s.createIn(next, "Parent");
    const sub = await s.createSub(parent, "Sub");
    await s.sprints(false);
    await s.move(sub, s.doing.id);
    expect([await placeOf(parent), await placeOf(sub)]).toEqual([
      { columnId: null, sprintId: next.id },
      { columnId: s.doing.id, sprintId: null },
    ]);

    await s.sprints(true);

    const sprint = await s.active();
    expect(await placeOf(parent)).toEqual({ columnId: s.todo.id, sprintId: sprint.id });
    expect(await placeOf(sub)).toEqual({ columnId: s.doing.id, sprintId: sprint.id });
    expect((await getSprint(s.mia, next.id)).progress.totalTasks).toBe(0);
  });

  it("writes no deleted task of the family", async () => {
    const s = await setup();
    const parent = await s.create("Parent", s.doing.id);
    const gone = await s.createSub(parent, "Gone", null);
    await s.remove(gone);
    const before = await written(gone);

    await s.sprints(true);

    expect(await written(gone)).toEqual(before);
  });
});

describe("turning sprints on, a family in the backlog (WS-145 test 3)", () => {
  /** Sprints off: a parent with a kept planned sprint, whose sub-task lost it to a column. */
  async function lostPlanned(s: Setup) {
    await s.sprints(true);
    const next = await s.sprint("Next");
    const parent = await s.createIn(next, "Parent");
    const sub = await s.createSub(parent, "Sub");
    await s.create("Between");
    await s.sprints(false);
    await s.move(sub, s.doing.id);
    await s.move(sub, null);
    expect([await placeOf(parent), await placeOf(sub)]).toEqual([
      { columnId: null, sprintId: next.id },
      { columnId: null, sprintId: null },
    ]);
    return { next, parent, sub };
  }

  it("puts it in the head's planned sprint, keeping the ranks and creating no Sprint 1", async () => {
    const s = await setup();
    const { next, parent, sub } = await lostPlanned(s);
    const parentBefore = await written(parent);
    const before = await rowOf(sub);

    const events = await eventsOf(() => s.sprints(true));

    expect(await rowOf(sub)).toEqual({
      ...before,
      sprint_id: next.id,
      version: before.version + 1,
    });
    expect(await lastEntries(sub, 1)).toEqual([
      ["field_changed", "sprintId", null, next.id, s.manager.accountId],
    ]);
    expect(await written(parent)).toEqual(parentBefore);
    expect(await s.backlog()).toEqual(["Parent", "Between", "Sub"]);
    expect(await s.sprintNames()).toEqual(["Next"]);
    expect(events.map(([type, id]) => [type, id])).toEqual([
      ["task.updated", sub.id],
      ["project.changed", s.projectId],
    ]);
  });

  it("unschedules it when the head has no sprint, whatever its sub-task kept", async () => {
    const s = await setup();
    await s.sprints(true);
    const next = await s.sprint("Next");
    const parent = await s.createIn(next, "Parent");
    const sub = await s.createSub(parent, "Sub");
    await s.remove(sub);
    await s.sprints(false);
    // The parent loses the planned sprint to a column; the deleted sub-task keeps it and,
    // with sprints off, is restored where it was.
    await s.move(parent, s.doing.id);
    await s.move(parent, null);
    await s.restore(sub);
    expect([await placeOf(parent), await placeOf(sub)]).toEqual([
      { columnId: null, sprintId: null },
      { columnId: null, sprintId: next.id },
    ]);
    const before = await rowOf(sub);

    await s.sprints(true);

    expect(await placeOf(parent)).toEqual({ columnId: null, sprintId: null });
    expect(await rowOf(sub)).toEqual({ ...before, sprint_id: null, version: before.version + 1 });
  });

  it("writes nothing, and creates no Sprint 1, when every family is in place", async () => {
    const s = await setup();
    await s.sprints(true);
    const next = await s.sprint("Next");
    const planned = await s.createIn(next, "Planned");
    const plannedSub = await s.createSub(planned, "Planned sub");
    await s.sprints(false);
    const parent = await s.create("Parent");
    const sub = await s.createSub(parent, "Sub", null);
    const tasks = [planned, plannedSub, parent, sub];
    const before = await Promise.all(tasks.map(written));

    const events = await eventsOf(() => s.sprints(true));

    expect(await Promise.all(tasks.map(written))).toEqual(before);
    expect(await s.sprintNames()).toEqual(["Next"]);
    expect(events.map(([type]) => type)).toEqual(["project.changed"]);
    expect(await lastStarted()).toBeUndefined();
  });
});

/** A completed "Old" whose record is a parent and its sub-task, both done; sprints are off. */
async function record(s: Setup) {
  await s.sprints(true);
  const old = await s.sprint("Old");
  const parent = await s.createIn(old, "Parent");
  const sub = await s.createSub(parent, "Sub");
  await s.start(old);
  await s.move(parent, s.done.id);
  await s.move(sub, s.done.id);
  await s.complete(old);
  await s.sprints(false);
  expect([await placeOf(parent), await placeOf(sub)]).toEqual([
    { columnId: s.done.id, sprintId: old.id },
    { columnId: s.done.id, sprintId: old.id },
  ]);
  return { old, parent, sub };
}

describe("turning sprints on, a family in a completed sprint (WS-145 test 4)", () => {
  it("does not write a wholly recorded family, beside one that joins Sprint 1", async () => {
    const s = await setup();
    const { old, parent, sub } = await record(s);
    const other = await s.create("Other", s.doing.id);
    const before = [await written(parent), await written(sub), await sprintRow(old)];

    const events = await eventsOf(() => s.sprints(true));

    expect([await written(parent), await written(sub), await sprintRow(old)]).toEqual(before);
    const sprint = await s.active();
    expect(events.map(([type, id]) => [type, id])).toEqual([
      ["task.updated", other.id],
      ["sprint.changed", sprint.id],
      ["project.changed", s.projectId],
    ]);
    expect(await lastStarted()).toMatchObject({ tasks: 1 });
  });

  it("takes out of the record a parent whose sub-task is on the board in no sprint", async () => {
    const s = await setup();
    const { old, parent, sub } = await record(s);
    // Through the services, with sprints off: to the backlog with `sprintId: null`, which a
    // sub-task may, then to a column.
    await s.move(sub, null, { sprintId: null });
    await s.move(sub, s.doing.id);
    expect([await placeOf(parent), await placeOf(sub)]).toEqual([
      { columnId: s.done.id, sprintId: old.id },
      { columnId: s.doing.id, sprintId: null },
    ]);
    const frozen = await sprintRow(old);
    const before = await rowOf(parent);

    await s.sprints(true);

    const sprint = await s.active();
    expect(await rowOf(parent)).toEqual({
      ...before,
      sprint_id: sprint.id,
      version: before.version + 1,
    });
    expect(await placeOf(sub)).toEqual({ columnId: s.doing.id, sprintId: sprint.id });
    expect(await lastEntries(parent, 1)).toEqual([
      ["field_changed", "sprintId", old.id, sprint.id, s.manager.accountId],
    ]);
    expect(await sprintRow(old)).toEqual(frozen);
  });

  it("takes out of the record a sub-task whose parent is on the board in no sprint", async () => {
    const s = await setup();
    const { old, parent, sub } = await record(s);
    // The parent leaves the record while the sub-task is deleted, and with sprints off the
    // sub-task is restored where it was.
    await s.remove(sub);
    await s.move(parent, null, { sprintId: null });
    await s.move(parent, s.doing.id);
    await s.restore(sub);
    expect([await placeOf(parent), await placeOf(sub)]).toEqual([
      { columnId: s.doing.id, sprintId: null },
      { columnId: s.done.id, sprintId: old.id },
    ]);
    const frozen = await sprintRow(old);

    await s.sprints(true);

    const sprint = await s.active();
    expect([await placeOf(parent), await placeOf(sub)]).toEqual([
      { columnId: s.doing.id, sprintId: sprint.id },
      { columnId: s.done.id, sprintId: sprint.id },
    ]);
    expect(await sprintRow(old)).toEqual(frozen);
  });

  it("brings back a recorded parent that went to the backlog, its sub-task leaving the record", async () => {
    const s = await setup();
    const { old, parent, sub } = await record(s);
    await s.move(parent, null);
    expect([await placeOf(parent), await placeOf(sub)]).toEqual([
      { columnId: null, sprintId: old.id },
      { columnId: s.done.id, sprintId: old.id },
    ]);
    const frozen = await sprintRow(old);

    await s.sprints(true);

    const sprint = await s.active();
    expect([await placeOf(parent), await placeOf(sub)]).toEqual([
      { columnId: s.todo.id, sprintId: sprint.id },
      { columnId: s.done.id, sprintId: sprint.id },
    ]);
    expect(await sprintRow(old)).toEqual(frozen);
  });

  it("brings back a recorded sub-task that went to the backlog, its parent leaving the record", async () => {
    const s = await setup();
    const { old, parent, sub } = await record(s);
    await s.move(sub, null);
    expect(await placeOf(sub)).toEqual({ columnId: null, sprintId: old.id });
    const frozen = await sprintRow(old);

    await s.sprints(true);

    const sprint = await s.active();
    expect([await placeOf(parent), await placeOf(sub)]).toEqual([
      { columnId: s.done.id, sprintId: sprint.id },
      { columnId: s.todo.id, sprintId: sprint.id },
    ]);
    expect(await sprintRow(old)).toEqual(frozen);
  });
});

describe("turning sprints on, a recorded task moved to the backlog (WS-145 test 5)", () => {
  it("unschedules a task alone, keeping its rank", async () => {
    const s = await setup();
    await s.sprints(true);
    const old = await s.sprint("Old");
    const task = await s.createIn(old, "Task");
    await s.start(old);
    await s.move(task, s.done.id);
    await s.complete(old);
    await s.sprints(false);
    await s.create("Above");
    // With sprints off, a move to the backlog keeps the completed sprint.
    await s.move(task, null);
    expect(await placeOf(task)).toEqual({ columnId: null, sprintId: old.id });
    const before = await rowOf(task);
    const frozen = await sprintRow(old);

    const events = await eventsOf(() => s.sprints(true));

    expect(await rowOf(task)).toEqual({ ...before, sprint_id: null, version: before.version + 1 });
    expect(await lastEntries(task, 1)).toEqual([
      ["field_changed", "sprintId", old.id, null, s.manager.accountId],
    ]);
    expect(events.map(([type, id]) => [type, id])).toEqual([
      ["task.updated", task.id],
      ["project.changed", s.projectId],
    ]);
    expect(await s.backlog()).toEqual(["Above", "Task"]);
    expect(await sprintRow(old)).toEqual(frozen);
    expect(await s.sprintNames()).toEqual(["Old"]);
  });

  it("unschedules a whole family", async () => {
    const s = await setup();
    const { old, parent, sub } = await record(s);
    await s.move(parent, null);
    await s.move(sub, null);
    expect([await placeOf(parent), await placeOf(sub)]).toEqual([
      { columnId: null, sprintId: old.id },
      { columnId: null, sprintId: old.id },
    ]);

    await s.sprints(true);

    expect([await placeOf(parent), await placeOf(sub)]).toEqual([
      { columnId: null, sprintId: null },
      { columnId: null, sprintId: null },
    ]);
    expect(await s.backlog()).toEqual(["Parent", "Sub"]);
  });
});

/** Sprints on, "Now" active and "Next" planned; a parent and its sub-task in one or in none. */
async function restoring(where: "active" | "planned" | "none") {
  const s = await setup();
  await s.sprints(true);
  const now = await s.sprint("Now");
  const next = await s.sprint("Next");
  await s.start(now);
  const parent =
    where === "none"
      ? await s.create("Parent")
      : await s.createIn(where === "active" ? now : next, "Parent");
  const sub = await s.createSub(parent, "Sub");
  return {
    ...s,
    now,
    next,
    parent,
    sub,
    /** Restores the sub-task, after which both rules hold. */
    restoreSub: async () => {
      const restored = await s.restore(sub);
      await expectSprintRules(s.projectId, "restored");
      return restored;
    },
  };
}

describe("restoring a sub-task of a parent in the active sprint (WS-145 test 6)", () => {
  it("brings it back where it was, when the parent did not move", async () => {
    const s = await restoring("active");
    await s.move(s.sub, s.doing.id);
    await s.remove(s.sub);
    const before = await rowOf(s.sub);

    const events = await eventsOf(() => s.restoreSub());

    expect(await rowOf(s.sub)).toEqual({ ...before, version: before.version + 1 });
    expect(await lastEntries(s.sub, 1)).toEqual([
      ["restored", null, null, null, s.manager.accountId],
    ]);
    expect(events).toEqual([
      ["task.restored", s.sub.id, before.version + 1],
      ["task.updated", s.parent.id, (await rowOf(s.parent)).version],
    ]);
  });

  it("goes to the bottom of the first column, when it had none", async () => {
    const s = await restoring("none");
    await s.remove(s.sub);
    await s.move(s.parent, s.doing.id);
    await s.create("There", s.todo.id);
    const before = await rowOf(s.sub);

    const events = await eventsOf(() => s.restoreSub());

    expect(await placeOf(s.sub)).toEqual({ columnId: s.todo.id, sprintId: s.now.id });
    expect(await columnTitles(s.todo.id)).toEqual(["There", "Sub"]);
    expect(await lastEntries(s.sub, 3)).toEqual([
      ["restored", null, null, null, s.manager.accountId],
      ["moved", null, { columnId: null }, { columnId: s.todo.id }, s.manager.accountId],
      ["field_changed", "sprintId", null, s.now.id, s.manager.accountId],
    ]);
    expect(events).toEqual([
      ["task.restored", s.sub.id, before.version + 1],
      ["task.updated", s.parent.id, (await rowOf(s.parent)).version],
    ]);
  });

  it("follows a parent whose planned sprint started meanwhile", async () => {
    const s = await restoring("planned");
    await s.remove(s.sub);
    await s.complete(s.now);
    await s.start(s.next);
    await s.create("There", s.todo.id);

    const restored = await s.restoreSub();

    expect(restored.parent?.id).toBe(s.parent.id);
    expect(await placeOf(s.sub)).toEqual({ columnId: s.todo.id, sprintId: s.next.id });
    expect(await columnTitles(s.todo.id)).toEqual(["Parent", "There", "Sub"]);
  });

  it("keeps its column, when it has one from another sprint", async () => {
    const s = await restoring("active");
    await s.move(s.sub, s.done.id);
    await s.move(s.parent, s.done.id);
    await s.complete(s.now);
    await s.remove(s.sub);
    await s.start(s.next);
    await s.move(s.parent, s.todo.id);
    const before = await rowOf(s.sub);
    expect(before).toMatchObject({ column_id: s.done.id, sprint_id: s.now.id });

    await s.restoreSub();

    expect(await rowOf(s.sub)).toEqual({
      ...before,
      sprint_id: s.next.id,
      version: before.version + 1,
    });
    expect(await lastEntries(s.sub, 2)).toEqual([
      ["restored", null, null, null, s.manager.accountId],
      ["field_changed", "sprintId", s.now.id, s.next.id, s.manager.accountId],
    ]);
  });
});

describe("restoring a sub-task of a parent in a planned sprint or none (WS-145 test 6)", () => {
  it("brings it back where it was, when the parent did not move", async () => {
    const s = await restoring("planned");
    await s.remove(s.sub);
    const before = await rowOf(s.sub);

    await s.restoreSub();

    expect(await rowOf(s.sub)).toEqual({ ...before, version: before.version + 1 });
  });

  it("takes the parent's planned sprint, keeping its backlog rank", async () => {
    const s = await restoring("none");
    await s.create("After");
    await s.remove(s.sub);
    await s.edit(s.parent, { sprintId: s.next.id });
    const before = await rowOf(s.sub);

    const events = await eventsOf(() => s.restoreSub());

    expect(await rowOf(s.sub)).toEqual({
      ...before,
      sprint_id: s.next.id,
      version: before.version + 1,
    });
    expect(await s.backlog()).toEqual(["Parent", "Sub", "After"]);
    expect(await lastEntries(s.sub, 2)).toEqual([
      ["restored", null, null, null, s.manager.accountId],
      ["field_changed", "sprintId", null, s.next.id, s.manager.accountId],
    ]);
    expect(events).toEqual([
      ["task.restored", s.sub.id, before.version + 1],
      ["task.updated", s.parent.id, (await rowOf(s.parent)).version],
    ]);
  });

  it("is unscheduled as its parent was, keeping its backlog rank", async () => {
    const s = await restoring("planned");
    await s.create("After");
    await s.remove(s.sub);
    await s.edit(s.parent, { sprintId: null });

    await s.restoreSub();

    expect(await placeOf(s.sub)).toEqual({ columnId: null, sprintId: null });
    expect(await s.backlog()).toEqual(["Parent", "Sub", "After"]);
  });

  it("leaves its column for the backlog's end, in the parent's planned sprint", async () => {
    const s = await restoring("active");
    await s.move(s.sub, s.doing.id);
    await s.remove(s.sub);
    await s.edit(s.parent, { sprintId: s.next.id });
    await s.create("Last");

    await s.restoreSub();

    expect(await placeOf(s.sub)).toEqual({ columnId: null, sprintId: s.next.id });
    expect(await s.backlog()).toEqual(["Parent", "Last", "Sub"]);
    expect(await lastEntries(s.sub, 3)).toEqual([
      ["restored", null, null, null, s.manager.accountId],
      ["moved", null, { columnId: s.doing.id }, { columnId: null }, s.manager.accountId],
      ["field_changed", "sprintId", s.now.id, s.next.id, s.manager.accountId],
    ]);
  });

  it("leaves its column for the backlog's end, unscheduled as its parent", async () => {
    const s = await restoring("active");
    await s.remove(s.sub);
    await s.move(s.parent, null);
    await s.create("Last");

    await s.restoreSub();

    expect(await placeOf(s.sub)).toEqual({ columnId: null, sprintId: null });
    expect(await s.backlog()).toEqual(["Parent", "Last", "Sub"]);
  });
});

describe("restoring a sub-task of a parent in a completed sprint (WS-145 test 6)", () => {
  it("stays in the record, with its column and the same sprint", async () => {
    const s = await restoring("active");
    await s.move(s.sub, s.doing.id);
    await s.move(s.parent, s.done.id);
    await s.remove(s.sub);
    await s.complete(s.now);
    const before = await rowOf(s.sub);
    const frozen = await sprintRow(s.now);

    const restored = await s.restoreSub();

    expect(restored.parent?.id).toBe(s.parent.id);
    expect(await rowOf(s.sub)).toEqual({ ...before, version: before.version + 1 });
    expect(await sprintRow(s.now)).toEqual(frozen);
  });

  it("comes back as a normal task, unscheduled, when it has no column", async () => {
    const s = await restoring("none");
    await s.create("After");
    await s.remove(s.sub);
    await s.move(s.parent, s.done.id);
    await s.complete(s.now);
    const before = await rowOf(s.sub);

    const events = await eventsOf(() => s.restoreSub());

    expect(await rowOf(s.sub)).toEqual({
      ...before,
      parent_task_id: null,
      version: before.version + 1,
    });
    expect(await s.backlog()).toEqual(["Sub", "After"]);
    expect(await lastEntries(s.sub, 2)).toEqual([
      ["restored", null, null, null, s.manager.accountId],
      ["field_changed", "parentId", s.parent.id, null, s.manager.accountId],
    ]);
    expect(events).toEqual([["task.restored", s.sub.id, before.version + 1]]);
  });

  it("comes back as a normal task, keeping its own planned sprint", async () => {
    const s = await restoring("planned");
    await s.remove(s.sub);
    await s.move(s.parent, s.done.id);
    await s.complete(s.now);

    const restored = await s.restoreSub();

    expect(restored.parent).toBeNull();
    expect(await placeOf(s.sub)).toEqual({ columnId: null, sprintId: s.next.id });
  });

  it("comes back as a normal task, unscheduled, with the same sprint and no column", async () => {
    const s = await setup();
    const { old, parent, sub } = await record(s);
    // With sprints off, the sub-task leaves its column and keeps the completed sprint.
    await s.move(sub, null);
    await s.remove(sub);
    await s.sprints(true);
    expect(await placeOf(sub)).toEqual({ columnId: null, sprintId: old.id });

    const restored = await s.restore(sub);

    await expectSprintRules(s.projectId, "restored");
    expect(restored.parent).toBeNull();
    expect(await placeOf(sub)).toEqual({ columnId: null, sprintId: null });
    expect(await placeOf(parent)).toEqual({ columnId: s.done.id, sprintId: old.id });
    expect(await lastEntries(sub, 3)).toEqual([
      ["restored", null, null, null, s.manager.accountId],
      ["field_changed", "parentId", parent.id, null, s.manager.accountId],
      ["field_changed", "sprintId", old.id, null, s.manager.accountId],
    ]);
  });

  it("comes back as a normal task, in another completed sprint's record where it was", async () => {
    const s = await restoring("active");
    await s.move(s.sub, s.done.id);
    await s.move(s.parent, s.done.id);
    await s.complete(s.now);
    await s.remove(s.sub);
    // The parent is reopened in the next sprint, and that one is completed too.
    await s.start(s.next);
    await s.move(s.parent, s.done.id);
    await s.complete(s.next);
    expect(await placeOf(s.parent)).toEqual({ columnId: s.done.id, sprintId: s.next.id });

    const restored = await s.restoreSub();

    expect(restored.parent).toBeNull();
    expect(await placeOf(s.sub)).toEqual({ columnId: s.done.id, sprintId: s.now.id });
  });

  it("comes back as a normal task at the backlog's end, from a column with no sprint", async () => {
    const s = await setup();
    const { parent, sub } = await record(s);
    await s.move(sub, null, { sprintId: null });
    await s.move(sub, s.doing.id);
    await s.remove(sub);
    await s.sprints(true);
    await s.create("Last");

    const restored = await s.restore(sub);

    await expectSprintRules(s.projectId, "restored");
    expect(restored.parent).toBeNull();
    expect(await placeOf(sub)).toEqual({ columnId: null, sprintId: null });
    expect(await s.backlog()).toEqual(["Last", "Sub"]);
    expect(await lastEntries(sub, 3)).toEqual([
      ["restored", null, null, null, s.manager.accountId],
      ["field_changed", "parentId", parent.id, null, s.manager.accountId],
      ["moved", null, { columnId: s.doing.id }, { columnId: null }, s.manager.accountId],
    ]);
  });
});

describe("restoring around the setting, and as today (WS-145 test 7)", () => {
  it("brings sub-tasks deleted before sprints were on into Sprint 1 with their parent", async () => {
    const s = await setup();
    const parent = await s.create("Parent", s.doing.id);
    const onBoard = await s.createSub(parent, "On the board", s.done.id);
    const inBacklog = await s.createSub(parent, "In the backlog", null);
    await s.remove(onBoard);
    await s.remove(inBacklog);
    await s.sprints(true);

    for (const sub of [onBoard, inBacklog]) {
      await s.restore(sub);
      await expectSprintRules(s.projectId, sub.title);
    }

    const sprint = await s.active();
    expect(await placeOf(onBoard)).toEqual({ columnId: s.done.id, sprintId: sprint.id });
    expect(await placeOf(inBacklog)).toEqual({ columnId: s.todo.id, sprintId: sprint.id });
  });

  it("brings a sub-task deleted on the board before sprints were on to its parent's backlog", async () => {
    const s = await setup();
    const parent = await s.create("Parent");
    const sub = await s.createSub(parent, "Sub", s.done.id);
    await s.remove(sub);
    await s.sprints(true);

    const restored = await s.restore(sub);

    await expectSprintRules(s.projectId, "restored");
    expect(restored.parent?.id).toBe(parent.id);
    expect(await placeOf(sub)).toEqual({ columnId: null, sprintId: null });
  });

  it("restores a head as today", async () => {
    const s = await setup();
    await s.sprints(true);
    const now = await s.sprint("Now");
    await s.start(now);
    const kept = await s.create("Kept", s.doing.id);
    await s.remove(kept);
    const before = await rowOf(kept);

    await s.restore(kept);

    await expectSprintRules(s.projectId, "restored");
    expect(await rowOf(kept)).toEqual({ ...before, version: before.version + 1 });
  });

  it("restores a sub-task of a deleted parent as today: where it was, as a normal task", async () => {
    const s = await restoring("active");
    await s.move(s.sub, s.doing.id);
    await s.remove(s.sub);
    await s.edit(s.parent, { sprintId: s.next.id });
    await s.remove(s.parent);
    const before = await rowOf(s.sub);

    const events = await eventsOf(() => s.restoreSub());

    expect(await rowOf(s.sub)).toEqual({
      ...before,
      parent_task_id: null,
      version: before.version + 1,
    });
    expect(events).toEqual([["task.restored", s.sub.id, before.version + 1]]);
  });

  it("restores where it was, parent kept, in a project without sprints", async () => {
    const s = await setup();
    const parent = await s.create("Parent", s.doing.id);
    const sub = await s.createSub(parent, "Sub", null);
    await s.remove(sub);
    await s.move(parent, s.done.id);
    const before = await rowOf(sub);

    await s.restore(sub);

    expect(await rowOf(sub)).toEqual({ ...before, version: before.version + 1 });
  });

  it("restores where it was, parent kept, with sprints off and the parent in a record", async () => {
    const s = await setup();
    const { sub } = await record(s);
    await s.move(sub, null, { sprintId: null });
    await s.remove(sub);
    const before = await rowOf(sub);

    await s.restore(sub);

    expect(await rowOf(sub)).toEqual({ ...before, version: before.version + 1 });
  });

  it("locks no column in a project without sprints", async () => {
    const s = await setup();
    const parent = await s.create("Parent");
    const sub = await s.createSub(parent, "Sub", null);
    await s.remove(sub);

    const restored = await getDb().transaction(async (tx) => {
      await tx.execute(sql`select 1 from columns where id = ${s.todo.id} for update`);
      return s.restore(sub);
    });

    expect(restored.parent?.id).toBe(parent.id);
  }, 10_000);
});

describe("a sub-task whose parent became a sub-task (WS-145 deviation 1)", () => {
  /** The sub-task, deleted, and its parent made a sub-task of "Top" meanwhile. */
  async function nesting(s: Setup) {
    const top = await s.create("Top");
    const parent = await s.create("Parent");
    const sub = await s.createSub(parent, "Sub", null);
    await s.remove(sub);
    await s.edit(parent, { parentId: top.id });
    return { top, parent, sub };
  }

  it("comes back as a normal task, in a project with sprints", async () => {
    const s = await setup();
    await s.sprints(true);
    const { top, parent, sub } = await nesting(s);
    const before = await rowOf(sub);

    const events = await eventsOf(() => s.restore(sub));

    expect(await rowOf(sub)).toEqual({
      ...before,
      parent_task_id: null,
      version: before.version + 1,
    });
    expect(await lastEntries(sub, 2)).toEqual([
      ["restored", null, null, null, s.manager.accountId],
      ["field_changed", "parentId", parent.id, null, s.manager.accountId],
    ]);
    expect(events).toEqual([["task.restored", sub.id, before.version + 1]]);
    expect((await getTask(s.mia, parent.id)).parent?.id).toBe(top.id);
  });

  it("comes back as a normal task without sprints, and turning them on leaves it (WS-147)", async () => {
    const s = await setup();
    const { top, parent, sub } = await nesting(s);
    const before = await rowOf(sub);

    await s.restore(sub);

    expect(await rowOf(sub)).toEqual({
      ...before,
      parent_task_id: null,
      version: before.version + 1,
    });
    expect(await lastEntries(sub, 2)).toEqual([
      ["restored", null, null, null, s.manager.accountId],
      ["field_changed", "parentId", parent.id, null, s.manager.accountId],
    ]);
    await s.move(top, s.doing.id);
    await s.sprints(true);
    const sprint = await s.active();
    expect(await placeOf(parent)).toEqual({ columnId: s.todo.id, sprintId: sprint.id });
    expect(await placeOf(sub)).toEqual({ columnId: null, sprintId: null });
    expect((await rowOf(sub)).parent_task_id).toBeNull();
  });

  it("keeps both rules when the top task then moves", async () => {
    const s = await setup();
    await s.sprints(true);
    await s.start(await s.sprint("Now"));
    const { top, sub } = await nesting(s);
    await walk(s, [
      ["restore", () => s.restore(sub)],
      ["top task to the board", () => s.move(top, s.doing.id)],
      ["top task to the backlog", () => s.move(top, null)],
    ]);
  });

  it("keeps its place on the board, though its parent followed the top task off it", async () => {
    const s = await restoring("active");
    await s.move(s.sub, s.doing.id);
    await s.remove(s.sub);
    const top = await s.createIn(s.next, "Top");
    await s.edit(s.parent, { parentId: top.id });
    const before = await rowOf(s.sub);

    const restored = await s.restoreSub();

    expect(restored.parent).toBeNull();
    expect(await rowOf(s.sub)).toEqual({
      ...before,
      parent_task_id: null,
      version: before.version + 1,
    });
  });

  it("goes with its head's family when sprints are turned on, if already nested", async () => {
    const s = await setup();
    const top = await s.create("Top", s.doing.id);
    const parent = await s.createSub(top, "Parent", null);
    const sub = await s.create("Sub");
    // As a restore in a project without sprints could leave it, before WI-147.
    await getDb().execute(sql`
      update tasks set parent_task_id = ${parent.id} where id = ${sub.id}`);

    const events = await eventsOf(() => s.sprints(true));

    const sprint = await s.active();
    expect(await placeOf(top)).toEqual({ columnId: s.doing.id, sprintId: sprint.id });
    expect(await columnTitles(s.todo.id)).toEqual(["Parent", "Sub"]);
    expect(await rowOf(sub)).toMatchObject({ parent_task_id: parent.id, sprint_id: sprint.id });
    expect(events.map(([type, id]) => [type, id])).toEqual([
      ["task.updated", top.id],
      ["task.moved", parent.id],
      ["task.moved", sub.id],
      ["task.updated", top.id],
      ["task.updated", parent.id],
      ["sprint.changed", sprint.id],
      ["project.changed", s.projectId],
    ]);
    expect(await lastStarted()).toMatchObject({ tasks: 3 });
  });
});

type Step = [name: string, run: () => Promise<unknown>];

/** Runs the steps in turn; both rules must hold after each that leaves sprints on. */
async function walk(s: Setup, steps: Step[]) {
  for (const [name, run] of steps) {
    try {
      await run();
    } catch (error) {
      throw new Error(`step "${name}" failed`, { cause: error });
    }
    const { sprintsEnabled } = await getProject(s.manager, "OPA");
    if (sprintsEnabled) await expectSprintRules(s.projectId, name);
  }
}

/** A walk is many service calls, each a transaction: more than the default 5 seconds. */
const WALK_TIMEOUT = 30_000;

describe("both rules after every write path (WS-145 test 8)", () => {
  it(
    "creating, attaching and detaching",
    async () => {
      const s = await setup();
      await s.sprints(true);
      const now = await s.sprint("Now");
      const next = await s.sprint("Next");
      await s.start(now);
      const heads = [
        await s.create("Active", s.doing.id),
        await s.createIn(next, "Planned"),
        await s.create("None"),
      ];
      for (const from of heads) {
        const sub = await s.createSub(from, `Sub of ${from.title}`);
        await walk(s, [
          [`created under ${from.title}`, () => Promise.resolve()],
          ...heads.flatMap((to): Step[] => [
            ["detach", () => s.edit(sub, { parentId: null })],
            [`attach to ${to.title}`, () => s.edit(sub, { parentId: to.id })],
            [`attach to ${from.title} directly`, () => s.edit(sub, { parentId: from.id })],
          ]),
        ]);
        expect((await getTask(s.mia, sub.id)).parent?.id).toBe(from.id);
      }
    },
    WALK_TIMEOUT,
  );

  it(
    "editing and moving the parent and its sub-tasks",
    async () => {
      const s = await setup();
      await s.sprints(true);
      const now = await s.sprint("Now");
      const next = await s.sprint("Next");
      await s.start(now);
      const parent = await s.create("Parent");
      const a = await s.createSub(parent, "A");
      const b = await s.createSub(parent, "B");
      await walk(s, [
        ["parent to the active sprint", () => s.edit(parent, { sprintId: now.id })],
        ["sub-task between columns", () => s.move(a, s.done.id)],
        [
          "sub-task to the backlog, refused",
          async () => {
            expect(await errorCode(s.move(a, null))).toBe("subtask_follows_parent");
          },
        ],
        ["parent to the planned sprint", () => s.edit(parent, { sprintId: next.id })],
        [
          "sub-task to the board, refused",
          async () => {
            expect(await errorCode(s.move(b, s.todo.id))).toBe("subtask_follows_parent");
          },
        ],
        ["sub-task within the backlog", () => s.move(b, null)],
        ["parent to the board", () => s.move(parent, s.doing.id)],
        ["parent to the backlog", () => s.move(parent, null)],
        [
          "parent to the planned sprint by a move",
          () => s.move(parent, null, { sprintId: next.id }),
        ],
        ["parent unscheduled", () => s.edit(parent, { sprintId: null })],
      ]);
    },
    WALK_TIMEOUT,
  );

  it(
    "deleting and restoring, across the parent's changes",
    async () => {
      const s = await setup();
      await s.sprints(true);
      const now = await s.sprint("Now");
      const next = await s.sprint("Next");
      await s.start(now);
      const parent = await s.create("Parent");
      const sub = await s.createSub(parent, "Sub");
      const across = (name: string, run: () => Promise<unknown>): Step[] => [
        [`delete before: ${name}`, () => s.remove(sub)],
        [name, run],
        [`restore after: ${name}`, () => s.restore(sub)],
      ];
      await walk(s, [
        ...across("parent to a column", () => s.move(parent, s.doing.id)),
        ...across("parent to the planned sprint", () => s.edit(parent, { sprintId: next.id })),
        ...across("parent unscheduled", () => s.edit(parent, { sprintId: null })),
        ...across("parent to the active sprint", () => s.edit(parent, { sprintId: now.id })),
        ...across("parent to the backlog", () => s.move(parent, null)),
        ...across("parent planned again", () => s.edit(parent, { sprintId: next.id })),
        ...across("its sprint deleted", () => deleteSprint(s.manager, next.id)),
      ]);
      expect((await getTask(s.mia, sub.id)).parent?.id).toBe(parent.id);
    },
    WALK_TIMEOUT,
  );

  it(
    "starting, completing and deleting sprints",
    async () => {
      const s = await setup();
      await s.sprints(true);
      const one = await s.sprint("One");
      const two = await s.sprint("Two");
      const parent = await s.createIn(one, "Parent");
      const sub = await s.createSub(parent, "Sub");
      const gone = await s.createSub(parent, "Gone");
      await walk(s, [
        ["delete a sub-task", () => s.remove(gone)],
        ["start One", () => s.start(one)],
        ["restore after the start", () => s.restore(gone)],
        ["delete it again", () => s.remove(gone)],
        ["complete One into Two", () => s.complete(one, two.id)],
        ["restore after the completion", () => s.restore(gone)],
        ["start Two", () => s.start(two)],
        ["finish the parent", () => s.move(parent, s.done.id)],
        ["delete it once more", () => s.remove(gone)],
        ["complete Two, the family is its record", () => s.complete(two)],
        ["restore into the record", () => s.restore(gone)],
        ["start Three", async () => s.start(await s.sprint("Three"))],
        ["reopen the parent", () => s.move(parent, s.todo.id)],
        ["move a sub-task", () => s.move(sub, s.doing.id)],
        ["complete Three into the backlog", async () => s.complete(await s.active())],
        [
          "plan the family in Four, then delete Four",
          async () => {
            const four = await s.sprint("Four");
            await s.edit(parent, { sprintId: four.id });
            await expectSprintRules(s.projectId, "planned in Four");
            await deleteSprint(s.manager, four.id);
          },
        ],
      ]);
      expect((await getTask(s.mia, parent.id)).subtaskList).toHaveLength(2);
    },
    WALK_TIMEOUT,
  );

  it(
    "deleting the column of a deleted sub-task",
    async () => {
      const s = await setup();
      await s.sprints(true);
      await s.start(await s.sprint("Now"));
      const parent = await s.create("Parent", s.done.id);
      const sub = await s.createSub(parent, "Sub");
      await walk(s, [
        ["move the sub-task", () => s.move(sub, s.doing.id)],
        ["delete the sub-task", () => s.remove(sub)],
        ["delete its column", () => deleteColumn(s.manager, s.doing.id)],
        ["restore the sub-task", () => s.restore(sub)],
      ]);
    },
    WALK_TIMEOUT,
  );

  it(
    "turning sprints off and on between the steps",
    async () => {
      const s = await setup();
      const parent = await s.create("Parent", s.todo.id);
      const sub = await s.createSub(parent, "Sub", null);
      const on: Step[] = [["sprints on", () => s.sprints(true)]];
      /** Turns sprints off, completing the active sprint first, if there is one. */
      const off: Step[] = [
        [
          "sprints off",
          async () => {
            const sprints = (await listSprints(s.manager, "OPA", { limit: 50 })).items;
            const active = sprints.find((sprint) => sprint.state === "active");
            if (active) await s.complete(active);
            await expectSprintRules(s.projectId, "before turning sprints off");
            await s.sprints(false);
          },
        ],
      ];
      await walk(s, [
        ...on,
        ...off,
        ["sub-task to the board", () => s.move(sub, s.doing.id)],
        ...on,
        ["parent done", () => s.move(parent, s.done.id)],
        ...off,
        ["recorded parent to the backlog", () => s.move(parent, null)],
        ...on,
        ...off,
        ["sub-task detached", () => s.edit(sub, { parentId: null })],
        ["sub-task to the board alone", () => s.move(sub, s.todo.id)],
        ["sub-task attached again", () => s.edit(sub, { parentId: parent.id })],
        ...on,
        ["sub-task deleted", () => s.remove(sub)],
        ...off,
        ["sub-task restored while off", () => s.restore(sub)],
        ...on,
        ["sub-task deleted again", () => s.remove(sub)],
        ...off,
        ["parent to the board", () => s.move(parent, s.doing.id)],
        ...on,
        ["sub-task restored while on", () => s.restore(sub)],
        ...off,
        ["parent planned, through an activation", () => s.move(parent, null)],
        ...on,
        ["family planned", async () => s.edit(parent, { sprintId: (await s.sprint("Next")).id })],
        ...off,
        [
          "sub-task alone to the board and back",
          async () => {
            await s.move(sub, s.doing.id);
            await s.move(sub, null);
          },
        ],
        ...on,
      ]);
    },
    WALK_TIMEOUT,
  );
});

describe("beside a move of the parent (WS-145 test 9)", () => {
  async function waiting(count: number) {
    const deadline = Date.now() + 5_000;
    for (;;) {
      const [row] = await getDb().execute<{ n: number }>(sql`
        select count(*)::int as n from pg_stat_activity
        where datname = current_database() and wait_event_type = 'Lock'`);
      if ((row?.n ?? 0) >= count) return;
      if (Date.now() > deadline) throw new Error(`fewer than ${String(count)} writes wait`);
      await new Promise((resolve) => setTimeout(resolve, 10));
    }
  }

  function outcome(promise: Promise<unknown>): Promise<string> {
    return promise.then(
      () => "ok",
      (error: unknown) => {
        // A refusal of the API is an outcome; anything else, such as a deadlock, fails.
        if (error instanceof ApiError) return error.code;
        return String(error instanceof Error ? (error.cause ?? error) : error);
      },
    );
  }

  /** Holds the project's row, queues both writes behind it in order, then lets them run. */
  async function queued(
    projectId: string,
    first: () => Promise<unknown>,
    second: () => Promise<unknown>,
  ) {
    const outcomes: Promise<string>[] = [];
    await getDb().transaction(async (tx) => {
      await tx.execute(sql`select 1 from projects where id = ${projectId} for update`);
      outcomes.push(outcome(first()));
      await waiting(1);
      outcomes.push(outcome(second()));
      await waiting(2);
    });
    return Promise.all(outcomes);
  }

  for (const moveFirst of [true, false]) {
    for (const onBoard of [true, false]) {
      const label = `the parent ${onBoard ? "leaving" : "joining"} the board ${
        moveFirst ? "before" : "after"
      } it`;

      it(`an activation, ${label}`, async () => {
        const s = await setup();
        const parent = await s.create("Parent", onBoard ? s.doing.id : null);
        const tasks = [
          parent,
          await s.createSub(parent, "Backlog sub", null),
          await s.createSub(parent, "Board sub", s.done.id),
        ];
        const move = () =>
          moveTask(s.mia, parent.id, { columnId: onBoard ? null : s.doing.id, version: 1 });
        const activate = () =>
          updateProject(s.manager, "OPA", { sprintsEnabled: true, version: 1 });

        const outcomes = moveFirst
          ? await queued(s.projectId, move, activate)
          : await queued(s.projectId, activate, move);

        expect(outcomes).toEqual(["ok", moveFirst ? "ok" : "version_conflict"]);
        await expectSprintRules(s.projectId);
        const sprint = await s.active();
        for (const task of tasks) expect((await placeOf(task)).sprintId).toBe(sprint.id);
      });

      it(`a restore, ${label}`, async () => {
        const s = await restoring(onBoard ? "active" : "none");
        await s.remove(s.sub);
        const { version } = await rowOf(s.parent);
        const move = () =>
          moveTask(s.mia, s.parent.id, { columnId: onBoard ? null : s.doing.id, version });
        const restore = () => s.restore(s.sub);

        const outcomes = moveFirst
          ? await queued(s.projectId, move, restore)
          : await queued(s.projectId, restore, move);

        expect(outcomes).toEqual(["ok", "ok"]);
        await expectSprintRules(s.projectId);
        expect(await placeOf(s.sub)).toEqual(
          onBoard
            ? { columnId: null, sprintId: null }
            : { columnId: s.todo.id, sprintId: s.now.id },
        );
      });
    }
  }
});
