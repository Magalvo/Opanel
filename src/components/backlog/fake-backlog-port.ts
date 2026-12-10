// The test fake of the backlog's API port (WS-163): every call waits until the test answers
// or fails it, so the order of answers is the test's to choose. No timer and no `fetch`.
import { fakeCalls } from "@/components/live-sync/fake-port";

import type { BacklogPort } from "./backlog-sync";

export { settle } from "@/components/live-sync/fake-port";

export function fakeBacklogPort() {
  const { record, controls } = fakeCalls<BacklogPort>();
  const port: BacklogPort = {
    columns: () => record("columns"),
    backlog: () => record("backlog"),
    task: (taskId) => record("task", taskId),
    labels: () => record("labels"),
    move: (taskId, request) => record("move", taskId, request),
    openSprints: () => record("openSprints"),
  };
  return { port, ...controls };
}

export type FakeBacklogPort = ReturnType<typeof fakeBacklogPort>;
