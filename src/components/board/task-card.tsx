"use client";

import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import {
  BookmarkIcon,
  BugIcon,
  CornerDownRightIcon,
  GaugeIcon,
  GripVerticalIcon,
  ListChecksIcon,
  RepeatIcon,
  SquareCheckIcon,
  UsersIcon,
} from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";

import { AccountAvatar } from "@/components/account-avatar";
import { useInterfaceLanguage } from "@/components/interface-language";
import { LabelChips } from "@/components/labels/label-chip";
import { SEVERITY_KEYS } from "@/components/task/bug-labels";
import { isOverdue } from "@/components/task/due-date";
import {
  DueDateText,
  formatPoints,
  PriorityIcon,
  storyPointsName,
} from "@/components/task/task-meta";
import { Badge } from "@/components/ui/badge";
import { useReducedMotion } from "@/hooks/use-reduced-motion";
import { useToday } from "@/hooks/use-today";
import type { MessageKey, T } from "@/lib/i18n";
import type { TaskSummary, TaskType } from "@/lib/schemas/tasks";
import { cn } from "@/lib/utils";

import { CardMenu } from "./card-menu";
import type { MenuMove } from "./moves";

export const TYPE_LABELS: Record<TaskType, string> = { task: "Task", bug: "Bug", story: "Story" };

/** Each type in the catalog (WS-182); `TYPE_LABELS` stays for the screens not yet moved. */
export const TYPE_KEYS: Record<TaskType, MessageKey> = {
  task: "taskMeta.type.task",
  bug: "taskMeta.type.bug",
  story: "taskMeta.type.story",
};

const TYPE_ICONS = { task: SquareCheckIcon, bug: BugIcon, story: BookmarkIcon } as const;

/** Each type's icon colour, so the type reads before its name (WS-155). */
const TYPE_COLOURS: Record<TaskType, string> = {
  task: "text-info-strong",
  bug: "text-destructive-strong",
  story: "text-success-strong",
};

function assigneeName(t: T, task: TaskSummary): string | null {
  if (task.assignee === null) return null;
  return task.assignee.active
    ? task.assignee.name
    : t("board.card.inactive", { name: task.assignee.name });
}

/** The task's own page: `/projects/OPA/tasks/OPA-12` (WS-038). */
export function taskHref(key: string) {
  const projectKey = key.slice(0, key.lastIndexOf("-"));
  return `/projects/${projectKey}/tasks/${key}` as const;
}

const CARD =
  "grid gap-1.5 rounded-lg border bg-card p-3 text-left text-sm text-card-foreground shadow-xs";

/**
 * The content of a card: key, title, priority (WS-110), type, a bug's severity and report
 * count (WS-091), assignee, team, due date (WS-110) and labels (WS-108). The title links to
 * the task (WS-038), except on the card that follows the pointer while dragging; `handle`
 * is the drag handle, beside the key. `done`: the card is in a `done` column, so it is
 * never overdue; a backlog task has no column and is never done.
 */
