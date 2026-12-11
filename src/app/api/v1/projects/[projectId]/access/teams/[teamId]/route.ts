import {
  grantProjectTeamAccessContract,
  revokeProjectTeamAccessContract,
} from "@/lib/schemas/project-access";
import { json, noContent, route } from "@/server/http/route";
import { grantProjectTeamAccess, revokeProjectTeamAccess } from "@/server/services/projects";

export const POST = route(grantProjectTeamAccessContract, async ({ params }, { actor }) => {
  return json(await grantProjectTeamAccess(actor, params.projectId, params.teamId));
});

export const DELETE = route(revokeProjectTeamAccessContract, async ({ params }, { actor }) => {
  await revokeProjectTeamAccess(actor, params.projectId, params.teamId);
  return noContent();
});
