// The calls both views' API ports make, on the contract client (WS-162, WS-163).
import { listOpenSprints } from "@/components/sprints/api";
import { callApi } from "@/lib/api-client";
import { type Column, listColumnsContract } from "@/lib/schemas/columns";
import { listLabelsContract } from "@/lib/schemas/labels";
import type { Sprint } from "@/lib/schemas/sprints";
import { getTaskContract, moveTaskContract } from "@/lib/schemas/tasks";

import type { LivePort } from "./live-sync";

/** The core's calls, and the project's columns and open sprints, which both views load. */
export function livePort(
  projectKey: string,
): LivePort & { columns(): Promise<Column[]>; openSprints(): Promise<Sprint[]> } {
  const params = { projectId: projectKey };
  return {
    columns: async () => (await callApi(listColumnsContract, { params })).items,
    openSprints: () => listOpenSprints(projectKey),
    task: (taskId) => callApi(getTaskContract, { params: { taskId } }),
    labels: async () => (await callApi(listLabelsContract, { params })).items,
    move: (taskId, request) => callApi(moveTaskContract, { params: { taskId }, body: request }),
  };
}
