import { callApi, everyPage } from "@/lib/api-client";
import { listColumnsContract } from "@/lib/schemas/columns";
import { listLabelsContract } from "@/lib/schemas/labels";
import {
  getTaskContract,
  listTasksContract,
  moveTaskContract,
  type TaskSummary,
} from "@/lib/schemas/tasks";

import type { BoardPort } from "./board-sync";
import { uniqueTasks } from "./live";

// The board's two loads that add behaviour to the contract client (WS-159), and its API
// port on the contract client (WS-162).

/** Every task of the project, in board order: the board loads every page (WT-03 decision 11). */
export async function listAllTasks(projectKey: string): Promise<TaskSummary[]> {
  // A task moved during the load can be listed twice (WS-123 section 5).
  return uniqueTasks(await everyPage(listTasksContract, { params: { projectId: projectKey } }));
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

/** The board's API port on the contract client (WS-162). */
export function boardPort(projectKey: string): BoardPort {
  const params = { projectId: projectKey };
  return {
    columns: async () => (await callApi(listColumnsContract, { params })).items,
    allTasks: () => listAllTasks(projectKey),
    columnTasks: (columnId) => listColumnTasks(projectKey, columnId),
    task: (taskId) => callApi(getTaskContract, { params: { taskId } }),
    labels: async () => (await callApi(listLabelsContract, { params })).items,
    move: (taskId, request) => callApi(moveTaskContract, { params: { taskId }, body: request }),
  };
}
