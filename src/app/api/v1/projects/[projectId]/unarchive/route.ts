import { unarchiveProjectContract } from "@/lib/schemas/projects";
import { json, route } from "@/server/http/route";
import { unarchiveProject } from "@/server/services/projects";

export const dynamic = "force-dynamic";

export const POST = route(
  unarchiveProjectContract,
  async ({ params: { projectId } }, { actor }) => {
    return json(await unarchiveProject(actor, projectId));
  },
);
