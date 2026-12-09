"use client";

import { useLiveSync } from "@/components/live-sync/use-live-sync";

import { boardPort } from "./api";
import { type BoardSnapshot, type BoardSync, createBoardSync } from "./board-sync";

export type { BoardPhase } from "./board-sync";

function makeSync(projectKey: string) {
  return createBoardSync({
    port: boardPort(projectKey),
    announce: () => undefined,
    onArchived: () => undefined,
  });
}

/**
 * The board's state, live (WS-037, WS-048): the adapter of its live-sync module (WS-162),
 * which holds every rule. The wiring to React, the stream, the task page and the timers is
 * the hooks' shared `useLiveSync` (WS-163).
 */
export function useBoard(options: {
  projectKey: string;
  announce: (message: string) => void;
  onArchived: () => void;
  fallbackMs?: number;
}) {
  const { sync, snapshot, live } = useLiveSync<BoardSnapshot, BoardSync>({
    ...options,
    make: makeSync,
  });
  return {
    ...snapshot,
    live,
    reload: sync.reload,
    added: sync.added,
    drop: sync.drop,
    hold: sync.hold,
    showEarlier: sync.showEarlier,
  };
}
