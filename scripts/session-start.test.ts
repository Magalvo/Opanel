// The decisions of the session-start hook (WS-175), with plain inputs. Claude Code running
// the hook, and the command it runs, are left to the hand checks of the work-spec.
import { readFileSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

import { claudeSettings } from "./agent-skills";
import {
  bootstrapArgs,
  decide,
  findCheckout,
  hookReport,
  INSTALLED_LOCK,
  sessionFolder,
} from "./session-start";

const ROOT = path.resolve(import.meta.dirname, "..");
const read = (file: string) => readFileSync(path.join(ROOT, file), "utf8");

describe("the hook's decision (WS-175 test 7)", () => {
  const local = { remote: undefined, checkout: "/work/opanel", dependencies: false };

  it("prepares a local checkout without dependencies", () => {
    expect(decide(local)).toEqual({
      action: "bootstrap",
      checkout: "/work/opanel",
      session: "local",
    });
  });

  it("returns at once when the dependencies are there", () => {
    expect(decide({ ...local, dependencies: true })).toEqual({ action: "none" });
  });

  it("does nothing outside a checkout", () => {
    expect(decide({ ...local, checkout: undefined })).toEqual({ action: "none" });
  });

  it("treats only CLAUDE_CODE_REMOTE=true as a cloud session", () => {
    expect(decide({ ...local, remote: "false" })).toEqual(decide(local));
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
  it("runs the script once, on startup and resume (WS-176 test 3), in exec form, with a timeout for an install", () => {
    const settings = claudeSettings(read(".claude/settings.json"));
    expect(settings.hooks?.SessionStart).toEqual([
      {
        matcher: "startup|resume",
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

describe("a cloud session (WS-176)", () => {
  const cloud = { remote: "true", checkout: "/work/opanel", dependencies: true };

  it("WS-176 test 1: runs the plain command, with or without the dependencies", () => {
    const expected = { action: "bootstrap", checkout: "/work/opanel", session: "cloud" };
    expect(decide(cloud)).toEqual(expected);
    expect(decide({ ...cloud, dependencies: false })).toEqual(expected);
  });

  it("WS-176 test 1: does nothing outside a checkout", () => {
    expect(decide({ ...cloud, checkout: undefined })).toEqual({ action: "none" });
  });

  it("WS-176 test 1: runs node --run bootstrap with no option in the cloud", () => {
    expect(bootstrapArgs("cloud")).toEqual(["--run", "bootstrap"]);
    expect(bootstrapArgs("local")).toEqual(["--run", "bootstrap", "--", "--if-needed"]);
  });

  it("WS-176 test 2: the report says what ran, and why", () => {
    const summary = ["Bootstrap summary:", "  database  done"].join("\n");
    const report = hookReport(summary, 0, "cloud");
    expect(report).toContain("cloud session");
    expect(report).toContain("`node --run bootstrap`");
    expect(report).not.toContain("--if-needed");
    expect(report).toContain(summary);
    expect(hookReport("", 0, "local")).toContain("node --run bootstrap -- --if-needed");
  });
});

describe("the cloud setup script (WS-176 test 7)", () => {
  const MARKER = "<!-- cloud-setup-script -->";

  /** The bash block right after the marker, in a doc. */
  function setupScript(file: string): string {
    const lines = read(file).split(/\r?\n/);
    const start = lines.indexOf(MARKER);
    if (start === -1 || lines[start + 1] !== "" || lines[start + 2] !== "```bash") {
      throw new Error(`no setup script in ${file}`);
    }
    const end = lines.indexOf("```", start + 3);
    return lines.slice(start + 3, end).join("\n");
  }

  it("is the same in doc 0009 and the contributing guide", () => {
    expect(setupScript("CONTRIBUTING.md")).toBe(
      setupScript("docs/canonical/0009-development-environment.md"),
    );
  });

  it("prepares everything but the database, pulls its image, and never fails", () => {
    const script = setupScript("docs/canonical/0009-development-environment.md");
    expect(script.split("\n")[0]).toBe("#!/bin/bash");
    expect(script).toContain("node --run bootstrap -- --skip-db || true");
    expect(script).toContain("docker compose pull db || true");
    expect(script).not.toMatch(/set -e|docker compose up|npm install -g pnpm/);
    expect(script.trimEnd().split("\n").at(-1)).toBe("exit 0");
  });
});
