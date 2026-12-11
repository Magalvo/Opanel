// The backlog's live sync (WT-18, WS-163): its state and its own placement of rows, on the
// core it shares with the board, with no React. It takes commands and publishes snapshots;
// `useBacklog` is its adapter.
import { withLabels } from "@/components/board/live";
import {
  createLiveSync,
  type LivePage,
  type LivePort,
  type LiveSnapshot,
  type LiveSync,
  summaryOf,
} from "@/components/live-sync/live-sync";
import {
  createOpenSprints,
  NO_OPEN_SPRINTS,
  type OpenSprintsCommands,
  type OpenSprintsView,
} from "@/components/live-sync/open-sprints";
import { isNewer } from "@/components/live-sync/version";
import type { Column } from "@/lib/schemas/columns";
import type { Sprint } from "@/lib/schemas/sprints";
import type { MoveTaskRequest, Task, TaskSummary } from "@/lib/schemas/tasks";

import { backlogMoveRequest, reorder } from "./moves";

export type { LivePhase as BacklogPhase } from "@/components/live-sync/live-sync";

type Rows = readonly TaskSummary[];

/** The calls the backlog makes to the API: the core's, its columns and its tasks. */
export interface BacklogPort extends LivePort {
  columns(): Promise<Column[]>;
  /** Every task of the backlog, in its order. */
  backlog(): Promise<TaskSummary[]>;
  /** The active and planned sprints (WS-205). */
  openSprints(): Promise<Sprint[]>;
}

/** What the backlog's page shows. */
export interface BacklogSnapshot extends LiveSnapshot {
  readonly columns: Column[];
  readonly tasks: Rows;
  /** The task being moved to the board, whose row is disabled meanwhile. */
  readonly sending: string | null;
  /** The open sprints, a part of the backlog's Live sync (WS-205). */
  readonly sprints: OpenSprintsView;
}

export interface BacklogSync extends LiveSync<BacklogSnapshot> {
  /** The open sprints; `setEnabled` says whether the project has sprints. */
  sprints: OpenSprintsCommands;
  added: (task: Task) => void;
  /** Moves a row to `index` of the backlog: shown at once, then saved (WS-109 section 3). */
  drop: (taskId: string, index: number) => Promise<void>;
  /** Moves a row: `after` is the backlog as the move leaves it, shown at once. */
  place: (taskId: string, after: Rows, request: MoveTaskRequest) => Promise<void>;
  /** Moves a task to the end of the first column; answers whether it moved. */
  moveToBoard: (taskId: string) => Promise<boolean>;
}

type BacklogState = Pick<BacklogSnapshot, "columns" | "tasks" | "sending" | "sprints">;

/** The version of the row, or null when the backlog does not hold the task. */
function heldVersion(tasks: Rows, taskId: string): number | null {
  return tasks.find((task) => task.id === taskId)?.version ?? null;
}

/** The backlog without that row; the same backlog when it is not there. */
function removeRow(tasks: Rows, taskId: string): Rows {
  return tasks.some((task) => task.id === taskId)
    ? tasks.filter((task) => task.id !== taskId)
    : tasks;
}

/** The row replaced where it is; the same backlog when it is not there. */
function replaceRow(tasks: Rows, task: TaskSummary): Rows {
  return tasks.some((item) => item.id === task.id)
    ? tasks.map((item) => (item.id === task.id ? task : item))
    : tasks;
}

/**
 * The backlog's state and its live sync (WS-109 section 6, WS-163): loads the columns and
 * every backlog task, adds created tasks, reorders rows optimistically and moves a task to
 * the board. After a failed move the whole backlog is loaded again, so it never shows what
 * the server does not hold.
 *
 * The hold, the loads, the task reads and the version rule are the shared core's, as on
 * the board. The backlog places a task its own way: out of it when it is on the board,
 * replaced in its row when its order cannot have changed, and the backlog loaded again
 * when it arrived or its order may have changed.
 */
