import { listProjectTeamGrantsContract } from "@/lib/schemas/project-access";
import { json, route } from "@/server/http/route";
import { listProjectTeamGrants } from "@/server/services/projects";

export const GET = route(listProjectTeamGrantsContract, async ({ params, query }, { actor }) => {
  return json(await listProjectTeamGrants(actor, params.projectId, query));
});
