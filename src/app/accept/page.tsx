import type { Metadata } from "next";

import { AcceptForm } from "@/components/accept-form";
import { SignedOutPage } from "@/components/signed-out-page";
import { getTranslator } from "@/server/auth/interface-language";

/**
 * The title in the request's interface language (WS-180). The link's token is in the
 * address fragment, which browsers do not send to servers; no referrer keeps it out of a
 * Referer header too, should the page ever link elsewhere (WS-019).
 */
export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getTranslator();
  return { title: t("signedOut.accept.title"), referrer: "no-referrer" };
}

/** Public page where a person sets a password from an invitation or reset link. */
export default function AcceptPage() {
  return (
    <SignedOutPage title="signedOut.accept.heading" lines={[{ key: "signedOut.accept.intro" }]}>
      <AcceptForm />
    </SignedOutPage>
  );
}
