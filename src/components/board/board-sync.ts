// The board's live sync (WT-18, WS-162): its state and its own rules of doc 0002 section 9,
// on the core it shares with the backlog (WS-163), with no React. It takes commands and
// publishes snapshots; `useBoard` is its adapter.
import {
  createLiveSync,
  type LivePage,
  type LivePhase,
  type LivePort,
  type LiveSnapshot,
  type LiveSync,
  summaryOf,
} from "@/components/live-sync/live-sync";
import type { Column } from "@/lib/schemas/columns";
import type { Task, TaskSummary } from "@/lib/schemas/tasks";

import {
  heldVersion,
  isNewer,
  removeTask,
  replaceColumn,
  replaceInPlace,
  withLabels,
  withProgress,
} from "./live";
import { applyDrop, type Board, groupByColumn, moveRequest, placeOf } from "./moves";

export { MAX_HELD } from "@/components/live-sync/live-sync";

export type BoardPhase = LivePhase;

/** The six calls the board makes to the API (WT-18 decision 3). */
export interface BoardPort extends LivePort {
  columns(): Promise<Column[]>;
  allTasks(): Promise<TaskSummary[]>;
  columnTasks(columnId: string): Promise<TaskSummary[]>;
}

/** What the board's page shows. */
export interface BoardSnapshot extends LiveSnapshot {
  readonly columns: Column[];
  readonly board: Board;
}

/** What the board tells its page: why a move failed, and that the project is archived. */
export type BoardPage = LivePage;

export interface BoardSync extends LiveSync<BoardSnapshot> {
  drop: (taskId: string, columnId: string, index: number) => Promise<void>;
  added: (task: Task) => void;
}

type BoardState = Pick<BoardSnapshot, "columns" | "board">;

/**
 * The board's state and its live sync (WS-037, WS-048, WS-082, WS-113, WS-123, WS-162):
 * loads the columns and every task, adds created tasks, moves cards optimistically, and
 * applies other people's changes and the task page's. After a failed move the whole board
 * is loaded again, so it never shows what the server does not hold.
 *
 * The hold, the loads, the task reads and the version rule are the shared core's; the
 * board adds its column reads, each applied only when no newer change overtook it.
 */
