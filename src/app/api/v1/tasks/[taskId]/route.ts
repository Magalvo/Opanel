import { deleteTaskContract, getTaskContract, updateTaskContract } from "@/lib/schemas/tasks";
import { json, noContent, route } from "@/server/http/route";
import { deleteTask, getTask, updateTask } from "@/server/services/tasks";

export const dynamic = "force-dynamic";

export const GET = route(getTaskContract, async ({ params: { taskId } }, { actor }) => {
  return json(await getTask(actor, taskId));
});

export const PATCH = route(updateTaskContract, async ({ params: { taskId }, body }, { actor }) => {
  return json(await updateTask(actor, taskId, body));
});

export const DELETE = route(deleteTaskContract, async ({ params: { taskId } }, { actor }) => {
  await deleteTask(actor, taskId);
  return noContent();
});
