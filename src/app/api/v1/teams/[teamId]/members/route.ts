import { addTeamMemberContract } from "@/lib/schemas/teams";
import { json, route } from "@/server/http/route";
import { addTeamMember } from "@/server/services/teams";

export const dynamic = "force-dynamic";

export const POST = route(
  addTeamMemberContract,
  async ({ params: { teamId }, body }, { actor }) => {
    return json(await addTeamMember(actor, teamId, body));
  },
);
