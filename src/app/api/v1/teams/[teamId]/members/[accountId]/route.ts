import { removeTeamMemberContract } from "@/lib/schemas/teams";
import { noContent, route } from "@/server/http/route";
import { removeTeamMember } from "@/server/services/teams";

export const dynamic = "force-dynamic";

export const DELETE = route(
  removeTeamMemberContract,
  async ({ params: { teamId, accountId } }, { actor }) => {
    await removeTeamMember(actor, teamId, accountId);
    return noContent();
  },
);
