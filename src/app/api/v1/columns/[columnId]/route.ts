import { deleteColumnContract, updateColumnContract } from "@/lib/schemas/columns";
import { json, noContent, route } from "@/server/http/route";
import { deleteColumn, updateColumn } from "@/server/services/columns";

export const dynamic = "force-dynamic";

export const PATCH = route(
  updateColumnContract,
  async ({ params: { columnId }, body }, { actor }) => {
    return json(await updateColumn(actor, columnId, body));
  },
);

export const DELETE = route(deleteColumnContract, async ({ params: { columnId } }, { actor }) => {
  await deleteColumn(actor, columnId);
  return noContent();
});
