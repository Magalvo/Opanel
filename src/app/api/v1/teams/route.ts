import { createTeamContract, listTeamsContract } from "@/lib/schemas/teams";
import { json, route } from "@/server/http/route";
import { createTeam, listTeams } from "@/server/services/teams";

export const dynamic = "force-dynamic";

export const GET = route(listTeamsContract, async ({ query }, { actor }) => {
  return json(await listTeams(actor, query));
});

export const POST = route(createTeamContract, async ({ body }, { actor }) => {
  return json(await createTeam(actor, body), 201);
});
