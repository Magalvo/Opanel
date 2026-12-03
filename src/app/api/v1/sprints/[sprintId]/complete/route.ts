import { completeSprintContract } from "@/lib/schemas/sprints";
import { json, route } from "@/server/http/route";
import { completeSprint } from "@/server/services/sprints";

export const dynamic = "force-dynamic";

export const POST = route(
  completeSprintContract,
  async ({ params: { sprintId }, body }, { actor }) => {
    return json(await completeSprint(actor, sprintId, body));
  },
);
