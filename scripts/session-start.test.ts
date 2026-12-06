// The decisions of the session-start hook (WS-175), with plain inputs. Claude Code running
// the hook, and the command it runs, are left to the hand checks of the work-spec.
import { readFileSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

import { claudeSettings } from "./agent-skills";
import { decide, findCheckout, hookReport, INSTALLED_LOCK, sessionFolder } from "./session-start";

const ROOT = path.resolve(import.meta.dirname, "..");
const read = (file: string) => readFileSync(path.join(ROOT, file), "utf8");

describe("the hook's decision (WS-175 test 7)", () => {
  const local = { remote: undefined, checkout: "/work/opanel", dependencies: false };

  it("prepares a local checkout without dependencies", () => {
    expect(decide(local)).toEqual({ action: "bootstrap", checkout: "/work/opanel" });
  });

  it("returns at once when the dependencies are there", () => {
    expect(decide({ ...local, dependencies: true })).toEqual({ action: "none" });
  });

  it("does nothing outside a checkout", () => {
    expect(decide({ ...local, checkout: undefined })).toEqual({ action: "none" });
  });

  it("leaves a cloud session alone (WI-176 prepares it)", () => {
    expect(decide({ ...local, remote: "true" })).toEqual({ action: "none" });
    expect(decide({ ...local, remote: "false" })).toMatchObject({ action: "bootstrap" });
  });
});

describe("finding the session's checkout (WS-175 test 7)", () => {
  const MAIN = path.resolve("/work/opanel");
  const marker = path.join(MAIN, "scripts", "run-bootstrap.mjs");
  const exists = (file: string) => path.resolve(file) === marker;

  it("takes the hook's cwd, else the process's", () => {
    expect(sessionFolder('{"cwd":"/work/opanel","source":"startup"}', "/else")).toBe(
      "/work/opanel",
    );
    expect(sessionFolder("", "/else")).toBe("/else");
    expect(sessionFolder("not json", "/else")).toBe("/else");
    expect(sessionFolder('{"cwd":3}', "/else")).toBe("/else");
  });

  it("finds the checkout from its root or a folder inside it", () => {
    expect(findCheckout(MAIN, exists)).toBe(MAIN);
    expect(findCheckout(path.join(MAIN, "src", "app"), exists)).toBe(MAIN);
  });

  it("finds none outside a checkout", () => {
    expect(findCheckout(path.resolve("/elsewhere"), exists)).toBeUndefined();
  });
});

describe("what the hook prints (WS-175 test 8)", () => {
  const output = [
    "> pnpm",
    "lots of install output",
    "",
    "Bootstrap summary:",
    "  dependencies  done",
    "",
    "Next step: start Docker.",
  ].join("\n");

  it("prints the command's summary only, after one line on what ran", () => {
    const report = hookReport(output, 1);
    expect(report).toContain("node --run bootstrap -- --if-needed");
    expect(report).toContain("Bootstrap summary:\n  dependencies  done");
    expect(report).toContain("Next step: start Docker.");
    expect(report).not.toContain("lots of install output");
  });

  it("says so when the command printed no summary", () => {
    const report = hookReport("node: bad option", 9);
    expect(report).toContain("exit code 9");
    expect(report).toContain("node: bad option");
  });

  it("says why when the command did not finish", () => {
    expect(hookReport("", "it did not finish: spawnSync node ETIMEDOUT")).toContain(
      "(it did not finish: spawnSync node ETIMEDOUT)",
    );
  });
});

describe("the committed hook (WS-175 test 9)", () => {
  it("runs the script once, on startup, in exec form, with a timeout for an install", () => {
    const settings = claudeSettings(read(".claude/settings.json"));
    expect(settings.hooks?.SessionStart).toEqual([
      {
        matcher: "startup",
        hooks: [
          {
            type: "command",
            command: "node",
            args: ["${CLAUDE_PROJECT_DIR}/scripts/run-session-start.mjs"],
            timeout: 600,
          },
        ],
      },
    ]);
  });

  it("imports only Node.js built-ins, since it runs before the dependencies", () => {
    const imports = [...read("scripts/session-start.ts").matchAll(/from "([^"]+)"/g)].map(
      (match) => match[1],
    );
    expect(imports.length).toBeGreaterThan(0);
    for (const name of imports) expect(name).toMatch(/^node:/);
  });

  it("runs main whatever path the hook was given, through a shim of another name", () => {
    const shim = read("scripts/run-session-start.mjs");
    expect(shim).toContain('await import("./session-start.ts")');
    expect(shim).toMatch(/^\s*main\(\);$/m);
    expect(read("scripts/session-start.ts")).not.toContain("process.argv");
  });

  it("checks the dependencies where bootstrap.ts does", () => {
    expect(INSTALLED_LOCK).toBe(path.join("node_modules", ".pnpm", "lock.yaml"));
    expect(read("scripts/bootstrap.ts")).toContain(
      'path.join("node_modules", ".pnpm", "lock.yaml")',
    );
  });
});
