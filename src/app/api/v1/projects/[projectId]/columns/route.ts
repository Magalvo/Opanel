import { createColumnContract, listColumnsContract } from "@/lib/schemas/columns";
import { json, route } from "@/server/http/route";
import { createColumn, listColumns } from "@/server/services/columns";

export const dynamic = "force-dynamic";

export const GET = route(listColumnsContract, async ({ params: { projectId } }, { actor }) => {
  return json(await listColumns(actor, projectId));
});

export const POST = route(
  createColumnContract,
  async ({ params: { projectId }, body }, { actor }) => {
    return json(await createColumn(actor, projectId, body), 201);
  },
);
