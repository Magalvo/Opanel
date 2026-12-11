import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { ProjectAccessRecovery } from "@/components/projects/project-access-recovery";
import { can } from "@/server/auth/actor";
import { getTranslator } from "@/server/auth/interface-language";
import { requireAccount } from "@/server/auth/session";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getTranslator();
  return { title: t("projects.recovery.title") };
}

export default async function ProjectAccessRecoveryRoute() {
  const { actor } = await requireAccount();
  if (!can(actor, "accounts:manage")) notFound();

  return <ProjectAccessRecovery />;
}
