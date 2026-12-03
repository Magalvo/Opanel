import { listPeopleContract } from "@/lib/schemas/people";
import { json, route } from "@/server/http/route";
import { listPeople } from "@/server/services/people";

export const dynamic = "force-dynamic";

export const GET = route(listPeopleContract, async ({ query }, { actor }) => {
  return json(await listPeople(actor, query));
});
