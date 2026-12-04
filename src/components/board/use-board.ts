"use client";

import { useEffect, useState, useSyncExternalStore } from "react";

import { useProjectEventListener } from "@/components/projects/project-events";
import { onTaskEvents } from "@/components/task/events";

import { boardPort } from "./api";
import { createBoardSync } from "./board-sync";

export type { BoardPhase } from "./board-sync";

/** How long the first load waits for the events stream to open (WS-048 section 3). */
const FALLBACK_MS = 3_000;

function makeSync(projectKey: string) {
  return createBoardSync({
    port: boardPort(projectKey),
    announce: () => undefined,
    onArchived: () => undefined,
  });
}

/**
 * The board's state, live (WS-037, WS-048): the adapter of its live-sync module (WS-162),
 * which holds every rule. This hook only wires the module to React, the page's event
 * stream, the task page's events and the two timers that start the first load.
 */
export function useBoard({
  projectKey,
  announce,
  onArchived,
  fallbackMs = FALLBACK_MS,
}: {
  projectKey: string;
  announce: (message: string) => void;
  onArchived: () => void;
  fallbackMs?: number;
}) {
  // One module per project, kept in state (a memo may be dropped); the page's handlers
  // reach it from an effect, before anything it does can call them.
  const [made, setMade] = useState(() => ({ projectKey, sync: makeSync(projectKey) }));
  let sync = made.sync;
  if (made.projectKey !== projectKey) {
    const next = { projectKey, sync: makeSync(projectKey) };
    setMade(next);
    sync = next.sync;
  }
  useEffect(() => {
    sync.setPage({ announce, onArchived });
  }, [sync, announce, onArchived]);
  // Detached on unmount, so an answer that lands later changes nothing; strict mode
  // attaches it again.
  useEffect(() => {
    sync.attach();
    return () => {
      sync.detach();
    };
  }, [sync]);
  const snapshot = useSyncExternalStore(sync.subscribe, sync.getSnapshot, sync.getSnapshot);

  // The first load: when the stream opens, or after `fallbackMs` without it.
  useEffect(() => {
    const timer = setTimeout(() => {
      sync.fallback();
    }, fallbackMs);
    return () => {
      clearTimeout(timer);
    };
  }, [fallbackMs, sync]);

  // The page's stream (WS-049 section 2). Its first open starts the first load, at once
  // when it is already open as the board mounts; a reconnect, or an open after the fallback
  // load, reloads, since events may have been missed (doc 0002 section 4).
  const { status: live, opened } = useProjectEventListener({
    onEvent: (event) => {
      sync.event(event);
    },
    onReconnect: () => {
      sync.reconnected();
    },
  });
  useEffect(() => {
    if (!opened) return;
    // Started from a timer, like the fallback load, so the effect changes no state itself.
    const timer = setTimeout(() => {
      sync.opened();
    }, 0);
    return () => {
      clearTimeout(timer);
    };
  }, [opened, sync]);

  // Changes made in the task detail, over the board (WS-038 section 4), on the event path.
  useEffect(
    () =>
      onTaskEvents({
        changed: (task) => {
          sync.taskChanged(task);
        },
        deleted: (id) => {
          sync.taskDeleted(id);
        },
      }),
    [sync],
  );

  return {
    ...snapshot,
    live,
    reload: sync.reload,
    added: sync.added,
    drop: sync.drop,
    hold: sync.hold,
  };
}
