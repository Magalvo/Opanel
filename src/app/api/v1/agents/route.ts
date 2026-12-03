import { createAgentContract, listAgentsContract } from "@/lib/schemas/agents";
import { json, route } from "@/server/http/route";
import { createAgent, listAgents } from "@/server/services/agents";

export const dynamic = "force-dynamic";

export const GET = route(listAgentsContract, async ({ query }, { actor }) => {
  return json(await listAgents(actor, query));
});

export const POST = route(createAgentContract, async ({ body }, { actor }) => {
  return json(await createAgent(actor, body), 201);
});