export function createBoardSync({ port, ...page }: { port: BoardPort } & BoardPage): BoardSync {
  // Each column's epoch, one more for every change to it, and the column reads running,
  // with the tasks that asked for each and their versions (WS-123 section 3).
  const epochs = new Map<string, number>();
  const columnReads = new Map<string, { again: boolean; triggers: Map<string, number> }>();
  // Column reads that came back during a drag or a move: read again once it ends (section 4).
  const staleColumns = new Map<string, Map<string, number>>();

  const { core, sync } = createLiveSync<BoardState, BoardState>({
    port,
    page,
    noun: "board",
    initial: { columns: [], board: {} },
    view: (live) => ({
      fetch: async () => {
        const [columns, tasks] = await Promise.all([port.columns(), port.allTasks()]);
        return { columns, board: groupByColumn(columns, tasks) };
      },
      loaded: ({ columns, board }) => {
        setBoard(board, { phase: "ready" }, { columns });
      },
      heldVersion: (taskId) => heldVersion(current(), taskId),
      placeTask: (task, ordered) => placeTask(task, { ordered }),
      remove: (taskId) => {
        setBoard(removeTask(current(), taskId));
      },
      withProgress: (task) => {
        setBoard(withProgress(current(), task));
      },
      withLabels: (labels) => {
        setBoard(withLabels(current(), labels));
      },
      // A task the board does not show is left to its stream event.
      shows: (task) => placeOf(current(), task.id) !== null,
      columnChanged: () => void live.reload(),
      columnChangeLoads: true,
      flushStale: (whole) => {
        const columns = [...staleColumns];
        staleColumns.clear();
        if (whole) return;
        for (const [columnId, triggers] of columns) {
          void readColumn(columnId, triggers).catch(() => live.reload());
        }
      },
    }),
  });

  function current(): Board {
    return core.state().board;
  }

  /** Every change to the board passes here, so each changed column's epoch moves on. */
  function setBoard(
    next: Board,
    base: Partial<LiveSnapshot> = {},
    state: Partial<BoardState> = {},
  ) {
    const before = current();
    for (const [columnId, tasks] of Object.entries(next)) {
      if (before[columnId] !== tasks) epochs.set(columnId, (epochs.get(columnId) ?? 0) + 1);
    }
    core.publish(base, { ...state, board: next });
  }

  /**
   * Reads a column again and shows it (WS-123 section 3): one read per column at a time, one
   * more if asked for meanwhile. A read that a change to the column or a load overtook is
   * read again; one that returns during a drag or a move (other than the board's own move)
   * waits for it to end. Applied, it takes the tasks that asked for it out of other columns,
   * unless the board holds a newer version of them there.
   */
  async function readColumn(columnId: string, triggers: ReadonlyMap<string, number>, own = false) {
    const running = columnReads.get(columnId);
    if (running !== undefined) {
      running.again = true;
      for (const [id, version] of triggers) running.triggers.set(id, version);
      return;
    }
    const state = { again: false, triggers: new Map(triggers) };
    columnReads.set(columnId, state);
    const askedAgainOf = () => state.again;
    try {
      for (;;) {
        state.again = false;
        const epoch = epochs.get(columnId) ?? 0;
        const generation = core.generation();
        const tasks = await port.columnTasks(columnId);
        if (!core.isAttached()) return;
        if (!own && core.isHeld()) {
          const stale = staleColumns.get(columnId) ?? new Map<string, number>();
          for (const [id, version] of state.triggers) stale.set(id, version);
          staleColumns.set(columnId, stale);
          return;
        }
        const overtaken =
          epoch !== (epochs.get(columnId) ?? 0) || generation !== core.generation();
        if (overtaken || askedAgainOf()) continue;
        let next = current();
        for (const [id, version] of state.triggers) {
          const heldNow = heldVersion(next, id);
          if (heldNow !== null && heldNow <= version) next = removeTask(next, id);
        }
        setBoard(replaceColumn(next, columnId, tasks));
        return;
      }
    } finally {
      columnReads.delete(columnId);
    }
  }

  /**
   * Shows a task newer than the card in the column its `columnId` names: in place when it
   * is there and its order cannot have changed, otherwise taken out of wherever it is and
   * that column read again (WS-048 section 4, WS-082, WS-113). `ordered` is for another
   * person's move, which may have reordered the column; the board's own move is already in
   * its place, and `own` lets its column read land while the move is still held (WS-123
   * section 3).
   */
  async function placeTask(
    task: TaskSummary,
    { ordered = false, own = false }: { ordered?: boolean; own?: boolean } = {},
  ) {
    // A task in the backlog is not on the board (WS-101 section 7).
    const columnId = task.columnId;
    if (columnId === null) {
      setBoard(removeTask(current(), task.id));
      return;
    }
    const inPlace = ordered ? null : replaceInPlace(current(), task);
    if (inPlace !== null) {
      setBoard(inPlace);
      return;
    }
    await readColumn(columnId, new Map([[task.id, task.version]]), own);
  }

  /**
   * Shows a task the API created at the end of its column. Its event may have put it on
   * the board first: then it is replaced only by a newer version (WS-082).
   */
  function added(task: Task) {
    const before = current();
    const summary = summaryOf(task);
    if (placeOf(before, task.id) !== null) {
      if (!isNewer(heldVersion(before, task.id), task.version)) return;
      const inPlace = replaceInPlace(before, summary);
      if (inPlace !== null) setBoard(inPlace);
      return;
    }
    // A task created in the backlog does not go on the board (WS-101 section 7).
    const columnId = task.columnId;
    if (columnId === null) return;
    setBoard({ ...before, [columnId]: [...(before[columnId] ?? []), summary] });
  }

  /** Moves a card to `index` of a column: shown at once, then saved. */
  async function drop(taskId: string, columnId: string, index: number) {
    const before = current();
    const after = applyDrop(before, taskId, columnId, index);
    const request = moveRequest(before, after, taskId);
    const from = placeOf(before, taskId);
    const key = from === null ? "" : (before[from.columnId]?.[from.index]?.key ?? "");
    if (request === null) return;
    await core.move(taskId, request, {
      key,
      start: () => {
        setBoard(after, { moving: true });
      },
      // In its own column, whatever the board did meanwhile (WS-082).
      moved: async (moved) => {
        if (isNewer(heldVersion(current(), moved.id), moved.version)) {
          await placeTask(moved, { own: true });
        }
      },
    });
  }

  return { ...sync, drop, added };
}
