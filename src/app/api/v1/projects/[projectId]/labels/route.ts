import { createLabelContract, listLabelsContract } from "@/lib/schemas/labels";
import { json, route } from "@/server/http/route";
import { createLabel, listLabels } from "@/server/services/labels";

export const dynamic = "force-dynamic";

export const GET = route(listLabelsContract, async ({ params: { projectId } }, { actor }) => {
  return json(await listLabels(actor, projectId));
});

export const POST = route(
  createLabelContract,
  async ({ params: { projectId }, body }, { actor }) => {
    return json(await createLabel(actor, projectId, body), 201);
  },
);
