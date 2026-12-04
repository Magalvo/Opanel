"use client";

import { useLiveSync } from "@/components/live-sync/use-live-sync";

import { backlogPort } from "./api";
import { type BacklogSnapshot, type BacklogSync, createBacklogSync } from "./backlog-sync";

export type { BacklogPhase } from "./backlog-sync";

function makeSync(projectKey: string) {
  return createBacklogSync({
    port: backlogPort(projectKey),
    announce: () => undefined,
    onArchived: () => undefined,
  });
}

/**
 * The backlog's state, live (WS-109 section 6): the adapter of its live-sync module
 * (WS-163), which holds every rule, on the core it shares with the board. The wiring to
 * React, the stream, the task page and the timers is the hooks' shared `useLiveSync`.
 */
export function useBacklog(options: {
  projectKey: string;
  announce: (message: string) => void;
  onArchived: () => void;
  fallbackMs?: number;
}) {
  const { sync, snapshot, live } = useLiveSync<BacklogSnapshot, BacklogSync>({
    ...options,
    make: makeSync,
  });
  return {
    ...snapshot,
    live,
    reload: sync.reload,
    added: sync.added,
    drop: sync.drop,
    place: sync.place,
    moveToBoard: sync.moveToBoard,
    hold: sync.hold,
  };
}
