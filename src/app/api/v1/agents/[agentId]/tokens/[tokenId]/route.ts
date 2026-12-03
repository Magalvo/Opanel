import { revokeApiTokenContract } from "@/lib/schemas/agents";
import { noContent, route } from "@/server/http/route";
import { revokeApiToken } from "@/server/services/agents";

export const dynamic = "force-dynamic";

export const DELETE = route(
  revokeApiTokenContract,
  async ({ params: { agentId, tokenId } }, { actor }) => {
    await revokeApiToken(actor, agentId, tokenId);

    return noContent();
  },
);
