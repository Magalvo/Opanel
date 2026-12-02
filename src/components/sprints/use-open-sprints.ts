"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";

import { useProjectEventListener } from "@/components/projects/project-events";
import type { ProjectEvent } from "@/lib/schemas/events";
import type { Sprint } from "@/lib/schemas/sprints";

import { listOpenSprints } from "./api";
import { activeSprintOf, plannedSprintsOf } from "./sections";

export type SprintsPhase = "loading" | "error" | "ready";

/** How long the first read waits for the events stream to open (WS-048 section 3). */
const FALLBACK_MS = 3_000;

/** At most one read a second after task and column events (WS-148 question 1). */
const REFRESH_MS = 1_000;

/** What the sprints are read with, all of it dropped when sprints are turned off. */
interface Reader {
  /** The sprints as shown. */
  sprints: Sprint[];
  /** A read has started, and one has succeeded. */
  started: boolean;
  loaded: boolean;
  /** The read that runs; another is due when it ends: at once, or within the limit. */
  running: Promise<void> | null;
  again: boolean;
  due: boolean;
  timer: ReturnType<typeof setTimeout> | null;
  lastStart: number;
  /** One more for each read asked and each change made here, so they can be ordered. */
  clock: number;
  /** When this page last put or took out each sprint. */
  put: Map<string, number>;
  removed: Map<string, number>;
  /** The active sprint's id after the last read; `undefined` before the first one. */
  activeId: string | null | undefined;
  /** A drag holds the last answer, and whether a read failed after it. */
  held: boolean;
  answer: { sprints: Sprint[]; asked: number } | null;
  failed: boolean;
}

function newReader(): Reader {
  return {
    sprints: [],
    started: false,
    loaded: false,
    running: null,
    again: false,
    due: false,
    timer: null,
    lastStart: 0,
    clock: 0,
    put: new Map(),
    removed: new Map(),
    activeId: undefined,
    held: false,
    answer: null,
    failed: false,
  };
}

/**
 * The sprints after a read asked at `asked`: never an older version than the one shown, none
 * that this page took out since, and those it put since even if the read does not list them.
 */
function merged(reader: Reader, loaded: readonly Sprint[], asked: number): Sprint[] {
  const since = (changes: Map<string, number>, id: string) => (changes.get(id) ?? 0) > asked;
  const kept = loaded
    .filter((item) => !since(reader.removed, item.id))
    .map((item) => {
      const shown = reader.sprints.find((other) => other.id === item.id);
      return shown !== undefined && shown.version > item.version ? shown : item;
    });
  const missing = reader.sprints.filter(
    (item) => since(reader.put, item.id) && !loaded.some((other) => other.id === item.id),
  );
  return [...kept, ...missing];
}

/** Asks again once the read in progress, which a change made here overtook, has ended. */
function overtake(reader: Reader): void {
  if (reader.running !== null) reader.again = true;
}

/** Whether a task or a column changed, and with it the totals of a sprint. */
function changesTotals(event: ProjectEvent): boolean {
  return event.type.startsWith("task.") || event.type === "column.changed";
}

/**
 * The active and planned sprints of a project with sprints (WS-144 section 9, WS-148), for
 * the board and the backlog. Read first when the stream opens, or after `fallbackMs` without
 * it, then at every open, at once on `sprint.changed`, and at most once a second after the
 * events that change their totals. One read runs at a time, and one that a reason overtook
 * is followed by another. During a drag (`hold`) the answers wait for its end.
 *
 * `onActiveChanged` is called when a read finds another active sprint, or none, than the one
 * before: a start or a completion, which changes which tasks the page lists.
 */
