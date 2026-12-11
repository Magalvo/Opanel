import { recoverProjectAccessContract } from "@/lib/schemas/project-access-recovery";
import { noContent, route } from "@/server/http/route";
import { recoverProjectAccess } from "@/server/services/projects";

export const POST = route(recoverProjectAccessContract, async ({ body, params }, { actor }) => {
  await recoverProjectAccess(actor, params.projectId, body.accountId);
  return noContent();
});
