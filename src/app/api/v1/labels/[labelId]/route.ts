import { deleteLabelContract, updateLabelContract } from "@/lib/schemas/labels";
import { json, noContent, route } from "@/server/http/route";
import { deleteLabel, updateLabel } from "@/server/services/labels";

export const dynamic = "force-dynamic";

export const PATCH = route(
  updateLabelContract,
  async ({ params: { labelId }, body }, { actor }) => {
    return json(await updateLabel(actor, labelId, body));
  },
);

export const DELETE = route(deleteLabelContract, async ({ params: { labelId } }, { actor }) => {
  await deleteLabel(actor, labelId);
  return noContent();
});
