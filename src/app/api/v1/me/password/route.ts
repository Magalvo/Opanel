import { changePasswordContract } from "@/lib/schemas/auth";
import { noContent, route } from "@/server/http/route";
import { changeOwnPassword } from "@/server/services/profile";

// Authentication only (WS-021): it changes the caller's own password.
export const dynamic = "force-dynamic";

export const POST = route(changePasswordContract, async ({ body }, { actor, sessionId }) => {
  await changeOwnPassword(actor, { sessionId, ...body });
  return noContent();
});
