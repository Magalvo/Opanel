import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";

import { describe, expect, it } from "vitest";

// Every task history entry goes through the shared writer (WT-20 decision 5, WS-167 test 8).

const SRC = join(import.meta.dirname, "..", "..");
const WRITER = "server/services/task-events.ts";
const INSERTS = [/\.insert\(\s*taskEvents\s*\)/, /insert\s+into\s+task_events/i];

function sources(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return entry.name === "migrations" ? [] : sources(path);
    return /\.tsx?$/.test(entry.name) && !/\.test\.tsx?$/.test(entry.name) ? [path] : [];
  });
}

describe("the task history writer (WS-167)", () => {
  it("no module but the shared writer inserts task history", () => {
    const writers = sources(SRC)
      .filter((path) => {
        const text = readFileSync(path, "utf8");
        return INSERTS.some((pattern) => pattern.test(text));
      })
      .map((path) => relative(SRC, path).replaceAll("\\", "/"));
    expect(writers).toEqual([WRITER]);
  });
});
