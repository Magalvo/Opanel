import { getProjectContract, updateProjectContract } from "@/lib/schemas/projects";
import { json, route } from "@/server/http/route";
import { getProject, updateProject } from "@/server/services/projects";

export const dynamic = "force-dynamic";

export const GET = route(getProjectContract, async ({ params: { projectId } }, { actor }) => {
  return json(await getProject(actor, projectId));
});

export const PATCH = route(
  updateProjectContract,
  async ({ params: { projectId }, body }, { actor }) => {
    return json(await updateProject(actor, projectId, body));
  },
);
