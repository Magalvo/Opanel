"use client";

import { useId, useMemo, useState } from "react";

import type { Board } from "@/components/board/moves";
import { FieldHelp } from "@/components/field-help/field-help";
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

function plural(count: number, one: string, many: string): string {
  return `${String(count)} ${count === 1 ? one : many}`;
}

function keptText(kept: number): string {
  return kept === 1
    ? "1 unfinished sub-task stays with its done parent"
    : `${String(kept)} unfinished sub-tasks stay with their done parent`;
}

/** "Sprint 4 completed: 8 done, 3 moved to Sprint 5." with the sub-tasks the record kept. */
export function completedText(
  sprint: CompletedSprint,
  counts: CompletionCounts,
  target: string,
): string {
  const moved = counts.leaving > 0 ? `, ${String(counts.leaving)} moved to ${target}` : "";
  const kept =
    sprint.unfinishedSubtasksKept > 0 ? ` ${keptText(sprint.unfinishedSubtasksKept)}.` : "";
  return `${sprint.name} completed: ${String(counts.done)} done${moved}.${kept}`;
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
  const id = useId();
  const counts = useMemo(() => completionCounts(board, columns), [board, columns]);
  const [destination, setDestination] = useState<Pick<Sprint, "id" | "name"> | null>(
    planned[0] ?? null,
  );
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const plannedDestination = planned.find((item) => item.id === destination?.id);
  if (plannedDestination !== undefined && plannedDestination.name !== destination?.name) {
    setDestination(plannedDestination);
  }
  const unavailable = plannedDestination === undefined ? destination : null;
  const canSubmit = boardReady && !pending && !creating && unavailable === null;
  const alert =
    unavailable === null
      ? error
      : `${unavailable.name} can no longer take the work. Choose another place.`;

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
      onCompleted(completedText(answer, counts, plannedDestination?.name ?? "the backlog"));
      onClose();
    } catch (failure) {
      const code = failure instanceof ApiFailure ? failure.code : null;
      if (code === "sprint_not_active") {
        onClose();
        onNoLongerActive();
        return;
      }
      if (code === "version_conflict") {
        setError(`Someone else changed ${sprint.name}. Try again.`);
        onStale();
      } else if (failure instanceof ApiFailure && failure.status === 400) {
        setError("That sprint can no longer take the work. Choose another place.");
        onStale();
      } else if (code === "project_archived") {
        setError("The project is archived.");
      } else {
        setError(`Could not complete ${sprint.name}. Try again.`);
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
            <DialogTitle>{`Complete ${sprint.name}?`}</DialogTitle>
            <DialogDescription>
              Its progress is kept as it is now, as the sprint&apos;s record.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={(event) => void submit(event)} className="grid gap-4" noValidate>
            <ul className="grid list-disc gap-1 pl-5 text-sm">
              <li>
                {`${plural(counts.done, "done task stays", "done tasks stay")} as the sprint's record.`}
              </li>
              <li>
                {`${plural(counts.leaving, "unfinished task leaves", "unfinished tasks leave")} the board.`}
              </li>
              {counts.kept > 0 && <li>{`${keptText(counts.kept)}, as part of the record.`}</li>}
            </ul>
            <div className="grid gap-1.5">
              <div className="flex items-center gap-1">
                <label htmlFor={`${id}-target`} className="text-sm font-medium">
                  Move the unfinished work to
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
                    {`${unavailable.name} (no longer available)`}
                  </option>
                )}
                {planned.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.name}
                  </option>
                ))}
                <option value={BACKLOG}>Backlog (unscheduled)</option>
                <option value={NEW}>New sprint…</option>
              </select>
            </div>
            {alert !== null && (
              <p role="alert" className="text-sm text-destructive">
                {alert}
              </p>
            )}
            <DialogFooter>
              <Button type="submit" disabled={!canSubmit}>
                Complete sprint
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
