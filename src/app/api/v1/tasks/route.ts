import { listAllTasksContract } from "@/lib/schemas/tasks";
import { json, route } from "@/server/http/route";
import { listAllTasks } from "@/server/services/tasks";

export const dynamic = "force-dynamic";

// The list of tasks across projects (WS-118).
export const GET = route(listAllTasksContract, async ({ query }, { actor }) => {
  return json(await listAllTasks(actor, query));
});
