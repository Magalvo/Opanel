import { createProjectContract, listProjectsContract } from "@/lib/schemas/projects";
import { json, route } from "@/server/http/route";
import { createProject, listProjects } from "@/server/services/projects";

export const dynamic = "force-dynamic";

export const GET = route(listProjectsContract, async ({ query }, { actor }) => {
  return json(await listProjects(actor, query));
});

export const POST = route(createProjectContract, async ({ body }, { actor }) => {
  return json(await createProject(actor, body), 201);
});
