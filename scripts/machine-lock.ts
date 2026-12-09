// One test run at a time per clone (WS-203). Worktrees share the development PostgreSQL
// container and the CPU; a run that uses the database waits while another holds this lock.
// Node.js built-ins only.
import { execFileSync } from "node:child_process";
import { closeSync, openSync, readFileSync, unlinkSync, writeSync } from "node:fs";
import { join } from "node:path";

/** The lock file's name, in the clone's common git directory. */
export const LOCK_FILE_NAME = "symdeck-test.lock";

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

/** A process that may have ended: ESRCH means gone, EPERM means alive but not ours. */
function pidIsAlive(pid: number): boolean {
  try {
    process.kill(pid, 0);
    return true;
  } catch (error) {
    return (error as NodeJS.ErrnoException).code === "EPERM";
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

type Read = { kind: "gone" } | { kind: "unreadable" } | { kind: "held"; holder: LockHolder };

function readHolder(lockPath: string): Read {
  let text: string;
  try {
    text = readFileSync(lockPath, "utf8");
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return { kind: "gone" };
    throw error;
  }
  try {
    const value: unknown = JSON.parse(text);
    return isHolder(value) ? { kind: "held", holder: value } : { kind: "unreadable" };
  } catch {
    return { kind: "unreadable" };
  }
}

/** Creates the file only when none exists; false when another holds it. */
function tryCreate(lockPath: string, holder: LockHolder): boolean {
  let fd: number;
  try {
    fd = openSync(lockPath, "wx");
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "EEXIST") return false;
    throw error;
  }
  try {
    writeSync(fd, `${JSON.stringify(holder, null, 2)}\n`);
  } finally {
    closeSync(fd);
  }
  return true;
}

function removeIfExists(lockPath: string): void {
  try {
    unlinkSync(lockPath);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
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
  let unreadableBefore = false;

  for (;;) {
    const holder: LockHolder = { ...owner, startedAt: deps.now().toISOString() };
    if (tryCreate(lockPath, holder)) {
      if (announced) {
        const seconds = Math.round((deps.now().getTime() - startedWaiting.getTime()) / 1000);
        deps.log(`Test lock taken after waiting ${String(seconds)} s.`);
      }
      return lockFor(lockPath, owner.pid);
    }

    const read = readHolder(lockPath);
    if (read.kind === "gone") continue;

    if (read.kind === "unreadable") {
      if (unreadableBefore) {
        removeIfExists(lockPath);
        deps.log(`Took over a stale test lock: ${lockPath} could not be read.`);
        unreadableBefore = false;
        continue;
      }
      // Maybe being written this instant: look again after one poll.
      unreadableBefore = true;
      await deps.sleep(deps.pollMs);
      continue;
    }
    unreadableBefore = false;

    const { holder: current } = read;
    if (current.pid === owner.pid) return lockFor(lockPath, owner.pid);
    if (!deps.isAlive(current.pid)) {
      removeIfExists(lockPath);
      deps.log(`Took over a stale test lock left by ${describeHolder(current)}.`);
      continue;
    }

    if (!announced) {
      deps.log(
        `Waiting for the test lock: held by ${describeHolder(current)}. ` +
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
      const read = readHolder(lockPath);
      if (read.kind === "held" && read.holder.pid === pid) removeIfExists(lockPath);
    },
  };
}

/** The process events `releaseOnExit` listens to. */
export interface ExitEvents {
  on: (event: "exit" | "SIGINT" | "SIGTERM", listener: () => void) => unknown;
  removeListener: (event: "SIGINT" | "SIGTERM", listener: () => void) => unknown;
  listenerCount: (event: "SIGINT" | "SIGTERM") => number;
}

/**
 * Releases the lock when the process exits or is interrupted. On a signal no one else
 * handles, the signal is raised again so the process still ends as it would have.
 */
export function releaseOnExit(lock: Lock, proc: ExitEvents = process): void {
  proc.on("exit", lock.release);
  for (const signal of ["SIGINT", "SIGTERM"] as const) {
    const onSignal = () => {
      lock.release();
      if (proc.listenerCount(signal) === 1 && proc === process) {
        proc.removeListener(signal, onSignal);
        process.kill(process.pid, signal);
      }
    };
    proc.on(signal, onSignal);
  }
}

/** False in CI and when `SYMDECK_TEST_LOCK=off`. */
export function lockEnabled(env: Readonly<Record<string, string | undefined>>): boolean {
  return !env.CI && env.SYMDECK_TEST_LOCK !== "off";
}

/** The clone's common git directory, shared by all its worktrees, and this worktree. */
function gitPaths(): { commonDir: string; worktree: string } {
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
  return { commonDir, worktree };
}

export interface TakeTestLockOptions {
  env?: Readonly<Record<string, string | undefined>>;
  /** Defaults to `symdeck-test.lock` in the clone's common git directory. */
  lockPath?: string;
  deps?: LockDeps;
}

/**
 * Takes this clone's test lock for the rest of the process, unless it is off (CI,
 * `SYMDECK_TEST_LOCK=off`). `runner` names the command, before its arguments.
 */
export async function takeTestLock(
  runner: string,
  options: TakeTestLockOptions = {},
): Promise<Lock | undefined> {
  if (!lockEnabled(options.env ?? process.env)) return undefined;
  const paths = options.lockPath === undefined ? gitPaths() : undefined;
  const lockPath = options.lockPath ?? join(paths?.commonDir ?? "", LOCK_FILE_NAME);
  const owner: LockOwner = {
    pid: process.pid,
    worktree: paths?.worktree ?? process.cwd(),
    command: [runner, ...process.argv.slice(2)].join(" "),
  };
  const lock = await acquire(lockPath, owner, options.deps ?? defaultLockDeps());
  releaseOnExit(lock);
  return lock;
}
