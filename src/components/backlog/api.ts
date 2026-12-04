// The backlog's API port on the contract client (WS-163).
import { livePort } from "@/components/live-sync/api";
import { everyPage } from "@/lib/api-client";
import { listBacklogContract } from "@/lib/schemas/tasks";

import type { BacklogPort } from "./backlog-sync";

export function backlogPort(projectKey: string): BacklogPort {
  return {
    ...livePort(projectKey),
    backlog: () => everyPage(listBacklogContract, { params: { projectId: projectKey } }),
  };
}
