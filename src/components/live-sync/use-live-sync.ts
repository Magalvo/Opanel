"use client";

import { useEffect, useState, useSyncExternalStore } from "react";

import { useInterfaceLanguage } from "@/components/interface-language";
import { useProjectEventListener } from "@/components/projects/project-events";
import { onTaskEvents } from "@/components/task/events";

import type { LivePage, LiveSync } from "./live-sync";

/** How long the first load waits for the events stream to open (WS-048 section 3). */
export const FALLBACK_MS = 3_000;

/**
 * The wiring a view's live-sync module needs in React (WS-162, WS-163), and nothing of its
 * rules: one module per project, its snapshot, the page's event stream, the task page's
 * events and the two timers that start the first load.
 */
export function useLiveSync<Snapshot, Sync extends LiveSync<Snapshot>>({
  projectKey,
  make,
  announce,
  onArchived,
  fallbackMs = FALLBACK_MS,
}: {
  projectKey: string;
  /** Makes the module for a project; its page handlers are set before it can call them. */
  make: (projectKey: string) => Sync;
  fallbackMs?: number;
} & LivePage) {
  // One module per project, kept in state (a memo may be dropped); the page's handlers
  // reach it from an effect, before anything it does can call them.
  const { t } = useInterfaceLanguage();
  const [made, setMade] = useState(() => ({ projectKey, sync: make(projectKey) }));
  let sync = made.sync;
  if (made.projectKey !== projectKey) {
    const next = { projectKey, sync: make(projectKey) };
    setMade(next);
    sync = next.sync;
  }
  useEffect(() => {
    sync.setPage({ announce, onArchived, t });
  }, [sync, announce, onArchived, t]);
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
  // when it is already open as the view mounts; a reconnect, or an open after the fallback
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

  // Changes made in the task detail, over the view (WS-038 section 4), on the event path.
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

  return { sync, snapshot, live };
}
