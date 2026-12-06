// What the sign-in page may say above its form, chosen by the `notice` query value (WS-057).
// An allowlist: the value only selects a fixed sentence of the catalog (WS-180), so nothing
// from the URL is rendered.
import type { MessageKey } from "@/lib/i18n";

const NOTICES: Readonly<Record<string, MessageKey>> = {
  "password-set": "signedOut.signIn.passwordSet",
  "admin-created": "signedOut.signIn.adminCreated",
};

/** The catalog key of the notice for a `notice` query value, or null for anything else. */
export function signInNotice(value: string | string[] | undefined): MessageKey | null {
  if (typeof value !== "string" || !Object.hasOwn(NOTICES, value)) return null;
  return NOTICES[value] ?? null;
}