export function useOpenSprints({
  projectKey,
  enabled,
  onActiveChanged,
  fallbackMs = FALLBACK_MS,
}: {
  projectKey: string;
  enabled: boolean;
  onActiveChanged: () => void;
  fallbackMs?: number;
}) {
  const [phase, setPhase] = useState<SprintsPhase>("loading");
  const [sprints, setSprints] = useState<Sprint[]>([]);
  // A read after the first one failed: what is shown may be old (section 5).
  const [stale, setStale] = useState(false);
  const reader = useRef<Reader>(newReader());
  // `refresh`, for the end of a read, which is declared before it.
  const askAgain = useRef<() => void>(() => undefined);
  const changed = useRef(onActiveChanged);
  useEffect(() => {
    changed.current = onActiveChanged;
  });

  // Turned on or off while the page is open: as if it had just opened.
  const [shownEnabled, setShownEnabled] = useState(enabled);
  if (shownEnabled !== enabled) {
    setShownEnabled(enabled);
    setPhase("loading");
    setSprints([]);
    setStale(false);
  }

  const show = useCallback((next: Sprint[]) => {
    reader.current.sprints = next;
    setSprints(next);
  }, []);

  /** Applies the last answer, and a failure after it, unless a drag holds them. */
  const settle = useCallback(() => {
    const state = reader.current;
    if (state.held) return;
    const { answer, failed } = state;
    state.answer = null;
    state.failed = false;
    if (answer !== null) {
      show(merged(state, answer.sprints, answer.asked));
      state.loaded = true;
      setPhase("ready");
      setStale(false);
      const active = activeSprintOf(state.sprints)?.id ?? null;
      const before = state.activeId;
      state.activeId = active;
      if (before !== undefined && before !== active) changed.current();
    }
    if (!failed) return;
    if (state.loaded) setStale(true);
    else setPhase("error");
  }, [show]);

  /** One read, with the reasons that arrive during it left for the next one. */
  const readOnce = useCallback(
    async (state: Reader) => {
      if (state.timer !== null) clearTimeout(state.timer);
      state.timer = null;
      state.started = true;
      state.again = false;
      state.due = false;
      state.lastStart = Date.now();
      const asked = ++state.clock;
      try {
        state.answer = { sprints: await listOpenSprints(projectKey), asked };
        state.failed = false;
      } catch {
        state.failed = true;
      }
      // Of a reader that was dropped meanwhile, nothing is left to apply.
      settle();
    },
    [projectKey, settle],
  );

  /** Reads the sprints now, or once more after the read that runs. */
  const reload = useCallback((): Promise<void> => {
    const state = reader.current;
    if (state.running !== null) {
      state.again = true;
      return state.running;
    }
    const run = async () => {
      do await readOnce(state);
      while (state === reader.current && state.again);
      state.running = null;
      if (state === reader.current && state.due) askAgain.current();
    };
    state.running = run();
    return state.running;
  }, [readOnce]);

  /** Asks for a read, at most one a second. */
  const refresh = useCallback(() => {
    const state = reader.current;
    if (state.running !== null) {
      state.due = true;
      return;
    }
    if (state.timer !== null) return;
    const wait = Math.max(0, state.lastStart + REFRESH_MS - Date.now());
    state.timer = setTimeout(() => void reload(), wait);
  }, [reload]);

  useEffect(() => {
    askAgain.current = refresh;
  }, [refresh]);

  /**
   * Shows a sprint this page created or changed, unless it holds as new a version. One it
   * does not hold may have been deleted or completed meanwhile, so it asks for a read.
   */
  const put = useCallback(
    (sprint: Sprint) => {
      const state = reader.current;
      overtake(state);
      const held = state.sprints.find((item) => item.id === sprint.id);
      if (state.removed.has(sprint.id)) return;
      if (held !== undefined && held.version >= sprint.version) return;
      if (sprint.state === "completed") {
        state.removed.set(sprint.id, ++state.clock);
        show(state.sprints.filter((item) => item.id !== sprint.id));
        return;
      }
      state.put.set(sprint.id, ++state.clock);
      show(
        held === undefined
          ? [...state.sprints, sprint]
          : state.sprints.map((item) => (item.id === sprint.id ? sprint : item)),
      );
      if (held === undefined && state.running === null) refresh();
    },
    [refresh, show],
  );

  /** Takes out a sprint this page deleted. */
  const remove = useCallback(
    (sprintId: string) => {
      const state = reader.current;
      overtake(state);
      state.removed.set(sprintId, ++state.clock);
      show(state.sprints.filter((item) => item.id !== sprintId));
    },
    [show],
  );

  /** Holds what is read while a task is dragged, so nothing shifts under it (section 6). */
  const hold = useCallback(
    (on: boolean) => {
      reader.current.held = on;
      if (!on) settle();
    },
    [settle],
  );

  // Before the passive effects, so a list that unmounts with the sprints has nothing to show.
  useLayoutEffect(() => {
    return () => {
      if (reader.current.timer !== null) clearTimeout(reader.current.timer);
      reader.current = newReader();
    };
  }, [enabled, projectKey]);

  const { opened } = useProjectEventListener({
    onEvent: (event) => {
      if (!enabled) return;
      if (event.type === "sprint.changed") void reload();
      else if (changesTotals(event)) refresh();
    },
    onReconnect: () => {
      if (enabled) void reload();
    },
  });

  // The first read: when the stream opens, or after `fallbackMs` without it. Started from
  // timers, as the board's loads are, so the effects set no state themselves.
  useEffect(() => {
    if (!enabled) return;
    const timer = setTimeout(() => {
      if (!reader.current.started) void reload();
    }, fallbackMs);
    return () => {
      clearTimeout(timer);
    };
  }, [enabled, fallbackMs, reload]);
  useEffect(() => {
    if (!enabled || !opened) return;
    const timer = setTimeout(() => void reload(), 0);
    return () => {
      clearTimeout(timer);
    };
  }, [enabled, opened, reload]);

  return {
    phase,
    sprints,
    active: activeSprintOf(sprints),
    planned: plannedSprintsOf(sprints),
    stale,
    reload,
    refresh,
    put,
    remove,
    hold,
  };
}
