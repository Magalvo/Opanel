// The board's API port adapter at a fake `fetch` (WS-162): the paging and the dropped
// duplicates of its two task lists, moved here from the hook's tests under their names.
import { beforeEach, describe, expect, it } from "vitest";

import { bodyOf, calls, installFetch, on, problem } from "@/components/fake-api";
import { ApiFailure } from "@/lib/api-client";
import type { TaskSummary } from "@/lib/schemas/tasks";

import { boardPort } from "./api";
import {
  COLUMNS,
  doing,
  done,
  full,
  json,
  LABELS,
  OPEN_TASKS,
  page,
  task,
  TASKS,
  todo,
} from "./test-data";

const t1 = task(1, todo.id);
const t2 = task(2, todo.id, { version: 4 });
const t3 = task(3, doing.id);

const COLUMN_TASKS = (columnId: string) => `${TASKS}&columnId=${columnId}`;

function keys(tasks: readonly TaskSummary[]): string[] {
  return tasks.map((item) => item.key);
}

beforeEach(() => {
  installFetch();
});

describe("boardPort: loading", () => {
  it("loads the columns that are not Done by category, following nextCursor until it is null (WS-200 test 4)", async () => {
    on(OPEN_TASKS, page([t1], "c1"));
    on(`${OPEN_TASKS}&cursor=c1`, page([t2], "c 2"));
    on(`${OPEN_TASKS}&cursor=c%202`, page([t3]));

    expect(keys(await boardPort("OPA").openTasks())).toEqual(["OPA-1", "OPA-2", "OPA-3"]);
  });
});

describe("boardPort: a Done column's window (WS-200)", () => {
  /** Done tasks `from` to `to`, in board order. */
  const doneTasks = (from: number, to: number) =>
    Array.from({ length: to - from + 1 }, (_, index) => task(from + index, done.id));
  /** The same, as the API lists them read from the end. */
  const reversed = (from: number, to: number) => doneTasks(from, to).reverse();
  const DONE_PAGE = (limit: number) =>
    `GET /api/v1/projects/OPA/tasks?limit=${String(limit)}&columnId=${done.id}&order=reverse`;

  it("reads one reverse page of 50 and shows it in board order, with its cursor (test 4)", async () => {
    on(DONE_PAGE(50), page(reversed(51, 100), "earlier"));

    const window = await boardPort("OPA").columnWindow(done.id, 50);

    expect(keys(window.tasks)).toEqual(keys(doneTasks(51, 100)));
    expect(window.earlier).toBe("earlier");
    expect(calls("GET")).toHaveLength(1);
  });

  it("reads pages until it has the size asked for, and says when none are left (test 7)", async () => {
    on(DONE_PAGE(100), page(reversed(21, 120), "c1"));
    on(`${DONE_PAGE(20)}&cursor=c1`, page(reversed(1, 20)));

    const window = await boardPort("OPA").columnWindow(done.id, 120);

    expect(keys(window.tasks)).toEqual(keys(doneTasks(1, 120)));
    expect(window.earlier).toBeNull();
  });

  it("stops when the column has fewer tasks than asked for", async () => {
    on(DONE_PAGE(50), page(reversed(1, 3)));

    const window = await boardPort("OPA").columnWindow(done.id, 50);

    expect(keys(window.tasks)).toEqual(["OPA-1", "OPA-2", "OPA-3"]);
    expect(window.earlier).toBeNull();
  });

  it("reads the tasks before a cursor for Show earlier tasks (test 5)", async () => {
    on(`${DONE_PAGE(50)}&cursor=earlier`, page(reversed(1, 50), "older"));

    const window = await boardPort("OPA").columnWindow(done.id, 50, "earlier");

    expect(keys(window.tasks)).toEqual(keys(doneTasks(1, 50)));
    expect(window.earlier).toBe("older");
  });
});

describe("boardPort: the newest state wins (WS-123)", () => {
  it("shows a task listed twice during the load once, where its newest version is (test 8)", async () => {
    const t1Done = { ...t1, columnId: done.id, version: 2 };
    on(OPEN_TASKS, page([t1, t2], "c1"));
    on(`${OPEN_TASKS}&cursor=c1`, page([t3, t1Done]));

    const tasks = await boardPort("OPA").openTasks();

    expect(keys(tasks)).toEqual(["OPA-2", "OPA-3", "OPA-1"]);
    expect(tasks[2]).toMatchObject({ columnId: done.id, version: 2 });
  });

  it("keeps the later of two equal versions listed during the load (test 8)", async () => {
    on(OPEN_TASKS, page([t1, t2], "c1"));
    on(`${OPEN_TASKS}&cursor=c1`, page([t3, { ...t1, columnId: done.id }]));

    const tasks = await boardPort("OPA").openTasks();

    expect(keys(tasks)).toEqual(["OPA-2", "OPA-3", "OPA-1"]);
    expect(tasks[2]).toMatchObject({ columnId: done.id });
  });

  it("shows a task listed twice by a column read once (test 9)", async () => {
    const moved = { ...t1, version: 2 };
    on(COLUMN_TASKS(todo.id), page([t2, moved], "c1"));
    on(`${COLUMN_TASKS(todo.id)}&cursor=c1`, page([moved]));

    expect(keys(await boardPort("OPA").columnTasks(todo.id))).toEqual(["OPA-2", "OPA-1"]);
  });
});

describe("boardPort: its other calls", () => {
  it("calls the columns, a task, the labels and a move by their contracts", async () => {
    on(COLUMNS, page([todo, doing]));
    on(LABELS, page([]));
    on(`GET /api/v1/tasks/${t1.id}`, json(full(t1)));
    on(`POST /api/v1/tasks/${t1.id}/move`, json(full(t1, { columnId: doing.id, version: 2 })));
    const port = boardPort("OPA");

    expect((await port.columns()).map((item) => item.name)).toEqual(["To do", "In progress"]);
    expect(await port.labels()).toEqual([]);
    expect(await port.task(t1.id)).toMatchObject({ key: "OPA-1", description: "" });
    expect(await port.move(t1.id, { columnId: doing.id, version: 1 })).toMatchObject({
      columnId: doing.id,
      version: 2,
    });
    expect(bodyOf(calls("POST")[0]?.[1])).toEqual({ columnId: doing.id, version: 1 });
  });

  it("throws a gone task as the API's 404", async () => {
    on(`GET /api/v1/tasks/${t1.id}`, problem(404, "not_found"));

    await expect(boardPort("OPA").task(t1.id)).rejects.toMatchObject({ status: 404 });
    await expect(boardPort("OPA").task(t1.id)).rejects.toBeInstanceOf(ApiFailure);
  });
});
