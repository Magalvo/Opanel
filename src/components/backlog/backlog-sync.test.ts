// The backlog's live sync at its commands and its API port (WS-163): the policy cases of the
// hook's tests, moved one for one under their names, and what the backlog gains from the
// shared core. Every answer is released by the test, in the order it chooses.
import { describe, expect, it, vi } from "vitest";

import {
  bugLabel,
  doing,
  done,
  full,
  opa,
  PROJECT_ID,
  ref,
  task,
  todo,
  uiLabel,
} from "@/components/board/test-data";
import { ApiFailure } from "@/lib/api-client";
import type { Column } from "@/lib/schemas/columns";
import { type ProjectEvent, projectEventSchema } from "@/lib/schemas/events";
import type { ProblemCode } from "@/lib/schemas/problem";
import type { TaskSummary } from "@/lib/schemas/tasks";

import { createBacklogSync } from "./backlog-sync";
import { type FakeBacklogPort, fakeBacklogPort, settle } from "./fake-backlog-port";

function inBacklog(number: number, extra: Partial<TaskSummary> = {}): TaskSummary {
  return task(number, "", { columnId: null, ...extra });
}

const t1 = inBacklog(1);
const t2 = inBacklog(2, { version: 4 });
const t3 = inBacklog(3);

function keys(tasks: readonly { key: string }[]) {
  return tasks.map((item) => item.key);
}

function event(type: ProjectEvent["type"], entityId: string, version: number | null) {
  const entity = type.split(".")[0];
  return projectEventSchema.parse({
    id: crypto.randomUUID(),
    type,
    projectId: PROJECT_ID,
    entity,
    entityId: type === "project.changed" ? PROJECT_ID : entityId,
    version,
    actorAccountId: "55555555-5555-4555-8555-555555555555",
    at: "2026-11-23T10:00:00.000Z",
    ...(type === "comment.created" ? { taskId: t1.id } : {}),
  });
}

function failure(status: number, code: ProblemCode) {
  return new ApiFailure({ status, code });
}

/** A module over a fake port, attached as the hook attaches it. */
function setup() {
  const fake = fakeBacklogPort();
  const announce = vi.fn<(message: string) => void>();
  const onArchived = vi.fn<() => void>();
  const sync = createBacklogSync({ port: fake.port, announce, onArchived });
  sync.attach();
  const rows = () => sync.getSnapshot().tasks;
  return { fake, sync, announce, onArchived, rows };
}

/** Answers the pending load: the columns, then the backlog. */
async function answerLoad(
  fake: FakeBacklogPort,
  tasks: TaskSummary[] = [t1, t2, t3],
  columns: Column[] = [todo, doing, done],
) {
  await fake.answer("columns", columns);
  await fake.answer("backlog", tasks);
}

/** A module whose stream opened and whose first load landed. */
async function ready(tasks?: TaskSummary[]) {
  const mounted = setup();
  mounted.sync.opened();
  await answerLoad(mounted.fake, tasks);
  return mounted;
}

/** The task reads made, in order. */
function taskReads(fake: FakeBacklogPort): string[] {
  return fake.calls().filter((call) => call.startsWith("task "));
}

describe("backlogSync: loading", () => {
  it("loads the columns and the backlog in backlog order", async () => {
    const { sync, rows } = await ready();

    expect(sync.getSnapshot().columns.map((item) => item.name)).toEqual([
      "To do",
      "In progress",
      "Done",
    ]);
    expect(keys(rows())).toEqual(["OPA-1", "OPA-2", "OPA-3"]);
  });

  it("reports an error, and loads again on reload", async () => {
    const { fake, sync, rows } = setup();
    sync.opened();
    await fake.answer("columns", [todo, doing, done]);
    await fake.fail("backlog", failure(500, "internal_error"));
    expect(sync.getSnapshot().phase).toBe("error");

    const reloaded = sync.reload();
    await answerLoad(fake, [t1]);
    await reloaded;

    expect(sync.getSnapshot().phase).toBe("ready");
    expect(keys(rows())).toEqual(["OPA-1"]);
  });
});

