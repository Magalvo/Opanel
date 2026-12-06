import type { Metadata } from "next";

import { ProfilePage } from "@/components/profile/profile-page";
import { getTranslator } from "@/server/auth/interface-language";
import { requireAccount } from "@/server/auth/session";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getTranslator();
  return { title: t("profile.title") };
}

/**
 * The signed-in person's profile (WS-021). Every role has one, so there is no permission
 * check beyond being signed in; the API it calls acts only on the caller's own account.
 */
export default async function ProfileRoute() {
  const { account } = await requireAccount();

  return <ProfilePage name={account.name} email={account.email ?? ""} />;
}
