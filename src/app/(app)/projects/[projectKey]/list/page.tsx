import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { TaskList } from "@/components/task-list/task-list";
import { projectKeySchema } from "@/lib/schemas/projects";
import { getTranslator } from "@/server/auth/interface-language";
import { requireAccount } from "@/server/auth/session";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getTranslator();
  return { title: t("projects.frame.list") };
}

/**
 * A project's list (WS-201): the list view (WS-130) of this one project, inside its pages.
 * Everyone signed in opens it; `GET /api/v1/tasks` applies `tasks:read` and project
 * restrictions. The layout has already checked the project key.
 */
export default async function ProjectListRoute({
  params,
}: {
  params: Promise<{ projectKey: string }>;
}) {
  await requireAccount();
  // The layout answers a bad key with not-found; the page checks its own input too (hard rule 4).
  const parsed = projectKeySchema.safeParse((await params).projectKey);
  if (!parsed.success) notFound();
  return <TaskList projectKey={parsed.data} />;
}
