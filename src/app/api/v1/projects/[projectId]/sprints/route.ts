import { createSprintContract, listSprintsContract } from "@/lib/schemas/sprints";
import { json, route } from "@/server/http/route";
import { createSprint, listSprints } from "@/server/services/sprints";

export const dynamic = "force-dynamic";

export const GET = route(
  listSprintsContract,
  async ({ params: { projectId }, query }, { actor }) => {
    return json(await listSprints(actor, projectId, query));
  },
);

export const POST = route(
  createSprintContract,
  async ({ params: { projectId }, body }, { actor }) => {
    return json(await createSprint(actor, projectId, body), 201);
  },
);
