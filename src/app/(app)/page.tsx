import type { Metadata } from "next";

import { HomeDashboard } from "@/components/home/home-dashboard";
import { getTranslator } from "@/server/auth/interface-language";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getTranslator();
  return { title: t("home.title") };
}

/** The signed-in home page (WS-173). The shell has already required an account. */
export default function HomePage() {
  return <HomeDashboard />;
}
