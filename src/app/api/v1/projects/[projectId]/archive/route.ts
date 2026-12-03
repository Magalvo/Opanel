import { archiveProjectContract } from "@/lib/schemas/projects";
import { json, route } from "@/server/http/route";
import { archiveProject } from "@/server/services/projects";

export const dynamic = "force-dynamic";

export const POST = route(archiveProjectContract, async ({ params: { projectId } }, { actor }) => {
  return json(await archiveProject(actor, projectId));
});
