import {
  getHiddenColumnsContract,
  replaceHiddenColumnsContract,
} from "@/lib/schemas/hidden-columns";
import { json, route } from "@/server/http/route";
import { readHiddenColumns, replaceHiddenColumns } from "@/server/services/hidden-columns";

export const dynamic = "force-dynamic";

export const GET = route(getHiddenColumnsContract, async ({ params: { projectId } }, { actor }) => {
  return json(await readHiddenColumns(actor, projectId));
});

export const PUT = route(
  replaceHiddenColumnsContract,
  async ({ params: { projectId }, body }, { actor }) => {
    return json(await replaceHiddenColumns(actor, projectId, body));
  },
);
