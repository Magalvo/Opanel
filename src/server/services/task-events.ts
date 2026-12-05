import type { TaskHistoryField } from "@/lib/schemas/task-fields";
import type { Actor } from "@/server/auth/actor";
import type { Database } from "@/server/db/client";
import { taskEvents } from "@/server/db/schema";

export type TaskEventType =
  | "created"
  | "field_changed"
  | "moved"
  | "deleted"
  | "restored"
  | "commented"
  | "reported_again"
  | "linked"
  | "unlinked";

export interface TaskEvent {
  taskId: string;
  /** Who acted. `null` means "no authenticated actor" and must be written out. */
  actor: Actor | null;
  type: TaskEventType;
  /** The changed field, for `field_changed`: one of the catalogue's (WS-167). */
  field?: TaskHistoryField;
  oldValue?: unknown;
  newValue?: unknown;
}

/**
 * Records events of tasks' history in one insert (canonical doc 0003 section 9, WS-030):
 * the one writer of the history (WS-167). Call it with the transaction that makes the
 * change, so the change and its events commit or roll back together. The table is
 * append-only; the events are recorded in the order given.
 */
export async function recordTaskEvents(
  executor: Pick<Database, "insert">,
  events: readonly TaskEvent[],
): Promise<void> {
  if (events.length === 0) return;
  await executor.insert(taskEvents).values(
    events.map((event) => ({
      taskId: event.taskId,
      actorAccountId: event.actor?.accountId ?? null,
      type: event.type,
      field: event.field ?? null,
      oldValue: event.oldValue ?? null,
      newValue: event.newValue ?? null,
    })),
  );
}

/** Records one event of a task's history, as `recordTaskEvents`. */
export async function recordTaskEvent(
  executor: Pick<Database, "insert">,
  event: TaskEvent,
): Promise<void> {
  await recordTaskEvents(executor, [event]);
}

/** A task's column and sprint, before or after a write. */
export interface TaskPlace {
  columnId: string | null;
  sprintId: string | null;
}

/**
 * The entries of a write that changes a task's place: `moved` when its column changes, then
 * `field_changed` on `sprintId` when its sprint does (canonical doc 0003 section 9). Pure.
 */
export function placeChangeEvents(
  actor: Actor | null,
  taskId: string,
  before: TaskPlace,
  after: TaskPlace,
): TaskEvent[] {
  return [
    ...(before.columnId === after.columnId
      ? []
      : [
          {
            taskId,
            actor,
            type: "moved" as const,
            oldValue: { columnId: before.columnId },
            newValue: { columnId: after.columnId },
          },
        ]),
    ...(before.sprintId === after.sprintId
      ? []
      : [
          {
            taskId,
            actor,
            type: "field_changed" as const,
            field: "sprintId" as const,
            oldValue: before.sprintId,
            newValue: after.sprintId,
          },
        ]),
  ];
}
