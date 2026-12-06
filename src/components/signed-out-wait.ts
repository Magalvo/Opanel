import type { T } from "@/lib/i18n";

/**
 * The sentence for a `429` on a signed-out page (WS-180): how many minutes to wait, from `Retry-After` in
 * seconds, or "later" when the header says nothing usable.
 */
export function waitSentence(t: T, retryAfter: string | null): string {
  const seconds = Number(retryAfter);
  if (!Number.isFinite(seconds) || seconds <= 0) return t("signedOut.waitLater");
  return t("signedOut.waitMinutes", { count: Math.max(1, Math.ceil(seconds / 60)) });
}