describe("backlogSync: adding", () => {
  it("appends a task created in the backlog at its end", async () => {
    const { sync, rows } = await ready();

    sync.added(full(inBacklog(4)));

    expect(keys(rows())).toEqual(["OPA-1", "OPA-2", "OPA-3", "OPA-4"]);
    expect(rows()[3]).not.toHaveProperty("description");
  });

  it("shows a task once when its event put it in the backlog before the answer", async () => {
    const created = inBacklog(4);
    const { fake, sync, rows } = await ready();

    sync.event(event("task.created", created.id, 1));
    await fake.answer(["task", created.id], full(created));
    await answerLoad(fake, [t1, t2, t3, created]);
    expect(keys(rows())).toEqual(["OPA-1", "OPA-2", "OPA-3", "OPA-4"]);

    sync.added(full(created));

    expect(keys(rows())).toEqual(["OPA-1", "OPA-2", "OPA-3", "OPA-4"]);
  });

  it("does not show a task created on the board", async () => {
    const { sync, rows } = await ready();

    sync.added(full(task(4, todo.id)));

    expect(keys(rows())).toEqual(["OPA-1", "OPA-2", "OPA-3"]);
  });
});

describe("backlogSync: reordering (WS-109 section 3)", () => {
  it("places the row at once, sends the move to the backlog, and takes the returned version", async () => {
    const { fake, sync, rows } = await ready();

    const drop = sync.drop(t3.id, 0);

    expect(keys(rows())).toEqual(["OPA-3", "OPA-1", "OPA-2"]);
    expect(sync.getSnapshot().moving).toBe(true);
    expect(fake.argsOf("move")).toEqual([
      t3.id,
      { columnId: null, beforeTaskId: t1.id, version: 1 },
    ]);

    await fake.answer(["move", t3.id], full({ ...t3, version: 2 }));
    await drop;

    expect(sync.getSnapshot().moving).toBe(false);
    expect(rows()[0]).toMatchObject({ key: "OPA-3", version: 2 });
    expect(rows()[0]).not.toHaveProperty("description");
    expect(fake.count("backlog")).toBe(1);
  });

  it("sends the task above as afterTaskId", async () => {
    const { fake, sync, rows } = await ready();

    const drop = sync.drop(t1.id, 2);
    expect(fake.argsOf("move")).toEqual([
      t1.id,
      { columnId: null, afterTaskId: t3.id, version: 1 },
    ]);
    await fake.answer(["move", t1.id], full({ ...t1, version: 2 }));
    await drop;

    expect(keys(rows())).toEqual(["OPA-2", "OPA-3", "OPA-1"]);
  });

  it("sends nothing when the row is dropped in its own place", async () => {
    const { fake, sync } = await ready();

    await sync.drop(t2.id, 1);

    expect(fake.count("move")).toBe(0);
  });

  it.each([
    [failure(409, "version_conflict"), "Someone else changed OPA-3. The backlog was refreshed."],
    [failure(409, "project_archived"), "The project is archived."],
    [failure(404, "not_found"), "OPA-3 no longer exists. The backlog was refreshed."],
    [failure(500, "internal_error"), "Could not move OPA-3. The backlog was refreshed."],
  ])("reloads the backlog after a failed move and explains it", async (answer, message) => {
    const { fake, sync, announce, rows } = await ready();

    const drop = sync.drop(t3.id, 0);
    await fake.fail(["move", t3.id], answer);
    expect(announce).not.toHaveBeenCalled();
    await answerLoad(fake);
    await drop;

    expect(fake.count("backlog")).toBe(2);
    expect(keys(rows())).toEqual(["OPA-1", "OPA-2", "OPA-3"]);
    expect(announce).toHaveBeenCalledWith(message);
    expect(sync.getSnapshot().moving).toBe(false);
  });

  it("tells the page when the project turned out to be archived", async () => {
    const { fake, sync, onArchived } = await ready();

    const drop = sync.drop(t3.id, 0);
    await fake.fail(["move", t3.id], failure(409, "project_archived"));
    await answerLoad(fake);
    await drop;

    expect(onArchived).toHaveBeenCalledOnce();
  });
});

