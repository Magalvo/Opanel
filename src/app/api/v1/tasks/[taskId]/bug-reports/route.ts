import { listBugReportsContract } from "@/lib/schemas/task-bug-reports";
import { json, route } from "@/server/http/route";
import { listBugReports } from "@/server/services/bug-reports";

export const dynamic = "force-dynamic";

// The reports behind a task, newest first (WT-06 decision 15, WS-090).
export const GET = route(
  listBugReportsContract,
  async ({ params: { taskId }, query }, { actor }) => {
    return json(await listBugReports(actor, taskId, query));
  },
);
