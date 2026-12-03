import { getEpicContract, updateEpicContract } from "@/lib/schemas/epics";
import { json, route } from "@/server/http/route";
import { getEpic, updateEpic } from "@/server/services/epics";

export const dynamic = "force-dynamic";

export const GET = route(getEpicContract, async ({ params: { epicId } }, { actor }) => {
  return json(await getEpic(actor, epicId));
});

export const PATCH = route(updateEpicContract, async ({ params: { epicId }, body }, { actor }) => {
  return json(await updateEpic(actor, epicId, body));
});
