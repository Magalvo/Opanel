import { getTriageContract, updateTriageContract } from "@/lib/schemas/triage";
import { json, route } from "@/server/http/route";
import { getTriage, updateTriage } from "@/server/services/triage";

export const dynamic = "force-dynamic";

export const GET = route(getTriageContract, async ({ params: { projectId } }, { actor }) => {
  return json(await getTriage(actor, projectId));
});

export const PATCH = route(
  updateTriageContract,
  async ({ params: { projectId }, body }, { actor }) => {
    return json(await updateTriage(actor, projectId, body));
  },
);
