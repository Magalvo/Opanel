// The shared preview server configuration (WS-177, WT-21 decision 9): the desktop app runs
// the dev server on port 3000, the origin of the example APP_URL, in the session's own
// folder, never on an end-to-end port (WS-095), and never moved to another port when 3000 is
// taken, since the desktop app moves it unless autoPort is false.
import { describe, expect, it } from "vitest";
import { z } from "zod";

import { read } from "./doc-checks";

const PATH = ".claude/launch.json";

const launchSchema = z
  .object({
    version: z.string(),
    configurations: z.array(z.record(z.string(), z.unknown())),
  })
  .strict();

const launch = () => launchSchema.parse(JSON.parse(read(PATH)));

/** Every string and number in a JSON value, however deep. */
function leaves(value: unknown): (string | number)[] {
  if (typeof value === "string" || typeof value === "number") return [value];
  if (Array.isArray(value)) return value.flatMap(leaves);
  if (value !== null && typeof value === "object") return Object.values(value).flatMap(leaves);
  return [];
}

/** The app's and the add-on's end-to-end ports, in the main checkout and in worktrees (WS-095). */
function isEndToEndPort(port: number): boolean {
  return port === 3100 || port === 3200 || (port >= 20000 && port <= 21999);
}

describe(".claude/launch.json (WS-177)", () => {
  it("test 1: holds one configuration, the dev server on port 3000 with the pinned pnpm, never moved", () => {
    expect(launch().configurations).toEqual([
      {
        name: "opanel-dev",
        runtimeExecutable: "corepack",
        runtimeArgs: ["pnpm", "dev", "--port", "3000"],
        port: 3000,
        autoPort: false,
      },
    ]);
  });

  it("test 2: names no fixed folder and no environment", () => {
    for (const configuration of launch().configurations) {
      expect(Object.keys(configuration)).not.toEqual(
        expect.arrayContaining([expect.stringMatching(/^(?:cwd|env|envFile)$/)]),
      );
    }
    for (const leaf of leaves(launch()).map(String)) {
      expect(leaf, leaf).not.toMatch(/^(?:[A-Za-z]:[\\/]|\/|~)/);
      expect(leaf, leaf).not.toMatch(/worktrees|^--dir$|^-C$/);
    }
  });

  it("test 3: names no end-to-end port", () => {
    for (const leaf of leaves(launch())) {
      const port = Number(leaf);
      if (Number.isInteger(port)) expect(isEndToEndPort(port), String(leaf)).toBe(false);
    }
    expect(isEndToEndPort(3100)).toBe(true);
    expect(isEndToEndPort(20417)).toBe(true);
    expect(isEndToEndPort(3000)).toBe(false);
  });
});
