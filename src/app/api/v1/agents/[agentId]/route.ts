import { getAgentContract, updateAgentContract } from "@/lib/schemas/agents";
import { json, route } from "@/server/http/route";
import { getAgent, updateAgent } from "@/server/services/agents";

export const dynamic = "force-dynamic";

export const GET = route(getAgentContract, async ({ params: { agentId } }, { actor }) => {
  return json(await getAgent(actor, agentId));
});

export const PATCH = route(
  updateAgentContract,
  async ({ params: { agentId }, body }, { actor }) => {
    return json(await updateAgent(actor, agentId, body));
  },
);
