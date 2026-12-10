"use client";

import { useEffect, useMemo } from "react";

import { shownSprints } from "@/components/live-sync/open-sprints";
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
 * which holds every rule, its open sprints included (WS-205). The wiring to React, the
 * stream, the task page and the timers is the hooks' shared `useLiveSync` (WS-163).
 */
export function useBoard({
  sprints = false,
  ...options
}: {
  projectKey: string;
  announce: (message: string) => void;
  onArchived: () => void;
  fallbackMs?: number;
  /**
   * The project has sprints: the board follows its open sprints, and its Done columns load
   * whole (WS-200, owner on 2026-12-09).
   */
  sprints?: boolean;
}) {
  const { sync, snapshot, live } = useLiveSync<BoardSnapshot, BoardSync>({
    ...options,
    make: makeSync,
  });
  // Set before the first load, which a timer starts after the effects (useLiveSync).
  useEffect(() => {
    sync.sprints.setEnabled(sprints);
  }, [sync, sprints]);
  const shown = useMemo(
    () => shownSprints(snapshot.sprints, sync.sprints),
    [snapshot.sprints, sync.sprints],
  );
  return {
    ...snapshot,
    sprints: shown,
    live,
    reload: sync.reload,
    added: sync.added,
    drop: sync.drop,
    hold: sync.hold,
    showEarlier: sync.showEarlier,
  };
}
