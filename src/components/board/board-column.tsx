"use client";

import { useDroppable } from "@dnd-kit/core";
import { SortableContext, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { ChevronUpIcon, PlusIcon } from "lucide-react";
import { type ReactNode, useEffect, useId, useRef, useState } from "react";

import { useInterfaceLanguage } from "@/components/interface-language";
import { CATEGORY_KEYS } from "@/components/projects/categories";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { Column } from "@/lib/schemas/columns";
import type { TaskSummary } from "@/lib/schemas/tasks";
import { cn } from "@/lib/utils";

import type { EarlierShown } from "./board-sync";
import { columnDroppableId, type MenuMove } from "./moves";
import { SortableCard, StaticCard } from "./task-card";

/** A column's category as a top accent and a dot; its badge names it in words (WS-155). */
const CATEGORY_ACCENTS: Record<Column["category"], { border: string; dot: string }> = {
  todo: { border: "border-t-muted-foreground/40", dot: "bg-muted-foreground/60" },
  in_progress: { border: "border-t-info", dot: "bg-info" },
  done: { border: "border-t-success", dot: "bg-success" },
};

/**
 * A Done column's earlier tasks not loaded (WS-200 section 5): `onShowEarlier` loads them
 * above the cards shown; `null` when every task is loaded.
 */
export type ShowEarlier = (() => Promise<EarlierShown>) | null;

/**
 * "Show earlier tasks" above a Done column's cards (WS-200 section 5). The focus stays on
 * it while earlier tasks are left, and moves to the first card's title when its click
 * showed the last of them.
 */
function EarlierButton({
  onShowEarlier,
  onLast,
}: Readonly<{ onShowEarlier: ShowEarlier; onLast: () => void }>) {
  const { t } = useInterfaceLanguage();
  if (onShowEarlier === null) return null;
  return (
    <Button
      variant="ghost"
      size="sm"
      className="justify-start"
      onClick={() => {
        void onShowEarlier().then((shown) => {
          if (shown === "all") onLast();
        });
      }}
    >
      <ChevronUpIcon aria-hidden="true" />
      {t("board.column.showEarlier")}
    </Button>
  );
}

function ColumnFrame({
  column,
  tasks,
  onAdd,
  onShowEarlier,
  children,
}: Readonly<{
  column: Column;
  tasks: readonly TaskSummary[];
  onAdd: ((opener: HTMLButtonElement) => void) | null;
  /** While earlier tasks are not loaded (WS-200), the count says so. */
  onShowEarlier: ShowEarlier;
  children: ReactNode;
}>) {
  const id = useId();
  const { t } = useInterfaceLanguage();
  const more = onShowEarlier !== null;
  const cards = useRef<HTMLDivElement>(null);
  // How many times the last earlier tasks were shown: each moves the focus to the first card.
  const [shownAll, setShownAll] = useState(0);
  useEffect(() => {
    if (shownAll === 0) return;
    cards.current?.querySelector<HTMLElement>("a[data-title]")?.focus();
  }, [shownAll]);
  return (
    <section
      aria-labelledby={`${id}-heading`}
      className={cn(
        "flex w-72 shrink-0 flex-col gap-2 rounded-xl border-t-2 bg-muted/50 p-2",
        CATEGORY_ACCENTS[column.category].border,
      )}
    >
      <header className="flex flex-wrap items-center gap-2 px-1">
        <span
          aria-hidden="true"
          data-category-dot
          className={cn("size-2 shrink-0 rounded-full", CATEGORY_ACCENTS[column.category].dot)}
        />
        <h2 id={`${id}-heading`} className="min-w-0 font-medium break-words">
          {column.name}
        </h2>
        <Badge variant="outline">{t(CATEGORY_KEYS[column.category])}</Badge>
        <span className="ml-auto text-xs text-muted-foreground">
          {more
            ? t("board.column.tasksMore", { count: tasks.length })
            : t("board.column.tasks", { count: tasks.length })}
        </span>
      </header>
      <EarlierButton
        onShowEarlier={onShowEarlier}
        onLast={() => {
          setShownAll((count) => count + 1);
        }}
      />
      <div ref={cards}>{children}</div>
      {onAdd !== null && (
        <Button
          variant="ghost"
          size="sm"
          className="justify-start"
          onClick={(event) => {
            onAdd(event.currentTarget);
          }}
        >
          <PlusIcon aria-hidden="true" />
          {t("board.column.add")}
        </Button>
      )}
    </section>
  );
}

function NoTasks({ filtered = false }: Readonly<{ filtered?: boolean }>) {
  const { t } = useInterfaceLanguage();
  return (
    <p className="px-1 py-2 text-sm text-muted-foreground">
      {t(filtered ? "board.column.noMatch" : "board.column.empty")}
    </p>
  );
}

/** A column nobody can change (WS-037 section 1). */
export function StaticColumn({
  column,
  tasks,
  filtered = false,
  onShowEarlier = null,
}: Readonly<{
  column: Column;
  tasks: readonly TaskSummary[];
  filtered?: boolean;
  onShowEarlier?: ShowEarlier;
}>) {
  return (
    <ColumnFrame column={column} tasks={tasks} onAdd={null} onShowEarlier={onShowEarlier}>
      {tasks.length === 0 ? (
        <NoTasks filtered={filtered} />
      ) : (
        <ul className="grid grid-cols-1 gap-2">
          {tasks.map((task) => (
            <StaticCard key={task.id} task={task} done={column.category === "done"} />
          ))}
        </ul>
      )}
    </ColumnFrame>
  );
}

/** A column whose cards can be dragged, and which accepts cards even when empty. */
export function SortableColumn({
  column,
  tasks,
  dragDisabled,
  onAdd,
  movesOf,
  onMove,
  filtered = false,
  onShowEarlier = null,
}: Readonly<{
  column: Column;
  tasks: readonly TaskSummary[];
  /** A filter hides some of the column's tasks (WS-120). */
  filtered?: boolean;
  onShowEarlier?: ShowEarlier;
  dragDisabled: boolean;
  onAdd: (opener: HTMLButtonElement) => void;
  /** The moves each card's menu offers (WS-111 section 2). */
  movesOf: (taskId: string) => readonly MenuMove[];
  onMove: (taskId: string, move: MenuMove) => void;
}>) {
  const { setNodeRef } = useDroppable({ id: columnDroppableId(column.id) });
  return (
    <ColumnFrame column={column} tasks={tasks} onAdd={onAdd} onShowEarlier={onShowEarlier}>
      <SortableContext
        id={column.id}
        items={tasks.map((task) => task.id)}
        strategy={verticalListSortingStrategy}
      >
        <div ref={setNodeRef} className="min-h-16">
          {tasks.length === 0 ? (
            <NoTasks filtered={filtered} />
          ) : (
            <ul className="grid grid-cols-1 gap-2">
              {tasks.map((task) => (
                <SortableCard
                  key={task.id}
                  task={task}
                  disabled={dragDisabled}
                  done={column.category === "done"}
                  moves={movesOf(task.id)}
                  onMove={(move) => {
                    onMove(task.id, move);
                  }}
                />
              ))}
            </ul>
          )}
        </div>
      </SortableContext>
    </ColumnFrame>
  );
}
