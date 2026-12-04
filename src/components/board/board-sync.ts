// The board's live sync (WT-18, WS-162): its state and every rule of doc 0002 section 9, with
// no React. It takes commands and publishes snapshots; `useBoard` is its adapter.
import { sprintRuleSentence } from "@/components/sprints/messages";
import { ApiFailure } from "@/lib/api-client";
import type { Column } from "@/lib/schemas/columns";
import type { ProjectEvent } from "@/lib/schemas/events";
import type { Label } from "@/lib/schemas/labels";
import type { MoveTaskRequest, Task, TaskSummary } from "@/lib/schemas/tasks";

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

export type BoardPhase = "loading" | "error" | "ready";

/** The six calls the board makes to the API (WT-18 decision 3). */
export interface BoardPort {
  columns(): Promise<Column[]>;
  allTasks(): Promise<TaskSummary[]>;
  columnTasks(columnId: string): Promise<TaskSummary[]>;
  /** The full task; a failure is thrown as its `ApiFailure`, `404` when it is gone. */
  task(taskId: string): Promise<Task>;
  labels(): Promise<Label[]>;
  move(taskId: string, request: MoveTaskRequest): Promise<Task>;
}

/** What the board's page shows. */
export interface BoardSnapshot {
  readonly phase: BoardPhase;
  readonly reloading: boolean;
  readonly columns: Column[];
  readonly board: Board;
  readonly moving: boolean;
}

/** What the board tells its page: why a move failed, and that the project is archived. */
export interface BoardPage {
  announce: (message: string) => void;
  onArchived: () => void;
}

export interface BoardSync {
  getSnapshot: () => BoardSnapshot;
  subscribe: (listener: () => void) => () => void;
  /** The stream opened: loads the board. */
  opened: () => void;
  /** The first load's fallback timer fired: loads the board, unless a load started. */
  fallback: () => void;
  /** The stream reconnected, and events may have been missed: loads the board. */
  reconnected: () => void;
  event: (event: ProjectEvent) => void;
  /** A drag starts (`true`) or ends (`false`). */
  hold: (on: boolean) => void;
  drop: (taskId: string, columnId: string, index: number) => Promise<void>;
  added: (task: Task) => void;
  /** The task page saved or moved a task, as the API returned it. */
  taskChanged: (task: Task) => void;
  /** The task page deleted a task. */
  taskDeleted: (taskId: string) => void;
  reload: () => Promise<void>;
  /** The page's latest handlers. */
  setPage: (page: BoardPage) => void;
  attach: () => void;
  /** Answers that land once detached change nothing and ask nothing more. */
  detach: () => void;
}

/** Events held during a drag, a move or a load; past this, the board reloads instead. */
export const MAX_HELD = 200;

/** What waits for a drag, a move or a load to end: an event, or a change on the task page. */
type Held =
  | { kind: "event"; event: ProjectEvent }
  | { kind: "changed"; task: Task }
  | { kind: "deleted"; taskId: string };

function summaryOf(task: Task): TaskSummary {
  const { description: _description, ...summary } = task;
  return summary;
}

function moveFailure(failure: unknown, key: string): string {
  // A refusal of the sprint rules reads as on the task page (WS-144 section 9).
  const rule = sprintRuleSentence(failure);
  if (rule !== null) return rule;
  const code = failure instanceof ApiFailure ? failure.code : null;
  if (code === "version_conflict") return `Someone else changed ${key}. The board was refreshed.`;
  if (code === "project_archived") return "The project is archived.";
  if (failure instanceof ApiFailure && failure.status === 404) {
    return `${key} no longer exists. The board was refreshed.`;
  }
  return `Could not move ${key}. The board was refreshed.`;
}

/**
 * The board's state and its live sync (WS-037, WS-048, WS-082, WS-113, WS-123, WS-162):
 * loads the columns and every task, adds created tasks, moves cards optimistically, and
 * applies other people's changes and the task page's. After a failed move the whole board
 * is loaded again, so it never shows what the server does not hold.
 *
 * Events and task-page changes that arrive during a drag (`hold`), while a move is saved
 * or while the board loads wait until it is settled (the **hold**). Loads run one at a
 * time, only the latest applied, and none over a drag or a move: a reload asked for
 * during either waits until it ends.
 */