describe("backlogSync: moving to the board (WS-109 section 4)", () => {
  it("sends the first column with no anchor, then removes the row and says where it went", async () => {
    const { fake, sync, announce, rows } = await ready();

    const moved = sync.moveToBoard(t2.id);

    expect(fake.argsOf("move")).toEqual([t2.id, { columnId: todo.id, version: 4 }]);
    expect(sync.getSnapshot().sending).toBe(t2.id);
    expect(keys(rows())).toEqual(["OPA-1", "OPA-2", "OPA-3"]);

    await fake.answer(["move", t2.id], full({ ...t2, columnId: todo.id, version: 5 }));

    await expect(moved).resolves.toBe(true);
    expect(sync.getSnapshot().sending).toBeNull();
    expect(keys(rows())).toEqual(["OPA-1", "OPA-3"]);
    expect(announce).toHaveBeenCalledWith("OPA-2 was moved to To do.");
  });

  it("reloads the backlog and explains a failure", async () => {
    const { fake, sync, announce, rows } = await ready();

    const moved = sync.moveToBoard(t2.id);
    await fake.fail(["move", t2.id], failure(409, "version_conflict"));
    await answerLoad(fake);

    await expect(moved).resolves.toBe(false);
    expect(fake.count("backlog")).toBe(2);
    expect(keys(rows())).toEqual(["OPA-1", "OPA-2", "OPA-3"]);
    expect(announce).toHaveBeenCalledWith("Someone else changed OPA-2. The backlog was refreshed.");
  });
});

describe("backlogSync: other people's changes (WS-109 section 6)", () => {
  it("ignores the echo of a version it already holds", async () => {
    const { fake, sync } = await ready();

    sync.event(event("task.moved", t2.id, 4));
    sync.event(event("task.updated", t2.id, 3));

    expect(taskReads(fake)).toEqual([]);
  });

  it("replaces an updated row in place while it stays in the backlog", async () => {
    const { fake, sync, rows } = await ready();

    sync.event(event("task.updated", t2.id, 5));
    await fake.answer(["task", t2.id], full({ ...t2, title: "Renamed", version: 5 }));

    expect(rows()[1]).toMatchObject({ title: "Renamed", version: 5 });
    expect(rows()[1]).not.toHaveProperty("description");
    expect(fake.count("backlog")).toBe(1);
  });

  it("reloads the backlog when a task in it was moved, for its new order", async () => {
    const { fake, sync, rows } = await ready();

    sync.event(event("task.moved", t3.id, 2));
    await fake.answer(["task", t3.id], full({ ...t3, version: 2 }));
    await answerLoad(fake, [{ ...t3, version: 2 }, t1, t2]);

    expect(keys(rows())).toEqual(["OPA-3", "OPA-1", "OPA-2"]);
    expect(fake.count("backlog")).toBe(2);
  });

  it("removes a row whose task moved to the board, with no reload", async () => {
    const { fake, sync, rows } = await ready();

    sync.event(event("task.moved", t1.id, 2));
    await fake.answer(["task", t1.id], full({ ...t1, columnId: doing.id, version: 2 }));

    expect(keys(rows())).toEqual(["OPA-2", "OPA-3"]);
    expect(fake.count("backlog")).toBe(1);
  });

  it("reloads the backlog when a task arrives in it from the board", async () => {
    const arrived = inBacklog(5, { version: 3 });
    const { fake, sync, rows } = await ready();

    sync.event(event("task.moved", arrived.id, 3));
    await fake.answer(["task", arrived.id], full(arrived));
    await answerLoad(fake, [t1, t2, t3, arrived]);

    expect(keys(rows())).toEqual(["OPA-1", "OPA-2", "OPA-3", "OPA-5"]);
  });

  it("only reads a task that moved on the board, and leaves the backlog alone", async () => {
    const onBoard = task(6, todo.id, { version: 2 });
    const { fake, sync, rows } = await ready();

    sync.event(event("task.moved", onBoard.id, 2));
    sync.event(event("task.updated", onBoard.id, 2));
    while (fake.pending().includes(`task ${onBoard.id}`)) {
      await fake.answer(["task", onBoard.id], full(onBoard));
    }

    expect(taskReads(fake).length).toBeGreaterThanOrEqual(1);
    expect(fake.count("backlog")).toBe(1);
    expect(keys(rows())).toEqual(["OPA-1", "OPA-2", "OPA-3"]);
  });

  it("reloads the backlog for a task created or restored in it", async () => {
    const created = inBacklog(4);
    const restored = inBacklog(5, { version: 3 });
    const { fake, sync, rows } = await ready();

    sync.event(event("task.created", created.id, 1));
    await fake.answer(["task", created.id], full(created));
    await answerLoad(fake, [created, t1, t2, t3]);
    expect(keys(rows())).toEqual(["OPA-4", "OPA-1", "OPA-2", "OPA-3"]);

    sync.event(event("task.restored", restored.id, 3));
    await fake.answer(["task", restored.id], full(restored));
    await answerLoad(fake, [created, t1, restored, t2, t3]);
    expect(keys(rows())).toEqual(["OPA-4", "OPA-1", "OPA-5", "OPA-2", "OPA-3"]);
  });

  it("removes a deleted row without asking the server", async () => {
    const { fake, sync, rows } = await ready();

    sync.event(event("task.deleted", t1.id, 2));

    expect(keys(rows())).toEqual(["OPA-2", "OPA-3"]);
    expect(taskReads(fake)).toEqual([]);
  });

  it("removes a row whose task turns out deleted or gone", async () => {
    const { fake, sync, rows } = await ready();

    sync.event(event("task.updated", t1.id, 2));
    sync.event(event("task.updated", t2.id, 5));
    await fake.answer(
      ["task", t1.id],
      full({ ...t1, version: 2, deletedAt: "2026-11-23T10:00:00.000Z" }),
    );
    await fake.fail(["task", t2.id], failure(404, "not_found"));

    expect(keys(rows())).toEqual(["OPA-3"]);
  });

  it("reads the columns again when a column changes, and not the backlog", async () => {
    const { fake, sync } = await ready();

    sync.event(event("column.changed", doing.id, 2));
    await fake.answer("columns", [doing, todo, done]);

    expect(sync.getSnapshot().columns[0]?.name).toBe("In progress");
    expect(fake.count("columns")).toBe(2);
    expect(fake.count("backlog")).toBe(1);
  });

  it("leaves project changes to the frame, and ignores comments and epics", async () => {
    const { fake, sync } = await ready();

    sync.event(event("project.changed", PROJECT_ID, opa.version));
    sync.event(event("comment.created", "99999999-9999-4999-8999-999999999999", null));
    sync.event(event("epic.changed", "99999999-9999-4999-8999-999999999999", 2));
    await settle();

    expect(fake.calls()).toEqual(["columns", "backlog"]);
  });

  it("rewrites the rows' labels from one read of the labels (WS-108)", async () => {
    const { fake, sync, rows } = await ready([
      inBacklog(1, { labels: [ref(bugLabel), ref(uiLabel)] }),
      t2,
    ]);

    sync.event(event("label.changed", bugLabel.id, 2));
    await fake.answer("labels", [{ ...bugLabel, name: "Defect", version: 2 }]);

    expect(rows()[0]?.labels).toEqual([{ id: bugLabel.id, name: "Defect", colour: "red" }]);
    expect(fake.count("backlog")).toBe(1);
  });
});

