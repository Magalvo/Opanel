import { listRecoverableProjectsContract } from "@/lib/schemas/project-access-recovery";
import { json, route } from "@/server/http/route";
import { listRecoverableProjects } from "@/server/services/projects";

export const GET = route(listRecoverableProjectsContract, async ({ query }, { actor }) =>
  json(await listRecoverableProjects(actor, query)),
);
