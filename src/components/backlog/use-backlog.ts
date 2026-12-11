"use client";

import { useEffect, useMemo } from "react";

import { shownSprints } from "@/components/live-sync/open-sprints";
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
 * (WS-163), which holds every rule, its open sprints included (WS-205), on the core it
 * shares with the board. The wiring to React, the stream, the task page and the timers is
 * the hooks' shared `useLiveSync`.
 */
export function useBacklog({
  sprints = false,
  ...options
}: {
  projectKey: string;
  announce: (message: string) => void;
  onArchived: () => void;
  fallbackMs?: number;
  /** The project has sprints: the backlog follows its open sprints. */
  sprints?: boolean;
}) {
  const { sync, snapshot, live } = useLiveSync<BacklogSnapshot, BacklogSync>({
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
    place: sync.place,
    moveToBoard: sync.moveToBoard,
    hold: sync.hold,
  };
}
