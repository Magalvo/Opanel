import { EventEmitter } from "node:events";
import { existsSync, mkdtempSync, readFileSync, rmSync, unlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { afterEach, beforeEach, describe, expect, it } from "vitest";

import {
  acquire,
  type LockDeps,
  lockEnabled,
  type LockHolder,
  releaseOnExit,
  takeTestLock,
} from "./machine-lock";

const START = new Date("2026-12-09T10:00:00.000Z");

const holder = { pid: 111, worktree: "C:/work/wt-a", command: "playwright test" };

function writeHolder(lockPath: string, value: LockHolder): void {
  writeFileSync(lockPath, JSON.stringify(value));
}

/** Deps whose clock moves only when the injected `sleep` is called. */
function fakeDeps(alive: (pid: number) => boolean, onSleep?: (slept: number) => void) {
  let now = START.getTime();
  let sleeps = 0;
  const printed: string[] = [];
  const deps: LockDeps = {
    now: () => new Date(now),
    isAlive: alive,
    pollMs: 2_000,
    sleep: (ms) => {
      now += ms;
      sleeps += 1;
      onSleep?.(sleeps);
      return Promise.resolve();
    },
    log: (line) => printed.push(line),
  };
  return { deps, printed, sleeps: () => sleeps };
}

describe("machine lock (WS-203)", () => {
  let directory: string;
  let lockPath: string;

  beforeEach(() => {
    directory = mkdtempSync(join(tmpdir(), "machine-lock-"));
    lockPath = join(directory, "symdeck-test.lock");
  });

  afterEach(() => {
    rmSync(directory, { recursive: true, force: true });
  });

  it("takes a free lock, and the file names this PID, path, command and time", async () => {
    const { deps, printed, sleeps } = fakeDeps(() => true);

    await acquire(lockPath, holder, deps);

    expect(JSON.parse(readFileSync(lockPath, "utf8"))).toEqual({
      ...holder,
      startedAt: START.toISOString(),
    });
    expect(sleeps()).toBe(0);
    expect(printed).toEqual([]);
  });

  it("waits while a live PID holds it, prints the holder once, and takes it when the file goes", async () => {
    const other = {
      pid: 222,
      worktree: "C:/work/wt-b",
      command: "vitest run",
      startedAt: "2026-12-09T09:58:00.000Z",
    };
    writeHolder(lockPath, other);
    const { deps, printed, sleeps } = fakeDeps(
      (pid) => pid === 222,
      (slept) => {
        if (slept === 3) unlinkSync(lockPath);
      },
    );

    await acquire(lockPath, holder, deps);

    expect(sleeps()).toBe(3);
    expect(printed).toHaveLength(2);
    expect(printed[0]).toContain("PID 222");
    expect(printed[0]).toContain("C:/work/wt-b");
    expect(printed[0]).toContain("vitest run");
    expect(printed[0]).toContain("2026-12-09T09:58:00.000Z");
    expect(printed[0]).toContain("SYMDECK_TEST_LOCK=off");
    expect(printed[1]).toBe("Test lock taken after waiting 6 s.");
    expect(JSON.parse(readFileSync(lockPath, "utf8"))).toMatchObject({ pid: 111 });
  });

  it("takes over a lock held by a dead PID at once, and says so", async () => {
    writeHolder(lockPath, {
      pid: 333,
      worktree: "C:/work/wt-c",
      command: "playwright test",
      startedAt: "2026-12-08T18:00:00.000Z",
    });
    const { deps, printed, sleeps } = fakeDeps(() => false);

    await acquire(lockPath, holder, deps);

    expect(sleeps()).toBe(0);
    expect(printed).toHaveLength(1);
    expect(printed[0]).toMatch(/^Took over a stale test lock left by PID 333/);
    expect(printed[0]).toContain("C:/work/wt-c");
    expect(JSON.parse(readFileSync(lockPath, "utf8"))).toMatchObject({ pid: 111 });
  });

  it("takes over a lock file that stays unreadable for a whole poll", async () => {
    writeFileSync(lockPath, "");
    const { deps, printed, sleeps } = fakeDeps(() => true);

    await acquire(lockPath, holder, deps);

    expect(sleeps()).toBe(1);
    expect(printed[0]).toMatch(/^Took over a stale test lock/);
    expect(JSON.parse(readFileSync(lockPath, "utf8"))).toMatchObject({ pid: 111 });
  });

  it("release removes the file only while it names this PID", async () => {
    const { deps } = fakeDeps(() => true);
    const lock = await acquire(lockPath, holder, deps);

    lock.release();
    expect(existsSync(lockPath)).toBe(false);

    const other = { ...holder, pid: 444, startedAt: START.toISOString() };
    writeHolder(lockPath, other);
    lock.release();
    expect(JSON.parse(readFileSync(lockPath, "utf8"))).toEqual(other);
  });

  it("releases on exit, SIGINT and SIGTERM", async () => {
    for (const event of ["exit", "SIGINT", "SIGTERM"] as const) {
      const { deps } = fakeDeps(() => true);
      const lock = await acquire(lockPath, holder, deps);
      const proc = new EventEmitter();

      releaseOnExit(lock, proc);
      proc.emit(event);

      expect(existsSync(lockPath), event).toBe(false);
    }
  });

  it("is off in CI and with SYMDECK_TEST_LOCK=off, and on otherwise", () => {
    expect(lockEnabled({ CI: "true" })).toBe(false);
    expect(lockEnabled({ SYMDECK_TEST_LOCK: "off" })).toBe(false);
    expect(lockEnabled({})).toBe(true);
    expect(lockEnabled({ SYMDECK_TEST_LOCK: "on" })).toBe(true);
  });

  it("writes nothing and waits for nothing when off", async () => {
    writeHolder(lockPath, { ...holder, pid: 555, startedAt: START.toISOString() });
    const { deps, sleeps } = fakeDeps(() => true);

    for (const env of [{ CI: "1" }, { SYMDECK_TEST_LOCK: "off" }]) {
      await takeTestLock("vitest", { env, lockPath, deps });
    }

    expect(sleeps()).toBe(0);
    expect(JSON.parse(readFileSync(lockPath, "utf8"))).toMatchObject({ pid: 555 });
  });
});
