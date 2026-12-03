import { deleteTeamContract, getTeamContract, updateTeamContract } from "@/lib/schemas/teams";
import { json, noContent, route } from "@/server/http/route";
import { deleteTeam, getTeam, renameTeam } from "@/server/services/teams";

export const dynamic = "force-dynamic";

export const GET = route(getTeamContract, async ({ params: { teamId } }, { actor }) => {
  return json(await getTeam(actor, teamId));
});

export const PATCH = route(updateTeamContract, async ({ params: { teamId }, body }, { actor }) => {
  return json(await renameTeam(actor, teamId, body));
});

export const DELETE = route(deleteTeamContract, async ({ params: { teamId } }, { actor }) => {
  await deleteTeam(actor, teamId);
  return noContent();
});
