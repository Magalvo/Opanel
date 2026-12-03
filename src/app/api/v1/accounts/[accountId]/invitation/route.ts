import { revokeInvitationContract } from "@/lib/schemas/accounts";
import { noContent, route } from "@/server/http/route";
import { revokeInvitation } from "@/server/services/account-management";

export const dynamic = "force-dynamic";

export const DELETE = route(
  revokeInvitationContract,
  async ({ params: { accountId } }, { actor }) => {
    await revokeInvitation(actor, accountId);
    return noContent();
  },
);
