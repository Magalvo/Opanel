import { createApiTokenContract, listApiTokensContract } from "@/lib/schemas/agents";
import { json, route } from "@/server/http/route";
import { createApiToken, listApiTokens } from "@/server/services/agents";

export const dynamic = "force-dynamic";

export const GET = route(listApiTokensContract, async ({ params: { agentId } }, { actor }) => {
  return json(await listApiTokens(actor, agentId));
});

export const POST = route(
  createApiTokenContract,
  async ({ params: { agentId }, body }, { actor }) => {
    return json(await createApiToken(actor, agentId, body), 201);
  },
);
