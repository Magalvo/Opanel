"use client";

import { useId, useMemo, useState } from "react";

import type { Board } from "@/components/board/moves";
import { FieldHelp } from "@/components/field-help/field-help";
import { useInterfaceLanguage } from "@/components/interface-language";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { ApiFailure, callApi } from "@/lib/api-client";
import { type MessageKey, type T, translatorFor } from "@/lib/i18n";
import { problemSentenceKey } from "@/lib/i18n/problem-sentence";
import type { Column } from "@/lib/schemas/columns";
import { type CompletedSprint, completeSprintContract, type Sprint } from "@/lib/schemas/sprints";

import { SprintDialog } from "./sprint-dialog";

/** What a completion does to the board's tasks (WS-142 section 5). */
export interface CompletionCounts {
  /** Done tasks of done families: they stay as the sprint's record. */
  done: number;
  /** Every task of a family that is not done: they leave the board. */
  leaving: number;
  /** Unfinished sub-tasks of a done parent: they stay with it, in the record. */
  kept: number;
}

/**
 * Counts the board's tasks by family, as the API completes them: a family is a task with no
 * parent on the board, with its sub-tasks, and it is done when that task is in a `done`
 * column. A done family stays; any other leaves whole.
 */
export function completionCounts(board: Board, columns: readonly Column[]): CompletionCounts {
  const doneColumns = new Set(
    columns.filter((column) => column.category === "done").map((column) => column.id),
  );
  const tasks = Object.values(board).flat();
  const ids = new Set(tasks.map((task) => task.id));
  const headOf = (task: (typeof tasks)[number]) =>
    task.parent !== null && ids.has(task.parent.id) ? task.parent.id : task.id;
  const doneHeads = new Set(
    tasks
      .filter((task) => headOf(task) === task.id && doneColumns.has(task.columnId ?? ""))
      .map((task) => task.id),
  );
  const counts: CompletionCounts = { done: 0, leaving: 0, kept: 0 };
  for (const task of tasks) {
    if (!doneHeads.has(headOf(task))) counts.leaving++;
    else if (doneColumns.has(task.columnId ?? "")) counts.done++;
    else counts.kept++;
  }
  return counts;
}

const english = translatorFor("en");

/**
 * "Sprint 4 completed: 8 done, 3 moved to Sprint 5." with the sub-tasks the record kept, in
 * `t`'s language, English without it (WI-188). `target` is `null` for the backlog.
 */
export function completedText(
  sprint: CompletedSprint,
  counts: CompletionCounts,
  target: string | null,
  t: T = english,
): string {
  const summary =
    counts.leaving > 0
      ? t("sprints.summary.moved", {
          name: sprint.name,
          done: counts.done,
          moved: counts.leaving,
          target: target ?? t("sprints.summary.toBacklog"),
        })
      : t("sprints.summary", { name: sprint.name, done: counts.done });
  const kept = sprint.unfinishedSubtasksKept;
  return kept > 0 ? `${summary} ${t("sprints.summary.kept", { count: kept })}` : summary;
}

/** An error of the dialog: a key, so it follows a switch of language, and its values. */
interface Failure {
  key: MessageKey;
  name?: string;
}

const BACKLOG = "backlog";
const NEW = "new";

/**
 * "Complete Sprint 4?" (WS-144 section 8): counts, from the board it is given, the done tasks
 * that stay as the record, the unfinished ones that leave, and the unfinished sub-tasks kept
 * with a done parent; then chooses where the unfinished work goes: the next planned sprint
 * by default, else the backlog (question 4), or a new sprint made first.
 */
