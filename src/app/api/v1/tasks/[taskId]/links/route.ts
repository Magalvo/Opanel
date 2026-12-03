import { addTaskLinkContract, removeTaskLinkContract } from "@/lib/schemas/task-links";
import { json, noContent, route } from "@/server/http/route";
import { addTaskLink, removeTaskLink } from "@/server/services/task-links";

export const dynamic = "force-dynamic";

export const POST = route(addTaskLinkContract, async ({ params: { taskId }, body }, { actor }) => {
  return json(await addTaskLink(actor, taskId, body));
});

export const DELETE = route(
  removeTaskLinkContract,
  async ({ params: { taskId }, query }, { actor }) => {
    await removeTaskLink(actor, taskId, query);
    return noContent();
  },
);
