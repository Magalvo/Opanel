import { updateAccountContract } from "@/lib/schemas/accounts";
import { json, route } from "@/server/http/route";
import { updateAccount } from "@/server/services/account-management";

export const dynamic = "force-dynamic";

export const PATCH = route(
  updateAccountContract,
  async ({ params: { accountId }, body }, { actor }) => {
    return json(await updateAccount(actor, accountId, body));
  },
);