export function CardBody({
  task,
  linked = true,
  handle,
  done = false,
}: Readonly<{ task: TaskSummary; linked?: boolean; handle?: ReactNode; done?: boolean }>) {
  const { t } = useInterfaceLanguage();
  const Icon = TYPE_ICONS[task.type];
  const person = assigneeName(t, task);
  const today = useToday();
  return (
    <>
      <span className="flex items-center justify-between gap-2">
        <span className="font-mono text-xs text-muted-foreground">{task.key}</span>
        {handle}
      </span>
      {linked ? (
        <Link
          href={taskHref(task.key)}
          data-title
          // A link is natively draggable; the card's own drag must win.
          draggable={false}
          className="break-words underline-offset-4 outline-none hover:underline focus-visible:underline focus-visible:ring-3 focus-visible:ring-ring/50"
        >
          {task.title}
        </Link>
      ) : (
        <span data-title className="break-words">
          {task.title}
        </span>
      )}
      <span className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
        <PriorityIcon priority={task.priority} />
        <Badge variant="outline">
          <Icon aria-hidden="true" className={TYPE_COLOURS[task.type]} />
          {t(TYPE_KEYS[task.type])}
        </Badge>
        {task.severity !== null && (
          <Badge
            variant="outline"
            // Red text on the card's own background, for the card's look (WS-091, deviation
            // 1). The `destructive` badge passes contrast too since WS-129.
            className={cn(
              (task.severity === "high" || task.severity === "critical") &&
                "border-destructive/60 text-destructive",
            )}
          >
            <span className="sr-only">{t("taskMeta.severityLabel")}</span>
            {t(SEVERITY_KEYS[task.severity])}
          </Badge>
        )}
        {task.occurrences > 1 && (
          <span className="inline-flex items-center gap-1">
            <RepeatIcon aria-hidden="true" className="size-3 shrink-0" />
            {t("board.card.reports", { count: task.occurrences })}
          </span>
        )}
        {task.assignee !== null && person !== null && (
          <span className="inline-flex min-w-0 items-center gap-1">
            <AccountAvatar accountId={task.assignee.id} name={task.assignee.name} />
            <span className="break-words">{person}</span>
          </span>
        )}
        {task.assigneeTeam !== null && (
          <span className="inline-flex min-w-0 items-center gap-1">
            <UsersIcon aria-hidden="true" className="size-3 shrink-0" />
            <span className="break-words">{task.assigneeTeam.name}</span>
          </span>
        )}
        <DueDateText dueDate={task.dueDate} overdue={isOverdue(task.dueDate, done, today)} />
        {/* Story points, only when the task has some (WS-139 section 6, question 1). */}
        {task.storyPoints !== null && (
          <span
            role="img"
            aria-label={storyPointsName(t, task.storyPoints)}
            className="inline-flex items-center gap-1 tabular-nums"
          >
            <GaugeIcon aria-hidden="true" className="size-3 shrink-0" />
            <span aria-hidden="true">{formatPoints(task.storyPoints)}</span>
          </span>
        )}
        {/* A sub-task's parent and a parent's progress (WS-135 section 4). */}
        {task.parent !== null && (
          <span
            role="img"
            aria-label={t("board.card.subtaskOf", { key: task.parent.key })}
            className="inline-flex items-center gap-1 font-mono"
          >
            <CornerDownRightIcon aria-hidden="true" className="size-3 shrink-0" />
            <span aria-hidden="true">{task.parent.key}</span>
          </span>
        )}
        {task.subtasks !== null && (
          <span
            role="img"
            aria-label={t("board.card.subtasksDone", {
              done: task.subtasks.done,
              total: task.subtasks.total,
            })}
            className="inline-flex items-center gap-1"
          >
            <ListChecksIcon aria-hidden="true" className="size-3 shrink-0" />
            <span aria-hidden="true">{`${String(task.subtasks.done)}/${String(task.subtasks.total)}`}</span>
          </span>
        )}
      </span>
      <LabelChips labels={task.labels} />
    </>
  );
}

/** A card nobody can drag: for a Viewer and on an archived project. */
export function StaticCard({ task, done }: Readonly<{ task: TaskSummary; done: boolean }>) {
  return (
    <li>
      <div className={CARD}>
        <CardBody task={task} done={done} />
      </div>
    </li>
  );
}

/**
 * A card that can be dragged (WS-037 section 5): with the pointer or by touch from anywhere
 * on it, and by keyboard from its handle, which carries the drag attributes and the
 * instructions (WS-038 section 4). The title stays a link. Its menu makes the same moves
 * by clicks alone (WS-111 section 1). With reduced motion, cards do not slide into place
 * (WS-111 section 3).
 */
export function SortableCard({
  task,
  disabled,
  done,
  moves,
  onMove,
}: Readonly<{
  task: TaskSummary;
  disabled: boolean;
  done: boolean;
  moves: readonly MenuMove[];
  onMove: (move: MenuMove) => void;
}>) {
  const reducedMotion = useReducedMotion();
  const { t } = useInterfaceLanguage();
  const {
    attributes,
    listeners,
    setNodeRef,
    setActivatorNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({
    id: task.id,
    disabled: { draggable: disabled, droppable: false },
    ...(reducedMotion ? { transition: null } : {}),
  });

  const handle = (
    <button
      type="button"
      ref={setActivatorNodeRef}
      {...attributes}
      aria-label={t("board.card.move", { key: task.key, title: task.title })}
      data-task-id={task.id}
      className="-my-1 -mr-1 inline-flex size-7 shrink-0 cursor-grab items-center justify-center rounded-md text-muted-foreground outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50"
    >
      <GripVerticalIcon aria-hidden="true" className="size-4" />
    </button>
  );

  const controls = (
    <span className="flex items-center gap-1">
      <CardMenu
        taskId={task.id}
        taskKey={task.key}
        moves={moves}
        disabled={disabled}
        onMove={onMove}
      />
      {handle}
    </span>
  );

  return (
    <li>
      <div
        ref={setNodeRef}
        style={{ transform: CSS.Transform.toString(transform), transition }}
        {...listeners}
        className={cn(CARD, "cursor-grab touch-manipulation", isDragging && "opacity-50")}
      >
        <CardBody task={task} handle={controls} done={done} />
      </div>
    </li>
  );
}

/** The card shown under the pointer while it is dragged. */
export function OverlayCard({ task, done }: Readonly<{ task: TaskSummary; done: boolean }>) {
  return (
    <div className={cn(CARD, "cursor-grabbing shadow-lg")}>
      <CardBody task={task} linked={false} done={done} />
    </div>
  );
}
