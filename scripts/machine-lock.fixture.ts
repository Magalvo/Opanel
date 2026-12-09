// A child process for `machine-lock.process.test.ts` (WS-203): takes the lock at the path
// in argv[2], says "taken", and holds it until stdin sends "exit" or the process is killed.
import { createInterface } from "node:readline";

import { acquire, defaultLockDeps, releaseOnExit } from "./machine-lock";

const lockPath = process.argv[2];
if (lockPath === undefined) throw new Error("Usage: machine-lock.fixture.ts <lock path>");

const lock = await acquire(
  lockPath,
  { pid: process.pid, worktree: process.cwd(), command: `fixture ${process.argv[3] ?? ""}` },
  { ...defaultLockDeps(), pollMs: 100 },
);
releaseOnExit(lock);
process.stdout.write("taken\n");

createInterface({ input: process.stdin }).on("line", (line) => {
  if (line === "exit") process.exit(0);
});
