import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { SetupForm } from "@/components/setup-form";
import { SignedOutPage } from "@/components/signed-out-page";
import { getTranslator } from "@/server/auth/interface-language";
import { isSetupNeeded, setupGuard } from "@/server/services/setup";

// Depends on the database, so never prerendered at build time.
export const dynamic = "force-dynamic";

/** The title in the request's interface language (WS-180). */
export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getTranslator();
  return { title: t("signedOut.setup.title") };
}

/**
 * First-run setup (WS-016). A 404 as soon as any account exists. Asks for the setup token
 * when the server has one configured (WS-050); in production without one, shows no form and
 * says what to configure (WS-055). The copy follows the browser's language or the page's
 * switch (WS-180).
 */
export default async function SetupPage() {
  if (!(await isSetupNeeded())) {
    notFound();
  }
  const guard = setupGuard();
  if (guard === "locked") {
    return (
      <SignedOutPage
        title="signedOut.setup.title"
        lines={[
          {
            key: "signedOut.setup.locked",
            codes: { setting: "SETUP_TOKEN", file: ".env.example" },
          },
        ]}
      />
    );
  }
  const tokenRequired = guard === "token";

  return (
    <SignedOutPage
      title="signedOut.setup.title"
      lines={[
        { key: "signedOut.setup.intro" },
        ...(tokenRequired ? [{ key: "signedOut.setup.tokenHint" } as const] : []),
      ]}
    >
      <SetupForm tokenRequired={tokenRequired} />
    </SignedOutPage>
  );
}
