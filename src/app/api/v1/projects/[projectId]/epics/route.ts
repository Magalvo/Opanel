import { createEpicContract, listEpicsContract } from "@/lib/schemas/epics";
import { json, route } from "@/server/http/route";
import { createEpic, listEpics } from "@/server/services/epics";

export const dynamic = "force-dynamic";

export const GET = route(listEpicsContract, async ({ params: { projectId }, query }, { actor }) => {
  return json(await listEpics(actor, projectId, query));
});

export const POST = route(
  createEpicContract,
  async ({ params: { projectId }, body }, { actor }) => {
    return json(await createEpic(actor, projectId, body), 201);
  },
);
