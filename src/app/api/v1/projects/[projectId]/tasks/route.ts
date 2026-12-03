import { createTaskContract, listTasksContract } from "@/lib/schemas/tasks";
import { json, route } from "@/server/http/route";
import { createTask, listTasks } from "@/server/services/tasks";

export const dynamic = "force-dynamic";

export const GET = route(listTasksContract, async ({ params: { projectId }, query }, { actor }) => {
  return json(await listTasks(actor, projectId, query));
});

export const POST = route(
  createTaskContract,
  async ({ params: { projectId }, body }, { actor }) => {
    return json(await createTask(actor, projectId, body), 201);
  },
);
