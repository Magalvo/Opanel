import type { Metadata } from "next";

import { TaskList } from "@/components/task-list/task-list";
import { getTranslator } from "@/server/auth/interface-language";
import { requireAccount } from "@/server/auth/session";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getTranslator();
  return { title: t("taskList.title") };
}

/**
 * The list view (WS-130): the tasks of every project the viewer may read. Everyone signed
 * in opens it; `GET /api/v1/tasks` applies `tasks:read` and project restrictions.
 */
export default async function TasksRoute() {
  await requireAccount();
  return <TaskList />;
}