export function CompleteSprintDialog({
  projectKey,
  sprint,
  board,
  columns,
  planned,
  boardReady,
  pending,
  setPending,
  onClose,
  onCompleted,
  onCreated,
  onNoLongerActive,
  onStale,
}: Readonly<{
  projectKey: string;
  sprint: Sprint;
  board: Board;
  columns: readonly Column[];
  planned: readonly Sprint[];
  boardReady: boolean;
  pending: boolean;
  setPending: (pending: boolean) => void;
  onClose: () => void;
  /** The sprint is completed: `message` says what happened. */
  onCompleted: (message: string) => void;
  /** A sprint was created with "New sprint…". */
  onCreated: (sprint: Sprint) => void;
  /** Someone else completed the sprint meanwhile. */
  onNoLongerActive: () => void;
  /** The sprint or the target changed meanwhile: the sprints are to be read again. */
  onStale: () => void;
}>) {
  const { t } = useInterfaceLanguage();
  const id = useId();
  const counts = useMemo(() => completionCounts(board, columns), [board, columns]);
  const [destination, setDestination] = useState<Pick<Sprint, "id" | "name"> | null>(
    planned[0] ?? null,
  );
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState<Failure | null>(null);
  const plannedDestination = planned.find((item) => item.id === destination?.id);
  if (plannedDestination !== undefined && plannedDestination.name !== destination?.name) {
    setDestination(plannedDestination);
  }
  const unavailable = plannedDestination === undefined ? destination : null;
  const canSubmit = boardReady && !pending && !creating && unavailable === null;
  const alert =
    unavailable === null
      ? error === null
        ? null
        : t(error.key, error.name === undefined ? undefined : { name: error.name })
      : t("sprints.complete.unavailable", { name: unavailable.name });

  async function submit(event: React.SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canSubmit) return;
    setError(null);
    setPending(true);
    try {
      const answer = await callApi(completeSprintContract, {
        params: { sprintId: sprint.id },
        body: {
          moveUnfinishedTo: destination?.id ?? null,
          version: sprint.version,
        },
      });
      onCompleted(completedText(answer, counts, plannedDestination?.name ?? null, t));
      onClose();
    } catch (failure) {
      const code = failure instanceof ApiFailure ? failure.code : null;
      if (code === "sprint_not_active") {
        onClose();
        onNoLongerActive();
        return;
      }
      setError({
        key: problemSentenceKey(failure, {
          fallback: "sprints.complete.failed",
          overrides: {
            version_conflict: "sprints.complete.conflict",
            invalid_request: "sprints.complete.targetGone",
          },
        }),
        name: sprint.name,
      });
      // What the dialog knows is stale: the sprint, or the sprint it moves the tasks to.
      if (
        code === "version_conflict" ||
        (failure instanceof ApiFailure && failure.status === 400)
      ) {
        onStale();
      }
    } finally {
      setPending(false);
    }
  }

  return (
    <>
      <Dialog
        open={!creating}
        onOpenChange={(open) => {
          if (!open && !pending) onClose();
        }}
      >
        <DialogContent
          showCloseButton={!pending}
          onCloseAutoFocus={(event) => {
            event.preventDefault();
          }}
        >
          <DialogHeader>
            <DialogTitle>{t("sprints.complete.title", { name: sprint.name })}</DialogTitle>
            <DialogDescription>{t("sprints.complete.hint")}</DialogDescription>
          </DialogHeader>
          <form onSubmit={(event) => void submit(event)} className="grid gap-4" noValidate>
            <ul className="grid list-disc gap-1 pl-5 text-sm">
              <li>{t("sprints.complete.done", { count: counts.done })}</li>
              <li>{t("sprints.complete.leaving", { count: counts.leaving })}</li>
              {counts.kept > 0 && <li>{t("sprints.complete.kept", { count: counts.kept })}</li>}
            </ul>
            <div className="grid gap-1.5">
              <div className="flex items-center gap-1">
                <label htmlFor={`${id}-target`} className="text-sm font-medium">
                  {t("sprints.complete.moveTo")}
                </label>
                <FieldHelp field="unfinishedWork" />
              </div>
              <select
                id={`${id}-target`}
                value={destination?.id ?? BACKLOG}
                disabled={pending}
                onChange={(event) => {
                  const value = event.target.value;
                  if (value === NEW) {
                    setCreating(true);
                    return;
                  }
                  const chosen = planned.find((item) => item.id === value);
                  if (value === BACKLOG || chosen !== undefined) setDestination(chosen ?? null);
                  setError(null);
                }}
                className="h-8 w-full rounded-lg border border-input bg-transparent px-2 text-base outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 md:text-sm dark:bg-input/30"
              >
                {unavailable !== null && (
                  <option value={unavailable.id} disabled>
                    {t("sprints.complete.unavailableOption", { name: unavailable.name })}
                  </option>
                )}
                {planned.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.name}
                  </option>
                ))}
                <option value={BACKLOG}>{t("sprints.complete.backlog")}</option>
                <option value={NEW}>{t("sprints.complete.newSprint")}</option>
              </select>
            </div>
            {alert !== null && (
              <p role="alert" className="text-sm text-destructive">
                {alert}
              </p>
            )}
            <DialogFooter>
              <Button type="submit" disabled={!canSubmit}>
                {t("board.sprint.complete")}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
      {creating && (
        <SprintDialog
          projectKey={projectKey}
          sprint={null}
          returnFocusTo={null}
          onOpenChange={(open) => {
            if (!open) setCreating(false);
          }}
          onSaved={(saved) => {
            setDestination(saved);
            onCreated(saved);
          }}
        />
      )}
    </>
  );
}
