import { moveColumnContract } from "@/lib/schemas/columns";
import { json, route } from "@/server/http/route";
import { moveColumn } from "@/server/services/columns";

export const dynamic = "force-dynamic";

export const POST = route(moveColumnContract, async ({ params: { columnId }, body }, { actor }) => {
  return json(await moveColumn(actor, columnId, body));
});
