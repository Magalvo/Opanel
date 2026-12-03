import { listBacklogContract } from "@/lib/schemas/tasks";
import { json, route } from "@/server/http/route";
import { listBacklog } from "@/server/services/tasks";

export const dynamic = "force-dynamic";

// The project's backlog (WS-101).
export const GET = route(
  listBacklogContract,
  async ({ params: { projectId }, query }, { actor }) => {
    return json(await listBacklog(actor, projectId, query));
  },
);
