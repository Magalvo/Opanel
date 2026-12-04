import { callApi } from "@/lib/api-client";
import { listActivityContract } from "@/lib/schemas/activity";
import { listAllTasksContract } from "@/lib/schemas/tasks";

// What the task page adds to the contract client (WS-160): its other calls use `callApi`
// and `everyPage` with their contracts.

/** Activity items per page (WS-119). */
export const ACTIVITY_PAGE_SIZE = 50;

/** A task's comments and changes, oldest first (WS-117, WS-119): a page at a time. */
export function listActivity(key: string, cursor?: string) {
  return callApi(listActivityContract, {
    params: { taskId: key },
    query: { limit: ACTIVITY_PAGE_SIZE, cursor },
  });
}

/** How many tasks "Set parent" and "Add link" offer at a time (WS-135, WS-136). */
export const TASK_SEARCH_SIZE = 20;

/** The most recently updated tasks matching `q`, with the given filters. */
function findTasks(q: string, filters: { projectId?: string; parentId?: string }) {
  return callApi(listAllTasksContract, {
    query: { limit: TASK_SEARCH_SIZE, sort: "-updated", ...filters, q },
  });
}

/**
 * Tasks of the project that may become a parent: not sub-tasks themselves, found by key or
 * words (WS-135 section 3).
 */
export function searchParents(projectKey: string, q: string) {
  return findTasks(q, { projectId: projectKey, parentId: "none" });
}

/** Tasks of every project the caller may reach, found by key or words (WS-136 section 3). */
export function searchTasks(q: string) {
  return findTasks(q, {});
}
