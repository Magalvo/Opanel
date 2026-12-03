import { inviteAccountContract, listAccountsContract } from "@/lib/schemas/accounts";
import { json, route } from "@/server/http/route";
import { inviteAccount, listAccounts } from "@/server/services/account-management";

export const dynamic = "force-dynamic";

export const GET = route(listAccountsContract, async ({ query }, { actor }) => {
  return json(await listAccounts(actor, query));
});

export const POST = route(inviteAccountContract, async ({ body }, { actor }) => {
  return json(await inviteAccount(actor, body), 201);
});
