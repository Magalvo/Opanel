import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";

import { describe, expect, it } from "vitest";

import { humanActor } from "@/server/auth/actor";

import { placeChangeEvents } from "./task-events";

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

describe("placeChangeEvents (WS-168 test 17)", () => {
  const actor = humanActor({ accountId: "actor", role: "member" });

  it("builds a place change's moved entry, then its sprint entry, each only when changed", () => {
    const moved = {
      taskId: "task",
      actor,
      type: "moved",
      oldValue: { columnId: "todo" },
      newValue: { columnId: null },
    };
    const sprint = {
      taskId: "task",
      actor,
      type: "field_changed",
      field: "sprintId",
      oldValue: null,
      newValue: "next",
    };
    expect(
      placeChangeEvents(
        actor,
        "task",
        { columnId: "todo", sprintId: null },
        { columnId: null, sprintId: "next" },
      ),
    ).toEqual([moved, sprint]);
    expect(
      placeChangeEvents(
        actor,
        "task",
        { columnId: "todo", sprintId: null },
        { columnId: null, sprintId: null },
      ),
    ).toEqual([moved]);
    expect(
      placeChangeEvents(
        actor,
        "task",
        { columnId: null, sprintId: null },
        { columnId: null, sprintId: "next" },
      ),
    ).toEqual([sprint]);
    expect(
      placeChangeEvents(
        actor,
        "task",
        { columnId: "todo", sprintId: "next" },
        { columnId: "todo", sprintId: "next" },
      ),
    ).toEqual([]);
  });
});
