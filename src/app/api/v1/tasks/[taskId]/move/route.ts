import { moveTaskContract } from "@/lib/schemas/tasks";
import { json, route } from "@/server/http/route";
import { moveTask } from "@/server/services/tasks";

export const dynamic = "force-dynamic";

export const POST = route(moveTaskContract, async ({ params: { taskId }, body }, { actor }) => {
  return json(await moveTask(actor, taskId, body));
});
