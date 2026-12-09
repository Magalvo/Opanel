// Runs once, in the main Vitest process, before the integration project's database setup:
// waits while another worktree's run holds the test lock (WS-203). Listed first, so its
// teardown runs last, after the databases are dropped.
import { takeTestLock } from "./scripts/machine-lock";

export default async function setup(): Promise<() => void> {
  const lock = await takeTestLock("vitest");
  return () => {
    lock?.release();
  };
}
