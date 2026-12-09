// One test run at a time per clone (WS-203). Worktrees share the development PostgreSQL
// container and the CPU; a run that uses the database waits while another holds this lock.
// Node.js built-ins only.
import { execFileSync } from "node:child_process";
import { closeSync, openSync, readFileSync, statSync, unlinkSync, writeSync } from "node:fs";
import { join } from "node:path";

/** The lock file's name, in the clone's common git directory. */
export const LOCK_FILE_NAME = "symdeck-test.lock";

/** A takeover guard older than this was left by a process that died mid-takeover. */
const GUARD_STALE_MS = 10_000;

export interface LockOwner {
  pid: number;
  worktree: string;
  command: string;
}

export interface LockHolder extends LockOwner {
  /** ISO 8601. */
  startedAt: string;
}

export interface LockDeps {
  now: () => Date;
  isAlive: (pid: number) => boolean;
  sleep: (ms: number) => Promise<void>;
  pollMs: number;
  log: (line: string) => void;
}

export interface Lock {
  /** Removes the lock file, only while it still names this process. Idempotent. */
  release: () => void;
}

function errnoCode(error: unknown): string | undefined {
  return (error as NodeJS.ErrnoException).code;
}

/**
 * Windows answers EPERM or EBUSY while a file is being deleted and another process still
 * has it open: the file is about to go, so look again.
 */
function isBusy(error: unknown): boolean {
  const code = errnoCode(error);
  return code === "EPERM" || code === "EBUSY";
}

/** A process that may have ended: ESRCH means gone, EPERM means alive but not ours. */
function pidIsAlive(pid: number): boolean {
  try {
    process.kill(pid, 0);
    return true;
  } catch (error) {
    return errnoCode(error) === "EPERM";
  }
}