describe("backlogSync: changes made in the task detail", () => {
  it("replaces a changed task in place while it stays in the backlog", async () => {
    const { sync, rows } = await ready();

    sync.taskChanged(full({ ...t2, title: "Renamed", version: 5 }));

    expect(keys(rows())).toEqual(["OPA-1", "OPA-2", "OPA-3"]);
    expect(rows()[1]).toMatchObject({ title: "Renamed", version: 5 });
  });

  it("removes a task moved to the board", async () => {
    const { sync, rows } = await ready();

    sync.taskChanged(full({ ...t1, columnId: todo.id, version: 2 }));

    expect(keys(rows())).toEqual(["OPA-2", "OPA-3"]);
  });

  it("reloads the backlog for a task moved into it", async () => {
    const arrived = inBacklog(7, { version: 2 });
    const { fake, sync, rows } = await ready();

    sync.taskChanged(full(arrived));
    await answerLoad(fake, [t1, t2, t3, arrived]);

    expect(keys(rows())).toEqual(["OPA-1", "OPA-2", "OPA-3", "OPA-7"]);
  });

  it("removes a deleted task, and ignores an older version and tasks on the board", async () => {
    const { fake, sync, rows } = await ready();

    sync.taskChanged(full({ ...t2, title: "Old", version: 3 }));
    sync.taskChanged(full(task(9, todo.id)));
    sync.taskDeleted(t1.id);
    await settle();

    expect(keys(rows())).toEqual(["OPA-2", "OPA-3"]);
    expect(rows()[0]?.title).toBe("Task 2");
    expect(fake.count("backlog")).toBe(1);
  });
});

