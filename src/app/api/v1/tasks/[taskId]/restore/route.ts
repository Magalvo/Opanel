import { restoreTaskContract } from "@/lib/schemas/tasks";
import { json, route } from "@/server/http/route";
import { restoreTask } from "@/server/services/tasks";

export const dynamic = "force-dynamic";

export const POST = route(restoreTaskContract, async ({ params: { taskId } }, { actor }) => {
  return json(await restoreTask(actor, taskId));
});
