import {
  grantProjectAccessContract,
  revokeProjectAccessContract,
} from "@/lib/schemas/project-access";
import { json, noContent, route } from "@/server/http/route";
import { grantDirectProjectAccess, revokeDirectProjectAccess } from "@/server/services/projects";

export const POST = route(grantProjectAccessContract, async ({ params }, { actor }) => {
  return json(await grantDirectProjectAccess(actor, params.projectId, params.accountId));
});

export const DELETE = route(revokeProjectAccessContract, async ({ params }, { actor }) => {
  await revokeDirectProjectAccess(actor, params.projectId, params.accountId);
  return noContent();
});
