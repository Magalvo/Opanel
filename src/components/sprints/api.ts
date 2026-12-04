import { callApi, everyPage } from "@/lib/api-client";
import { listSprintsContract, type Sprint } from "@/lib/schemas/sprints";
import { listTasksContract } from "@/lib/schemas/tasks";

// What the sprint screens add to the contract client (WS-140, WS-160): their other calls
// use `callApi` and `everyPage` with their contracts.

/** Whether the board lists any task: its first page (section 3). */
export async function boardHasTasks(projectKey: string): Promise<boolean> {
  const page = await callApi(listTasksContract, {
    params: { projectId: projectKey },
    query: { limit: 1 },
  });
  return page.items.length > 0;
}

/** The active and planned sprints, by start date: every page (WS-143 section 2). */
export function listOpenSprints(projectKey: string): Promise<Sprint[]> {
  return everyPage(listSprintsContract, {
    params: { projectId: projectKey },
    query: { state: ["active", "planned"] },
  });
}