export function createBacklogSync({
  port,
  ...page
}: { port: BacklogPort } & LivePage): BacklogSync {
  // The open sprints, read with the backlog and under its hold (WS-205).
  const openSprints = createOpenSprints({
    read: () => port.openSprints(),
    current: () => core.state().sprints,
    show: (view) => {
      core.publish({}, { sprints: view });
    },
    reloadView: () => void core.reload(),
  });

  const { core, sync, part } = createLiveSync<
    BacklogState,
    Pick<BacklogState, "columns" | "tasks">
  >({
    port,
    page,
    noun: "backlog",
    initial: { columns: [], tasks: [], sending: null, sprints: NO_OPEN_SPRINTS },
    part: openSprints.reader,
    view: (live) => ({
      fetch: async () => {
        const [columns, tasks] = await Promise.all([port.columns(), port.backlog()]);
        return { columns, tasks };
      },
      loaded: (loaded) => {
        live.publish({ phase: "ready" }, loaded);
      },
      heldVersion: (taskId) => heldVersion(rows(), taskId),
      placeTask: async (task, ordered) => {
        // On the board (WS-101 section 7).
        if (task.columnId !== null) {
          setRows(removeRow(rows(), task.id));
          return;
        }
        if (holds(task.id) && !ordered) {
          setRows(replaceRow(rows(), task));
          return;
        }
        // It arrived, or its order may have changed (section 6).
        await live.reload();
      },
      remove: (taskId) => {
        setRows(removeRow(rows(), taskId));
      },
      withProgress: (task) => {
        setRows(
          rows().map((row) =>
            row.id === task.id && row.version === task.version
              ? { ...row, subtasks: task.subtasks }
              : row,
          ),
        );
      },
      withLabels: (labels) => {
        setRows(withLabels({ backlog: rows() }, labels).backlog ?? rows());
      },
      // A task the backlog holds, or one now in it: moved into it, it went to its end
      // (WS-101 section 4), so the backlog loads again.
      shows: (task) => holds(task.id) || task.columnId === null,
      // The columns only, for "Move to board" (section 6).
      columnChanged: () => void refreshColumns(),
      columnChangeLoads: false,
      flushStale: () => undefined,
    }),
  });

  function rows(): Rows {
    return core.state().tasks;
  }

  /** Whether the backlog shows the task. */
  function holds(taskId: string): boolean {
    return heldVersion(rows(), taskId) !== null;
  }

  function setRows(tasks: Rows) {
    core.publish({}, { tasks });
  }

  /** Reads the columns again, for "Move to board" (section 6). */
  async function refreshColumns() {
    try {
      const columns = await port.columns();
      if (core.isAttached()) core.publish({}, { columns });
    } catch {
      // The next column event, or a reload, brings them.
    }
  }

  /**
   * Shows a task the API created at the end of the backlog. Its event may have put it there
   * first: then it is replaced only by a newer version (WS-082).
   */
  function added(task: Task) {
    const before = rows();
    const version = heldVersion(before, task.id);
    if (version !== null) {
      if (isNewer(version, task.version)) setRows(replaceRow(before, summaryOf(task)));
      return;
    }
    if (task.columnId !== null) return;
    setRows([...before, summaryOf(task)]);
  }

  async function place(taskId: string, after: Rows, request: MoveTaskRequest) {
    const key = rows().find((task) => task.id === taskId)?.key ?? "";
    await core.move(taskId, request, {
      key,
      start: () => {
        core.publish({ moving: true }, { tasks: after });
      },
      moved: (moved) => {
        setRows(moved.columnId === null ? replaceRow(rows(), moved) : removeRow(rows(), taskId));
      },
    });
  }

  async function drop(taskId: string, index: number) {
    const before = rows();
    const after = reorder(before, taskId, index);
    const request = backlogMoveRequest(before, after, taskId);
    if (request === null) return;
    await place(taskId, after, request);
  }

  /**
   * Moves a task to the end of the first column (section 4). Not optimistic: the row stays,
   * disabled, until the move is saved.
   */
  async function moveToBoard(taskId: string): Promise<boolean> {
    const task = rows().find((item) => item.id === taskId);
    const first = core.state().columns[0];
    if (task === undefined || first === undefined) return false;
    return core.move(
      taskId,
      { columnId: first.id, version: task.version },
      {
        key: task.key,
        start: () => {
          core.publish({ moving: true }, { sending: taskId });
        },
        moved: () => {
          setRows(removeRow(rows(), taskId));
          core.announce(core.t()("backlog.movedToColumn", { key: task.key, column: first.name }));
        },
        end: { sending: null },
      },
    );
  }

  return {
    ...sync,
    added,
    drop,
    place,
    moveToBoard,
    sprints: {
      ...openSprints.commands(part),
      setEnabled: (on) => {
        part.setEnabled(on);
      },
    },
  };
}
