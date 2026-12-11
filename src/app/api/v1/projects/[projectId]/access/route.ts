import { getProjectAccessContract } from "@/lib/schemas/project-access";
import { json, route } from "@/server/http/route";
import { getProjectAccess } from "@/server/services/projects";

export const GET = route(getProjectAccessContract, async ({ params }, { actor }) => {
  return json(await getProjectAccess(actor, params.projectId));
});
