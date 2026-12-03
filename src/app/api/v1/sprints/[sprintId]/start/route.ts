import { startSprintContract } from "@/lib/schemas/sprints";
import { json, route } from "@/server/http/route";
import { startSprint } from "@/server/services/sprints";

export const dynamic = "force-dynamic";

export const POST = route(
  startSprintContract,
  async ({ params: { sprintId }, body }, { actor }) => {
    return json(await startSprint(actor, sprintId, body));
  },
);
