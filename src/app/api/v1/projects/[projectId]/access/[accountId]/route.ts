import {
  grantProjectAccessContract,
  revokeProjectAccessContract,
} from "@/lib/schemas/project-access";
import { noContent, route } from "@/server/http/route";
import { updateDirectProjectGrant } from "@/server/services/projects";

export const PUT = route(grantProjectAccessContract, async ({ params }, { actor }) => {
  await updateDirectProjectGrant(actor, params.projectId, params.accountId, "grant");
  return noContent();
});

export const DELETE = route(revokeProjectAccessContract, async ({ params }, { actor }) => {
  await updateDirectProjectGrant(actor, params.projectId, params.accountId, "revoke");
  return noContent();
});
