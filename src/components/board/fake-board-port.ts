// The test fake of the board's API port (WS-162), on the shared fake (WS-163): every call
// waits until the test answers or fails it, so the order of answers is the test's to choose.
import { fakeCalls } from "@/components/live-sync/fake-port";

import type { BoardPort } from "./board-sync";

export { type CallRef, settle } from "@/components/live-sync/fake-port";

export function fakeBoardPort() {
  const { record, controls } = fakeCalls<BoardPort>();
  const port: BoardPort = {
    columns: () => record("columns"),
    openTasks: () => record("openTasks"),
    columnTasks: (columnId) => record("columnTasks", columnId),
    // The cursor is recorded only when given, as the board passes it (WS-200).
    columnWindow: (columnId, size, cursor) =>
      cursor === undefined
        ? record("columnWindow", columnId, size)
        : record("columnWindow", columnId, size, cursor),
    task: (taskId) => record("task", taskId),
    labels: () => record("labels"),
    move: (taskId, request) => record("move", taskId, request),
    openSprints: () => record("openSprints"),
  };
  return { port, ...controls };
}

export type FakeBoardPort = ReturnType<typeof fakeBoardPort>;
