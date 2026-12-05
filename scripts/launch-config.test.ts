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
function jsonLeaves(value: unknown): string[] {
  if (typeof value === "string" || typeof value === "number") return [String(value)];
  if (Array.isArray(value)) return value.flatMap(jsonLeaves);
  if (value !== null && typeof value === "object") return Object.values(value).flatMap(jsonLeaves);
  return [];
}

/** The app's and the add-on's end-to-end ports, in the main checkout and in worktrees (WS-095). */
function isEndToEndPort(port: number): boolean {
  return port === 3100 || port === 3200 || (port >= 20000 && port <= 21999);
}

/** A folder named outright: a path, a flag that picks a folder, or a worktree. */
function namesAFolder(leaf: string): boolean {
  return /[\\/]|^[A-Za-z]:|^~|^\.\.?$|^(?:--dir|--prefix|-C)(?:=|$)|worktrees/.test(leaf);
}

/** The end-to-end ports a leaf names, as a number or inside a string ("--port=3100"). */
function endToEndPorts(leaf: string): number[] {
  return [...leaf.matchAll(/\d+/g)].map(Number).filter(isEndToEndPort);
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
      const keys = Object.keys(configuration);
      expect(keys.filter((key) => /^(?:cwd|env|envFile)$/.test(key))).toEqual([]);
    }
    expect(jsonLeaves(launch()).filter(namesAFolder)).toEqual([]);
  });

  it("test 3: names no end-to-end port", () => {
    expect(jsonLeaves(launch()).flatMap(endToEndPorts)).toEqual([]);
  });
});

describe("what tests 2 and 3 catch", () => {
  it("a folder in any form", () => {
    for (const leaf of [
      "C:\\Users\\x",
      "/home/x",
      "~/x",
      "../Opanel",
      "\\\\server\\x",
      "--dir",
      "--dir=../main",
      "--prefix",
      "-C",
      ".",
      "wizardly-worktrees",
    ]) {
      expect(namesAFolder(leaf), leaf).toBe(true);
    }
    for (const leaf of ["corepack", "pnpm", "dev", "--port", "3000", "0.0.1", "opanel-dev"]) {
      expect(namesAFolder(leaf), leaf).toBe(false);
    }
  });

  it("an end-to-end port, as a number or inside a string", () => {
    expect(endToEndPorts("3100")).toEqual([3100]);
    expect(endToEndPorts("--port=3200")).toEqual([3200]);
    expect(endToEndPorts("http://localhost:20417")).toEqual([20417]);
    expect(endToEndPorts("21999")).toEqual([21999]);
    expect(endToEndPorts("3000")).toEqual([]);
    expect(endToEndPorts("22000")).toEqual([]);
    expect(endToEndPorts("0.0.1")).toEqual([]);
  });
});
