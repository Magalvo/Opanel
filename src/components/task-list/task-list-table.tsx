"use client";

import { ArrowDownIcon, ArrowUpIcon } from "lucide-react";
import Link from "next/link";

import { AccountAvatar } from "@/components/account-avatar";
import { taskHref, TYPE_KEYS } from "@/components/board/task-card";
import { useInterfaceLanguage } from "@/components/interface-language";
import { isOverdue } from "@/components/task/due-date";
import { DueDateText, formatPoints, PRIORITY_KEYS } from "@/components/task/task-meta";
import { formatRelativeTime, formatTimestamp, type MessageKey } from "@/lib/i18n";
import type { TaskListItem, TaskSort, TaskSortField } from "@/lib/schemas/tasks";

// The table of the list view (WS-130 section 4): one row per task, the sortable headers
// each a button that sets the order; "Points" since WS-139, "Sprint" since WS-143.

interface ColumnSpec {
  name: MessageKey;
  sort?: TaskSortField;
  /** The order a first click gives: ascending, except Updated, newest first. */
  firstDescending?: boolean;
}

const COLUMNS: readonly ColumnSpec[] = [
  { name: "taskList.column.key", sort: "key" },
  { name: "taskList.column.title", sort: "title" },
  { name: "taskList.column.type" },
  { name: "taskList.column.status" },
  // Not sortable (WS-143 section 6, question 2).
  { name: "taskList.column.sprint" },
  { name: "taskList.column.priority", sort: "priority" },
  { name: "taskList.column.assignee" },
  { name: "taskList.column.due", sort: "dueDate" },
  { name: "taskList.column.points", sort: "storyPoints" },
  { name: "taskList.column.updated", sort: "updated", firstDescending: true },
];

function fieldOf(sort: TaskSort): { field: TaskSortField; descending: boolean } {
  return sort.startsWith("-")
    ? { field: sort.slice(1) as TaskSortField, descending: true }
    : { field: sort as TaskSortField, descending: false };
}

/** The order after a click on a header: reversed if it is the current one. */
function nextSort(current: TaskSort, column: ColumnSpec, sortField: TaskSortField): TaskSort {
  const { field, descending } = fieldOf(current);
  const toDescending = field === sortField ? !descending : (column.firstDescending ?? false);
  return toDescending ? `-${sortField}` : sortField;
}

function Assignee({ item }: Readonly<{ item: TaskListItem }>) {
  const { t } = useInterfaceLanguage();
  if (item.assignee !== null) {
    const name = item.assignee.active
      ? item.assignee.name
      : t("taskList.inactive", { name: item.assignee.name });
    return (
      <span className="inline-flex min-w-0 items-center gap-2">
        <AccountAvatar accountId={item.assignee.id} name={item.assignee.name} />
        <span>{name}</span>
      </span>
    );
  }
  return item.assigneeTeam?.name ?? t("taskList.unassigned");
}

export function TaskListTable({
  items,
  sort,
  onSort,
  today,
  now,
}: Readonly<{
  items: readonly TaskListItem[];
  sort: TaskSort;
  onSort: (sort: TaskSort) => void;
  /** The viewer's today, `YYYY-MM-DD`, or `null` before it is known. */
  today: string | null;
  now: Date;
}>) {
  const { language, t } = useInterfaceLanguage();
  const current = fieldOf(sort);
  return (
    // The table scrolls inside its own box on a narrow screen, so the page never does.
    <div className="overflow-x-auto rounded-md border">
      <table className="w-full min-w-[62rem] text-sm">
        <caption className="sr-only">{t("taskList.title")}</caption>
        <thead className="bg-muted/50 text-left text-muted-foreground">
          <tr>
            {COLUMNS.map((column) => {
              const sortField = column.sort;
              const sorted = sortField !== undefined && sortField === current.field;
              const Arrow = current.descending ? ArrowDownIcon : ArrowUpIcon;
              const name = t(column.name);
              return (
                <th
                  key={column.name}
                  scope="col"
                  className="px-3 py-2 font-medium whitespace-nowrap"
                  aria-sort={sorted ? (current.descending ? "descending" : "ascending") : undefined}
                >
                  {sortField === undefined ? (
                    name
                  ) : (
                    <button
                      type="button"
                      aria-label={t("taskList.sortBy", { column: name })}
                      className="inline-flex items-center gap-1 rounded-sm font-medium outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
                      onClick={() => {
                        onSort(nextSort(sort, column, sortField));
                      }}
                    >
                      {name}
                      {sorted && <Arrow aria-hidden="true" className="size-3" />}
                    </button>
                  )}
                </th>
              );
            })}
          </tr>
        </thead>
        <tbody>
          {items.map((item) => {
            const done = item.column?.category === "done";
            const updated = new Date(item.updatedAt);
            return (
              <tr key={item.id} className="border-t">
                <td className="px-3 py-2 font-mono text-xs whitespace-nowrap">
                  <Link
                    href={taskHref(item.key)}
                    className="rounded-sm underline-offset-4 outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    {item.key}
                  </Link>
                </td>
                <td className="px-3 py-2 break-words">{item.title}</td>
                <td className="px-3 py-2 whitespace-nowrap">{t(TYPE_KEYS[item.type])}</td>
                <td className="px-3 py-2">{item.column?.name ?? t("taskList.backlog")}</td>
                <td className="px-3 py-2">{item.sprint?.name ?? ""}</td>
                <td className="px-3 py-2 whitespace-nowrap">{t(PRIORITY_KEYS[item.priority])}</td>
                <td className="px-3 py-2">
                  <Assignee item={item} />
                </td>
                <td className="px-3 py-2 whitespace-nowrap">
                  <DueDateText
                    dueDate={item.dueDate}
                    overdue={isOverdue(item.dueDate, done, today)}
                  />
                </td>
                <td className="px-3 py-2 text-right whitespace-nowrap tabular-nums">
                  {item.storyPoints === null ? "" : formatPoints(language, item.storyPoints)}
                </td>
                <td className="px-3 py-2 whitespace-nowrap">
                  <time dateTime={item.updatedAt} title={formatTimestamp(language, updated)}>
                    {formatRelativeTime(language, updated, now)}
                  </time>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
