import { listActivityContract } from "@/lib/schemas/activity";
import { json, route } from "@/server/http/route";
import { listActivity } from "@/server/services/activity";

export const dynamic = "force-dynamic";

// A task's history and comments in one list (WS-117).
export const GET = route(listActivityContract, async ({ params: { taskId }, query }, { actor }) => {
  return json(await listActivity(actor, taskId, query));
});
