"use client";

import { useInterfaceLanguage } from "@/components/interface-language";
import type { Epic } from "@/lib/schemas/epics";

/** A count in the page's language: "2.5" in English, "2,5" in Portuguese. */
function formatCount(language: string, value: number): string {
  return new Intl.NumberFormat(language).format(value);
}

/**
 * An epic's progress (WT-03 decision 18): a progress bar named "2 of 5 tasks done", with
 * "2 / 5" as text beside it so colour is never the only signal; "No tasks" without tasks.
 * Beside it, the story points done of all, and how many tasks have none (WS-139 section 6);
 * no points text for an epic whose tasks have no points. The words follow the interface
 * language (WI-187); the numbers are the same counts.
 */
export function EpicProgress({ progress }: Readonly<{ progress: Epic["progress"] }>) {
  const { language, t } = useInterfaceLanguage();
  const { doneTasks, totalTasks, donePoints, totalPoints, unestimated } = progress;
  if (totalTasks === 0) {
    return <span className="text-sm text-muted-foreground">{t("epics.progress.none")}</span>;
  }
  const tasks = t("epics.progress.tasks", {
    count: totalTasks,
    done: formatCount(language, doneTasks),
    total: formatCount(language, totalTasks),
  });
  const estimated = unestimated < totalTasks;
  const done = formatCount(language, donePoints);
  const total = formatCount(language, totalPoints);
  return (
    <span className="inline-flex flex-wrap items-center gap-x-2 gap-y-1">
      <span
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={totalTasks}
        aria-valuenow={doneTasks}
        aria-label={tasks}
        className="h-2 w-20 overflow-hidden rounded-full bg-muted"
      >
        <span
          className="block h-full rounded-full bg-primary"
          style={{ width: `${String((doneTasks / totalTasks) * 100)}%` }}
        />
      </span>
      <span className="text-sm tabular-nums">
        {doneTasks} / {totalTasks}
      </span>
      {estimated && (
        <span
          role="img"
          aria-label={t("epics.progress.points", { count: totalPoints, done, total })}
          className="text-sm text-muted-foreground tabular-nums"
        >
          <span aria-hidden="true">{t("epics.progress.pointsShort", { done, total })}</span>
        </span>
      )}
      {estimated && unestimated > 0 && (
        <span className="text-sm text-muted-foreground">
          {t("epics.progress.unestimated", {
            count: unestimated,
            shown: formatCount(language, unestimated),
          })}
        </span>
      )}
    </span>
  );
}