export function defaultLockDeps(): LockDeps {
  return {
    now: () => new Date(),
    isAlive: pidIsAlive,
    sleep: (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
    pollMs: 2_000,
    log: (line) => {
      // stderr, so a runner's own output stays clean.
      console.warn(line);
    },
  };
}

function isHolder(value: unknown): value is LockHolder {
  if (typeof value !== "object" || value === null) return false;
  const record = value as Record<string, unknown>;
  return (
    typeof record.pid === "number" &&
    typeof record.worktree === "string" &&
    typeof record.command === "string" &&
    typeof record.startedAt === "string"
  );
}

/** The lock file as one read saw it; `text` lets a takeover check that nothing changed. */
type LockFileState =
  | { kind: "gone" }
  | { kind: "busy" }
  | { kind: "unreadable"; text: string }
  | { kind: "held"; holder: LockHolder; text: string };

function readLockFile(lockPath: string): LockFileState {
  let text: string;
  try {
    text = readFileSync(lockPath, "utf8");
  } catch (error) {
    if (errnoCode(error) === "ENOENT") return { kind: "gone" };
    if (isBusy(error)) return { kind: "busy" };
    throw error;
  }
  try {
    const value: unknown = JSON.parse(text);
    return isHolder(value) ? { kind: "held", holder: value, text } : { kind: "unreadable", text };
  } catch {
    return { kind: "unreadable", text };
  }
}

/** Creates the file only when none exists; false when it exists or is being deleted. */
function createExclusive(path: string, text: string): boolean {
  let fd: number;
  try {
    fd = openSync(path, "wx");
  } catch (error) {
    if (errnoCode(error) === "EEXIST" || isBusy(error)) return false;
    throw error;
  }
  try {
    writeSync(fd, text);
  } finally {
    closeSync(fd);
  }
  return true;
}

function removeIfExists(path: string): void {
  try {
    unlinkSync(path);
  } catch (error) {
    if (errnoCode(error) !== "ENOENT") throw error;
  }
}

/**
 * Removes a stale lock, only while the file still reads `seenText`. A guard file makes the
 * check and the removal one step: two waiters that saw the same dead holder never both take
 * over, and neither deletes a lock the other has just created.
 */
function removeStale(
  lockPath: string,
  seenText: string,
  now: Date,
): "removed" | "changed" | "busy" {
  const guard = `${lockPath}.takeover`;
  if (!createExclusive(guard, String(process.pid))) {
    try {
      if (now.getTime() - statSync(guard).mtimeMs > GUARD_STALE_MS) removeIfExists(guard);
    } catch (error) {
      if (errnoCode(error) !== "ENOENT" && !isBusy(error)) throw error;
    }
    return "busy";
  }
  try {
    const current = readLockFile(lockPath);
    if (current.kind === "busy") return "busy";
    if (current.kind === "gone" || current.text !== seenText) return "changed";
    removeIfExists(lockPath);
    return "removed";
  } finally {
    removeIfExists(guard);
  }
}

function describeHolder(holder: LockHolder): string {
  return `PID ${String(holder.pid)} in ${holder.worktree} (${holder.command}), since ${holder.startedAt}`;
}

/**
 * Takes the lock at `lockPath`, waiting while a running process holds it. A lock whose
 * holder is no longer running, or whose file stays unreadable for a whole poll, is taken
 * over at once.
 */
export async function acquire(lockPath: string, owner: LockOwner, deps: LockDeps): Promise<Lock> {
  const startedWaiting = deps.now();
  let announced = false;
  let unreadableBefore: string | undefined;

  for (;;) {
    const holder: LockHolder = { ...owner, startedAt: deps.now().toISOString() };
    if (createExclusive(lockPath, `${JSON.stringify(holder, null, 2)}\n`)) {
      if (announced) {
        const seconds = Math.round((deps.now().getTime() - startedWaiting.getTime()) / 1000);
        deps.log(`Test lock taken after waiting ${String(seconds)} s.`);
      }
      return lockFor(lockPath, owner.pid);
    }

    const state = readLockFile(lockPath);
    if (state.kind === "gone") continue;
    if (state.kind === "busy") {
      await deps.sleep(deps.pollMs);
      continue;
    }

    let stale: string | undefined;
    if (state.kind === "unreadable") {
      if (unreadableBefore !== state.text) {
        // Maybe being written this instant: look again after one poll.
        unreadableBefore = state.text;
        await deps.sleep(deps.pollMs);
        continue;
      }
      stale = `${lockPath} could not be read`;
    } else {
      if (state.holder.pid === owner.pid) return lockFor(lockPath, owner.pid);
      if (!deps.isAlive(state.holder.pid)) stale = `left by ${describeHolder(state.holder)}`;
    }
    unreadableBefore = undefined;

    if (stale !== undefined) {
      const outcome = removeStale(lockPath, state.text, deps.now());
      if (outcome === "removed") deps.log(`Took over a stale test lock ${stale}.`);
      if (outcome === "busy") await deps.sleep(deps.pollMs);
      continue;
    }

    if (!announced && state.kind === "held") {
      deps.log(
        `Waiting for the test lock: held by ${describeHolder(state.holder)}. ` +
          "Set SYMDECK_TEST_LOCK=off to run anyway.",
      );
      announced = true;
    }
    await deps.sleep(deps.pollMs);
  }
}

function lockFor(lockPath: string, pid: number): Lock {
  return {
    release: () => {
      const state = readLockFile(lockPath);
      if (state.kind === "held" && state.holder.pid === pid) removeIfExists(lockPath);
    },
  };
}

type ExitEvent = "exit" | "SIGINT" | "SIGTERM";

/** The process events `releaseOnExit` listens to. */
export interface ExitEvents {
  on: (event: ExitEvent, listener: () => void) => unknown;
  removeListener: (event: ExitEvent, listener: () => void) => unknown;
  listenerCount: (event: ExitEvent) => number;
}

/**
 * Releases the lock when the process exits. On `SIGINT` or `SIGTERM` the runner's own
 * handler, when it has one, shuts down first (web server, databases), and the lock goes on
 * exit; on a signal nothing else handles, the lock goes and the signal is raised again, so
 * the process ends as it would have. Returns a function that removes the listeners.
 */
export function releaseOnExit(
  lock: Lock,
  proc: ExitEvents = process,
  raise: (signal: "SIGINT" | "SIGTERM") => void = (signal) => {
    process.kill(process.pid, signal);
  },
): () => void {
  const onExit = () => {
    try {
      lock.release();
    } catch {
      // An exit handler must not throw; a lock left behind is taken over as stale.
    }
  };
  const onSignal = (signal: "SIGINT" | "SIGTERM") => () => {
    if (proc.listenerCount(signal) > 1) return;
    detach();
    onExit();
    raise(signal);
  };
  const listeners = [
    ["exit", onExit],
    ["SIGINT", onSignal("SIGINT")],
    ["SIGTERM", onSignal("SIGTERM")],
  ] as const;
  const detach = () => {
    for (const [event, listener] of listeners) proc.removeListener(event, listener);
  };
  for (const [event, listener] of listeners) proc.on(event, listener);
  return detach;
}

/** False in CI and when `SYMDECK_TEST_LOCK=off`. */
export function lockEnabled(env: Readonly<Record<string, string | undefined>>): boolean {
  return !env.CI && env.SYMDECK_TEST_LOCK !== "off";
}

/** The clone's lock, in its common git directory, which all its worktrees share. */
function cloneLock(): { lockPath: string; worktree: string } {
  const [commonDir, worktree] = execFileSync(
    "git",
    ["rev-parse", "--path-format=absolute", "--git-common-dir", "--show-toplevel"],
    { encoding: "utf8" },
  )
    .trim()
    .split(/\r?\n/);
  if (commonDir === undefined || worktree === undefined) {
    throw new Error("git rev-parse did not print the git directory and worktree.");
  }
  return { lockPath: join(commonDir, LOCK_FILE_NAME), worktree };
}

export interface TakeTestLockOptions {
  env?: Readonly<Record<string, string | undefined>>;
  /** Another lock than the clone's, with this checkout's folder as the worktree. */
  lockPath?: string;
  deps?: LockDeps;
}

/**
 * Takes this clone's test lock for the rest of the process, unless it is off (CI,
 * `SYMDECK_TEST_LOCK=off`). `runner` names the command, before its arguments. Releasing
 * the returned lock also removes its exit listeners.
 */
export async function takeTestLock(
  runner: string,
  options: TakeTestLockOptions = {},
): Promise<Lock | undefined> {
  if (!lockEnabled(options.env ?? process.env)) return undefined;
  const { lockPath, worktree } =
    options.lockPath === undefined
      ? cloneLock()
      : { lockPath: options.lockPath, worktree: process.cwd() };
  const owner: LockOwner = {
    pid: process.pid,
    worktree,
    command: [runner, ...process.argv.slice(2)].join(" "),
  };
  const lock = await acquire(lockPath, owner, options.deps ?? defaultLockDeps());
  const detach = releaseOnExit(lock);
  return {
    release: () => {
      detach();
      lock.release();
    },
  };
}
