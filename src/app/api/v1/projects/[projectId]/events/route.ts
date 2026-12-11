import { projectEventsContract } from "@/lib/schemas/events";
import { openEventStream } from "@/server/http/event-stream";
import { route } from "@/server/http/route";
import { getProject } from "@/server/services/projects";

// A stream per request, never prerendered or cached (WS-047).
export const dynamic = "force-dynamic";

export const GET = route(
  projectEventsContract,
  async ({ params: { projectId }, request }, auth) => {
    const project = await getProject(auth.actor, projectId);

    return openEventStream({
      request,
      projectId: project.id,
      account: auth.account.id,
      authorizeProject: async (actor = auth.actor) => {
        await getProject(actor, project.id);
      },
    });
  },
);