export function createBoardSync({ port, ...handlers }: { port: BoardPort } & BoardPage): BoardSync {
  let page: BoardPage = handlers;
  let snapshot: BoardSnapshot = {
    phase: "loading",
    reloading: false,
    columns: [],
    board: {},
    moving: false,
  };
  const listeners = new Set<() => void>();
  // Detached, an answer that lands changes nothing (read through `isAttached` after an
  // `await`, so the check is not narrowed away).
  const life = { attached: true };
  // What waits for a drag, a move or a load to end, whether too many arrived, and whether a
  // reload waits for the drag or the move to end (WS-082).
  const held = {
    dragging: false,
    moving: false,
    queue: [] as Held[],
    overflow: false,
    reload: false,
  };
  // The loads (WS-082): whether any has started, whether one runs, whether another was asked for meanwhile, the
  // generation whose result may be applied, and the running loop.
  const loader = {
    started: false,
    running: false,
    again: false,
    generation: 0,
    promise: null as Promise<void> | null,
  };
  // Tasks being fetched, and those to fetch again once that ends, with whether any of the
  // events that asked for it may have changed the task's order (WS-113).
  const fetching = new Set<string>();
  const again = new Map<string, boolean>();
  // Each column's epoch, one more for every change to it, and the column reads running,
  // with the tasks that asked for each and their versions (WS-123 section 3).
  const epochs = new Map<string, number>();
  const columnReads = new Map<string, { again: boolean; triggers: Map<string, number> }>();
  // Results that came back during a drag or a move: read again once it ends (section 4).
  const staleColumns = new Map<string, Map<string, number>>();
  const staleTasks = new Map<string, boolean>();

  function isAttached(): boolean {
    return life.attached;
  }

  /** Whether another load was asked for, read through a function after an `await`. */
  function askedAgain(): boolean {
    return loader.again;
  }

  /** Whether a drag or a move is in progress. */
  function isHeld(): boolean {
    return held.dragging || held.moving;
  }

  /** A new snapshot when something changed; the same one otherwise. */
  function publish(change: Partial<BoardSnapshot>) {
    const before: Partial<BoardSnapshot> = snapshot;
    const changed = (Object.keys(change) as (keyof BoardSnapshot)[]).some(
      (key) => change[key] !== before[key],
    );
    if (!changed) return;
    snapshot = { ...snapshot, ...change };
    if (!isAttached()) return;
    for (const listener of listeners) listener();
  }

  function current(): Board {
    return snapshot.board;
  }

  /** Every change to the board passes here, so each changed column's epoch moves on. */
  function setBoard(next: Board, change: Partial<BoardSnapshot> = {}) {
    const before = snapshot.board;
    for (const [columnId, tasks] of Object.entries(next)) {
      if (before[columnId] !== tasks) epochs.set(columnId, (epochs.get(columnId) ?? 0) + 1);
    }
    publish({ ...change, board: next });
  }

  async function fetchBoard() {
    const [columns, tasks] = await Promise.all([port.columns(), port.allTasks()]);
    return { columns, board: groupByColumn(columns, tasks) };
  }

  /**
   * Loads the whole board, one load at a time (WS-082). Asked for while one runs, it loads
   * once more after it, and only that last result (or error) is applied. A result whose
   * generation was superseded by a drag or a move is dropped. The current board stays shown
   * while it loads.
   */
  function load(): Promise<void> {
    loader.started = true;
    if (loader.running) {
      loader.again = true;
      return loader.promise ?? Promise.resolve();
    }
    loader.running = true;
    publish({ reloading: true });
    const run = async () => {
      try {
        do {
          loader.again = false;
          const generation = ++loader.generation;
          let loaded: Awaited<ReturnType<typeof fetchBoard>> | null = null;
          try {
            loaded = await fetchBoard();
          } catch {
            loaded = null;
          }
          if (!isAttached()) return;
          if (generation !== loader.generation || askedAgain()) continue;
          if (loaded === null) {
            publish({ phase: "error" });
          } else {
            setBoard(loaded.board, { columns: loaded.columns, phase: "ready" });
          }
        } while (askedAgain());
      } finally {
        loader.running = false;
        loader.promise = null;
        if (isAttached()) {
          publish({ reloading: held.reload });
          flush();
        }
      }
    };
    loader.promise = run();
    return loader.promise;
  }

  /** Loads the whole board again, once any drag or move has ended (WS-082). */
  function reload(): Promise<void> {
    if (isHeld()) {
      held.reload = true;
      publish({ reloading: true });
      return Promise.resolve();
    }
    return load();
  }

  /**
   * A drag or a move begins: a load in flight may predate it, so its result is dropped and
   * the board reloads once the drag or the move has ended (WS-082).
   */
  function supersede() {
    loader.generation++;
    if (loader.running) {
      loader.again = false;
      held.reload = true;
    }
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
        const generation = loader.generation;
        const tasks = await port.columnTasks(columnId);
        if (!isAttached()) return;
        if (!own && isHeld()) {
          const stale = staleColumns.get(columnId) ?? new Map<string, number>();
          for (const [id, version] of state.triggers) stale.set(id, version);
          staleColumns.set(columnId, stale);
          return;
        }
        const overtaken = epoch !== (epochs.get(columnId) ?? 0) || generation !== loader.generation;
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
   * Shows a task in the column its `columnId` names, unless the board holds as new a
   * version: in place when it is there and its order cannot have changed, otherwise taken
   * out of wherever it is and that column read again (WS-048 section 4, WS-082, WS-113).
   * `ordered` is for another person's move, which may have reordered the column; the
   * board's own move is already in its place, and `own` lets its column read land while
   * the move is still held (WS-123 section 3).
   */
  async function placeTask(
    task: TaskSummary,
    { ordered = false, own = false }: { ordered?: boolean; own?: boolean } = {},
  ) {
    if (!isNewer(heldVersion(current(), task.id), task.version)) return;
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

  /** The task as the API holds it now; `null` when it is deleted or gone. */
  async function readTask(taskId: string): Promise<TaskSummary | null> {
    try {
      const loaded = await port.task(taskId);
      return loaded.deletedAt === null ? summaryOf(loaded) : null;
    } catch (failure) {
      if (!(failure instanceof ApiFailure && failure.status === 404)) throw failure;
      return null;
    }
  }

  /** Reads a task again and puts it where it now is (WS-048 section 4). */
  async function refreshOnce(taskId: string, ordered: boolean) {
    const task = await readTask(taskId);
    if (!isAttached()) return;
    // Nothing changes under a drag or a move: fetched again once it ends (WS-123 section 4).
    if (isHeld()) {
      staleTasks.set(taskId, (staleTasks.get(taskId) ?? false) || ordered);
      return;
    }
    if (task === null) {
      setBoard(removeTask(current(), taskId));
      return;
    }
    // The version held: a progress read that came back during a hold, read again after it,
    // takes its progress as the first read would have (WS-162, owner on 2026-12-04).
    if (heldVersion(current(), taskId) === task.version) {
      setBoard(withProgress(current(), task));
      return;
    }
    await placeTask(task, { ordered });
  }

  /**
   * A parent's sub-tasks changed: its `task.updated` carries the version the board holds
   * (WS-133 section 7). Its progress is read and taken; a newer version is placed as any
   * other change is (WS-135 section 5).
   */
  async function refreshProgress(taskId: string) {
    let loaded: TaskSummary | null;
    try {
      loaded = await readTask(taskId);
    } catch {
      return;
    }
    if (loaded === null || !isAttached()) return;
    if (isHeld()) {
      staleTasks.set(taskId, staleTasks.get(taskId) ?? false);
      return;
    }
    if (heldVersion(current(), taskId) === loaded.version) {
      setBoard(withProgress(current(), loaded));
      return;
    }
    await placeTask(loaded);
  }

  /**
   * One fetch per task at a time; an event that arrives during it fetches once more after,
   * reading the column if any of those events may have changed the order (WS-113). A
   * failure other than `404` reloads the whole board.
   */
  async function refreshTask(taskId: string, ordered: boolean) {
    if (fetching.has(taskId)) {
      again.set(taskId, (again.get(taskId) ?? false) || ordered);
      return;
    }
    fetching.add(taskId);
    try {
      let next: boolean | undefined = ordered;
      while (next !== undefined) {
        await refreshOnce(taskId, next);
        next = again.get(taskId);
        again.delete(taskId);
      }
    } catch {
      if (isAttached()) await reload();
    } finally {
      fetching.delete(taskId);
      again.delete(taskId);
    }
  }

  /** Rewrites the cards' labels from the project's labels (WS-108 section 4). */
  async function refreshLabels() {
    try {
      const labels = await port.labels();
      if (isAttached()) setBoard(withLabels(current(), labels));
    } catch {
      // The next label event, or a reload, brings them.
    }
  }

  function applyEvent(event: ProjectEvent) {
    switch (event.type) {
      case "task.deleted":
        setBoard(removeTask(current(), event.entityId));
        return;
      case "task.created":
      case "task.restored":
      case "task.updated":
      case "task.moved": {
        const version = heldVersion(current(), event.entityId);
        if (isNewer(version, event.version)) {
          void refreshTask(event.entityId, event.type !== "task.updated");
        } else if (event.type === "task.updated" && version === event.version) {
          void refreshProgress(event.entityId);
        }
        return;
      }
      case "column.changed":
        void reload();
        return;
      // The frame reads the project again (WS-049 section 2).
      case "project.changed":
      case "comment.created":
      case "epic.changed":
      // The board reads its sprint again, and itself after a start or a completion
      // (WS-144 section 9), in `useOpenSprints`.
      case "sprint.changed":
        return;
      case "label.changed":
        void refreshLabels();
        return;
    }
  }

  /**
   * A change made on the task page, on the event path (WT-18 decision 5): the version rule,
   * then placed as an event's task read is, its new column read when it moved. A task the
   * board does not show is left to its stream event.
   */
  function applyChanged(task: Task) {
    if (placeOf(current(), task.id) === null) return;
    void placeTask(summaryOf(task)).catch(() => reload());
  }

  function apply(item: Held) {
    switch (item.kind) {
      case "event":
        applyEvent(item.event);
        return;
      case "changed":
        applyChanged(item.task);
        return;
      case "deleted":
        setBoard(removeTask(current(), item.taskId));
        return;
    }
  }

  /**
   * Applies what was held once no drag, move or load is in progress. A reload asked for
   * meanwhile, too many events or a column change loads the whole board instead.
   */
  function flush() {
    if (isHeld() || loader.running) return;
    const queue = held.queue;
    const whole =
      held.overflow ||
      held.reload ||
      queue.some((item) => item.kind === "event" && item.event.type === "column.changed");
    const columns = [...staleColumns];
    const tasks = [...staleTasks];
    held.queue = [];
    held.overflow = false;
    held.reload = false;
    staleColumns.clear();
    staleTasks.clear();
    if (whole) {
      void reload();
      return;
    }
    for (const item of queue) apply(item);
    // What came back during the drag or the move (WS-123 section 4).
    for (const [taskId, ordered] of tasks) void refreshTask(taskId, ordered);
    for (const [columnId, triggers] of columns) {
      void readColumn(columnId, triggers).catch(() => reload());
    }
  }

  /** An event or a task-page change: applied now, or held until it can be. */
  function receive(item: Held) {
    if (!isHeld()) {
      // A column change during a load asks for one more load; anything else waits for the
      // snapshot, and then meets it through the version rule (WS-082).
      const columnChange = item.kind === "event" && item.event.type === "column.changed";
      if (columnChange || !loader.running) {
        apply(item);
        return;
      }
    }
    if (held.overflow) return;
    if (held.queue.length >= MAX_HELD) {
      held.queue = [];
      held.overflow = true;
      return;
    }
    held.queue.push(item);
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

    supersede();
    setBoard(after, { moving: true });
    held.moving = true;
    try {
      const moved = summaryOf(await port.move(taskId, request));
      if (!isAttached()) return;
      try {
        // In its own column, whatever the board did meanwhile (WS-082).
        await placeTask(moved, { own: true });
      } catch {
        held.reload = true;
      }
    } catch (failure) {
      if (!isAttached()) return;
      // This move owns the hold: its reload lands before the announcement.
      await load();
      page.announce(moveFailure(failure, key));
      if (failure instanceof ApiFailure && failure.code === "project_archived") page.onArchived();
    } finally {
      held.moving = false;
      if (isAttached()) {
        publish({ moving: false });
        flush();
      }
    }
  }

  return {
    getSnapshot: () => snapshot,
    subscribe: (listener) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    opened: () => void reload(),
    fallback: () => {
      if (!loader.started) void reload();
    },
    reconnected: () => void reload(),
    event: (event) => {
      receive({ kind: "event", event });
    },
    hold: (on) => {
      if (on) supersede();
      held.dragging = on;
      if (!on) flush();
    },
    drop,
    added,
    taskChanged: (task) => {
      receive({ kind: "changed", task });
    },
    taskDeleted: (taskId) => {
      receive({ kind: "deleted", taskId });
    },
    reload,
    setPage: (next) => {
      page = next;
    },
    attach: () => {
      life.attached = true;
    },
    detach: () => {
      life.attached = false;
    },
  };
}
