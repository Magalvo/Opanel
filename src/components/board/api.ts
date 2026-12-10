import { livePort } from "@/components/live-sync/api";
import { callApi, everyPage } from "@/lib/api-client";
import { columnCategorySchema } from "@/lib/schemas/columns";
import { MAX_PAGE_LIMIT } from "@/lib/schemas/pagination";
import { listTasksContract, type TaskSummary } from "@/lib/schemas/tasks";

import type { BoardPort, ColumnWindow } from "./board-sync";
import { uniqueTasks } from "./live";

// The board's loads that add behaviour to the contract client (WS-159), and its API port on
// the contract client (WS-162).

/** Every column category but `done`: the columns the board loads whole (WS-200). */
const OPEN_CATEGORIES = columnCategorySchema.options.filter((category) => category !== "done");

/**
 * Every task of the project's columns that are not Done, in board order: every page
 * (WT-03 decision 11, WS-200).
 */
export async function listOpenTasks(projectKey: string): Promise<TaskSummary[]> {
  // A task moved during the load can be listed twice (WS-123 section 5).
  return uniqueTasks(
    await everyPage(listTasksContract, {
      params: { projectId: projectKey },
      query: { category: OPEN_CATEGORIES },
    }),
  );
}

/** One column's tasks, in board order (WS-048 section 4): every page, as the first load. */
export async function listColumnTasks(
  projectKey: string,
  columnId: string,
): Promise<TaskSummary[]> {
  return uniqueTasks(
    await everyPage(listTasksContract, { params: { projectId: projectKey }, query: { columnId } }),
  );
}

/**
 * The last `size` tasks of a column, or the `size` before `cursor` (WS-200 section 4): pages
 * read from the end of the board order until it has them or none are left, shown in board
 * order, with the cursor of the tasks before them.
 */
export async function listColumnWindow(
  projectKey: string,
  columnId: string,
  size: number,
  cursor: string | null = null,
): Promise<ColumnWindow> {
  const read: TaskSummary[] = [];
  let earlier = cursor;
  let full = true;
  do {
    const limit = Math.min(size - read.length, MAX_PAGE_LIMIT);
    const page = await callApi(listTasksContract, {
      params: { projectId: projectKey },
      query: {
        limit,
        columnId,
        order: "reverse",
        ...(earlier === null ? {} : { cursor: earlier }),
      },
    });
    read.push(...page.items);
    earlier = page.nextCursor;
    // A short page is the column's first tasks, whatever it says.
    full = page.items.length === limit;
  } while (earlier !== null && full && read.length < size);
  return { tasks: uniqueTasks(read.reverse()), earlier };
}

/** The board's API port on the contract client (WS-162), its common calls shared (WS-163). */
export function boardPort(projectKey: string): BoardPort {
  return {
    ...livePort(projectKey),
    openTasks: () => listOpenTasks(projectKey),
    columnTasks: (columnId) => listColumnTasks(projectKey, columnId),
    columnWindow: (columnId, size, cursor) => listColumnWindow(projectKey, columnId, size, cursor),
  };
}
