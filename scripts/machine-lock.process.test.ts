import { type ChildProcessWithoutNullStreams, spawn } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { afterEach, beforeEach, describe, expect, it } from "vitest";

const FIXTURE = join(import.meta.dirname, "machine-lock.fixture.ts");

interface Child {
  process: ChildProcessWithoutNullStreams;
  output: () => string;
  /** Resolves once the child's output contains `text`. */
  waitFor: (text: string) => Promise<void>;
}

function start(lockPath: string, name: string): Child {
  const child = spawn(process.execPath, ["--import", "tsx", FIXTURE, lockPath, name], {
    env: { ...process.env, CI: "", SYMDECK_TEST_LOCK: "" },
  });
  let output = "";
  const waiters: { text: string; resolve: () => void }[] = [];
  const onData = (chunk: Buffer) => {
    output += chunk.toString();
    for (const waiter of waiters.filter((entry) => output.includes(entry.text))) {
      waiter.resolve();
    }
  };
  child.stdout.on("data", onData);
  child.stderr.on("data", onData);
  return {
    process: child,
    output: () => output,
    waitFor: (text) =>
      output.includes(text)
        ? Promise.resolve()
        : new Promise((resolve, reject) => {
            waiters.push({ text, resolve });
            // A child that ends without printing it fails the test now, not at the timeout.
            child.once("exit", () => {
              if (!output.includes(text)) {
                reject(new Error(`${name} exited before printing "${text}":\n${output}`));
              }
            });
          }),
  };
}

function exited(child: Child): Promise<void> {
  return child.process.exitCode !== null || child.process.signalCode !== null
    ? Promise.resolve()
    : new Promise((resolve) => {
        child.process.once("exit", () => {
          resolve();
        });
      });
}

describe("machine lock across processes (WS-203)", { timeout: 60_000 }, () => {
  let directory: string;
  let lockPath: string;
  const children: Child[] = [];

  beforeEach(() => {
    directory = mkdtempSync(join(tmpdir(), "machine-lock-process-"));
    lockPath = join(directory, "symdeck-test.lock");
  });

  afterEach(async () => {
    for (const child of children.splice(0)) {
      child.process.kill();
      await exited(child);
    }
    rmSync(directory, { recursive: true, force: true });
  });

  it("makes the second process wait until the first exits", async () => {
    const first = start(lockPath, "first");
    children.push(first);
    await first.waitFor("taken");

    const second = start(lockPath, "second");
    children.push(second);
    await second.waitFor("Waiting for the test lock");
    expect(second.output()).toContain(`PID ${String(first.process.pid)}`);
    expect(second.output()).toContain("fixture first");
    expect(second.output()).not.toContain("taken");

    first.process.stdin.write("exit\n");
    await exited(first);
    await second.waitFor("taken");
    expect(second.output()).not.toContain("stale");
  });

  it("lets the second process take over at once when the first is killed", async () => {
    const first = start(lockPath, "first");
    children.push(first);
    await first.waitFor("taken");

    const second = start(lockPath, "second");
    children.push(second);
    await second.waitFor("Waiting for the test lock");

    first.process.kill("SIGKILL");
    await exited(first);
    await second.waitFor("taken");
  });
});