describe("backlogSync: events during a drag, a move or a load (WS-048, WS-082)", () => {
  it("holds events while a row is dragged, and applies them once it ends", async () => {
    const { sync, rows } = await ready();

    sync.hold(true);
    sync.event(event("task.deleted", t1.id, 2));
    expect(keys(rows())).toEqual(["OPA-1", "OPA-2", "OPA-3"]);

    sync.hold(false);

    expect(keys(rows())).toEqual(["OPA-2", "OPA-3"]);
  });

  it("holds events while a move is being saved", async () => {
    const { fake, sync, rows } = await ready();
    const drop = sync.drop(t3.id, 0);

    sync.event(event("task.deleted", t1.id, 2));
    expect(keys(rows())).toEqual(["OPA-3", "OPA-1", "OPA-2"]);

    await fake.answer(["move", t3.id], full({ ...t3, version: 2 }));
    await drop;

    expect(keys(rows())).toEqual(["OPA-3", "OPA-2"]);
  });

  it("holds events while a task is being moved to the board", async () => {
    const { fake, sync, rows } = await ready();
    const moved = sync.moveToBoard(t2.id);

    sync.event(event("task.deleted", t1.id, 2));
    expect(keys(rows())).toEqual(["OPA-1", "OPA-2", "OPA-3"]);

    await fake.answer(["move", t2.id], full({ ...t2, columnId: todo.id, version: 5 }));
    await moved;

    expect(keys(rows())).toEqual(["OPA-3"]);
  });

  it("reloads once instead of applying more than 200 held events", async () => {
    const { fake, sync } = await ready();
    sync.hold(true);
    for (let i = 0; i < 201; i++) sync.event(event("task.deleted", t1.id, 2));

    sync.hold(false);

    expect(fake.count("backlog")).toBe(2);
  });

  it("drops a load that was in flight when a drag started, and loads once after it", async () => {
    const { fake, sync, rows } = await ready();

    void sync.reload();
    sync.hold(true);
    await answerLoad(fake, [t1]);

    expect(keys(rows())).toEqual(["OPA-1", "OPA-2", "OPA-3"]);
    expect(fake.count("backlog")).toBe(2);

    sync.hold(false);
    await answerLoad(fake, [t2, t3]);

    expect(keys(rows())).toEqual(["OPA-2", "OPA-3"]);
    expect(fake.count("backlog")).toBe(3);
  });

  it("runs one load at a time: a burst during a load costs one more", async () => {
    const { fake, sync, rows } = await ready();

    void sync.reload();
    void sync.reload();
    void sync.reload();
    expect(fake.count("backlog")).toBe(2);

    await answerLoad(fake, [t1, t2, t3]);
    expect(fake.count("backlog")).toBe(3);
    await answerLoad(fake, [t1, t2]);

    expect(keys(rows())).toEqual(["OPA-1", "OPA-2"]);
  });

  it("does not lose an event that arrives during the first load", async () => {
    const { fake, sync, rows } = setup();
    sync.opened();

    sync.event(event("task.deleted", t1.id, 2));
    await answerLoad(fake, [t1, t2, t3]);

    expect(keys(rows())).toEqual(["OPA-2", "OPA-3"]);
  });
});

describe("backlogSync: a parent's progress (WS-135 test 7)", () => {
  it("takes a parent's progress from a task.updated with the version it holds", async () => {
    const { fake, sync, rows } = await ready();

    sync.event(event("task.updated", t1.id, t1.version));
    await fake.answer(["task", t1.id], full({ ...t1, subtasks: { done: 1, total: 3 } }));

    expect(rows()[0]?.subtasks).toEqual({ done: 1, total: 3 });
    expect(keys(rows())).toEqual(["OPA-1", "OPA-2", "OPA-3"]);
    expect(taskReads(fake)).toEqual([`task ${t1.id}`]);
  });
});

