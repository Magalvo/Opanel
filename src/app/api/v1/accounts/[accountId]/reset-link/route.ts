import { resetLinkContract } from "@/lib/schemas/accounts";
import { json, route } from "@/server/http/route";
import { issueResetLink } from "@/server/services/account-management";

export const dynamic = "force-dynamic";

export const POST = route(resetLinkContract, async ({ params: { accountId } }, { actor }) => {
  return json(await issueResetLink(actor, accountId), 201);
});
