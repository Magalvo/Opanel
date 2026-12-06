import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { SignInForm } from "@/components/sign-in-form";
import { SignedOutPage } from "@/components/signed-out-page";
import { safeNextPath } from "@/lib/next-path";
import { signInNotice } from "@/lib/sign-in-notice";
import { getTranslator } from "@/server/auth/interface-language";
import { getSession } from "@/server/auth/session";
import { isSetupNeeded } from "@/server/services/setup";

// Depends on the database and the session, so never prerendered at build time.
export const dynamic = "force-dynamic";

/** The title in the request's interface language (WS-180). */
export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getTranslator();
  return { title: t("signedOut.signIn.title") };
}

interface SignInPageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

/**
 * Sign-in (WS-017). An empty install is led to the setup page instead. A `notice` from the
 * allowlist of WS-057 says why the person is here, for example after a password was set.
 * The copy follows the browser's language or the page's switch (WS-180).
 */
export default async function SignInPage({ searchParams }: Readonly<SignInPageProps>) {
  if (await isSetupNeeded()) {
    redirect("/setup");
  }
  if (await getSession()) {
    redirect("/");
  }
  const { next, notice } = await searchParams;
  const message = signInNotice(notice);

  return (
    <SignedOutPage
      title="signedOut.signIn.heading"
      {...(message === null ? {} : { notice: message })}
    >
      <SignInForm next={safeNextPath(next)} />
    </SignedOutPage>
  );
}