describe("backlogSync: what the backlog gains (WT-18 decision 9)", () => {
  it("applies no task read under a drag, and reads the task again once it ends", async () => {
    const { fake, sync, rows } = await ready();
    const five = full({ ...t2, title: "Five", version: 5 });
    sync.event(event("task.updated", t2.id, 5));
    sync.hold(true);

    await fake.answer(["task", t2.id], five);
    expect(rows()[1]).toMatchObject({ version: 4 });

    sync.hold(false);
    await fake.answer(["task", t2.id], five);

    expect(rows()[1]).toMatchObject({ title: "Five", version: 5 });
    expect(fake.count(["task", t2.id])).toBe(2);
  });

  it("applies no task read while a move is saved, and reads the task again once it ends", async () => {
    const { fake, sync, rows } = await ready();
    const five = full({ ...t2, title: "Five", version: 5 });
    const row = () => rows().find((item) => item.id === t2.id);
    sync.event(event("task.updated", t2.id, 5));
    const drop = sync.drop(t3.id, 0);

    await fake.answer(["task", t2.id], five);
    expect(row()).toMatchObject({ version: 4 });

    await fake.answer(["move", t3.id], full({ ...t3, version: 2 }));
    await drop;
    await fake.answer(["task", t2.id], five);

    expect(row()).toMatchObject({ title: "Five", version: 5 });
    expect(keys(rows())).toEqual(["OPA-3", "OPA-1", "OPA-2"]);
  });

  it("does not remove a row for a task read that a newer change overtook", async () => {
    const { fake, sync, rows } = await ready();
    sync.event(event("task.moved", t1.id, 2));
    sync.taskChanged(full({ ...t1, title: "Three", version: 3 }));

    await fake.answer(["task", t1.id], full({ ...t1, columnId: todo.id, version: 2 }));

    expect(keys(rows())).toEqual(["OPA-1", "OPA-2", "OPA-3"]);
    expect(rows()[0]).toMatchObject({ title: "Three", version: 3 });
  });

  it("does not let a load replace a task-page change made during it", async () => {
    const { fake, sync, rows } = await ready();
    void sync.reload();

    sync.taskChanged(full({ ...t2, title: "Five", version: 5 }));
    expect(rows()[1]).toMatchObject({ version: 4 });
    await answerLoad(fake, [t1, t2, t3]);

    expect(rows()[1]).toMatchObject({ title: "Five", version: 5 });
  });

  it("a task-page change during a drag waits until the drag ends", async () => {
    const { sync, rows } = await ready();
    sync.hold(true);

    sync.taskChanged(full({ ...t2, title: "Five", version: 5 }));
    expect(rows()[1]).toMatchObject({ version: 4 });

    sync.hold(false);
    expect(rows()[1]).toMatchObject({ title: "Five", version: 5 });
  });

  it("a task-page delete while a move is saved waits until it ends", async () => {
    const { fake, sync, rows } = await ready();
    const drop = sync.drop(t3.id, 0);

    sync.taskDeleted(t1.id);
    expect(keys(rows())).toEqual(["OPA-3", "OPA-1", "OPA-2"]);

    await fake.answer(["move", t3.id], full({ ...t3, version: 2 }));
    await drop;

    expect(keys(rows())).toEqual(["OPA-3", "OPA-2"]);
  });

  it("changes nothing and asks nothing more once detached during a move", async () => {
    const { fake, sync, announce } = await ready();
    const drop = sync.drop(t3.id, 0);
    const listener = vi.fn();
    sync.subscribe(listener);

    sync.detach();
    await fake.fail(["move", t3.id], failure(500, "internal_error"));
    await drop;

    expect(listener).not.toHaveBeenCalled();
    expect(announce).not.toHaveBeenCalled();
    expect(fake.calls()).toEqual(["columns", "backlog", `move ${t3.id}`]);
  });

  it("publishes a new snapshot for a change and the same one otherwise", async () => {
    const { sync } = await ready();
    const listener = vi.fn();
    sync.subscribe(listener);
    const first = sync.getSnapshot();
    expect(sync.getSnapshot()).toBe(first);

    sync.event(event("task.deleted", t1.id, 2));
    expect(listener).toHaveBeenCalledOnce();
    const second = sync.getSnapshot();
    expect(second).not.toBe(first);

    sync.event(event("task.updated", t2.id, 4));
    await settle();
    expect(sync.getSnapshot()).toBe(second);
    expect(listener).toHaveBeenCalledOnce();
  });
});
