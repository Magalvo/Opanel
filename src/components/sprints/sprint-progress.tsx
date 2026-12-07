"use client";

import { useInterfaceLanguage } from "@/components/interface-language";
import type { SprintProgress as Progress } from "@/lib/schemas/sprints";

/**
 * A sprint's progress (WS-144 sections 4 and 10): a bar of done over total tasks, named in
 * words, then the points as "12 / 30 points" and how many tasks have no estimate.
 */
export function SprintProgress({ progress }: Readonly<{ progress: Progress }>) {
  const { language, t } = useInterfaceLanguage();
  const { doneTasks, totalTasks, donePoints, totalPoints, unestimated } = progress;
  // Points in the reader's number format, as the task page writes them (WS-184).
  const number = new Intl.NumberFormat(language);
  const name = t("sprints.progress.tasksDone", { done: doneTasks, count: totalTasks });
  const percent = totalTasks === 0 ? 0 : Math.round((doneTasks / totalTasks) * 100);
  return (
    <div className="grid gap-1.5">
      <div
        role="progressbar"
        aria-label={name}
        aria-valuemin={0}
        aria-valuemax={totalTasks}
        aria-valuenow={doneTasks}
        className="h-2 w-full max-w-xs overflow-hidden rounded-full bg-muted"
      >
        <div className="h-full rounded-full bg-primary" style={{ width: `${String(percent)}%` }} />
      </div>
      <p className="flex flex-wrap gap-x-3 text-xs text-muted-foreground">
        <span>{name}</span>
        <span>
          {t("sprints.progress.points", {
            count: totalPoints,
            done: number.format(donePoints),
            total: number.format(totalPoints),
          })}
        </span>
        {unestimated > 0 && (
          <span>{t("sprints.progress.unestimated", { count: unestimated })}</span>
        )}
      </p>
    </div>
  );
}
