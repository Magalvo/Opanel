// The decisions of `node --run bootstrap` (WS-174), with plain inputs. Docker, the network
// and the file system are left to the command itself, run by hand and in CI.
import { readFileSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

import {
  browserLocations,
  checkDevEnv,
  checkTestEnv,
  choosePort,
  containerFromInspect,
  dependenciesInstalled,
  dockerAction,
  envSource,
  formatSummary,
  mainCheckoutOf,
  migrationsPending,
  newDevEnv,
  newSecret,
  newTestEnv,
  parseEnv,
  parseOptions,
  planSteps,
  pnpmAction,
  recordedPort,
  type StepResult,
} from "./bootstrap";

const ROOT = path.resolve(import.meta.dirname, "..");
const read = (file: string) => readFileSync(path.join(ROOT, file), "utf8");

const NONE = { skipDb: false, skipBrowsers: false, ifNeeded: false, help: false };

const PLACEHOLDER = "change-me-local-development-secret-0123456789";

describe("options and steps (WS-174)", () => {
  it("WS-174 test 2: no option prepares everything", () => {
    expect(parseOptions([])).toEqual({
      skipDb: false,
      skipBrowsers: false,
      ifNeeded: false,
      help: false,
    });
  });

  it("WS-174 test 2: reads --skip-db, --skip-browsers and --help, after an optional --", () => {
    expect(parseOptions(["--", "--skip-db", "--skip-browsers"])).toEqual({
      skipDb: true,
      skipBrowsers: true,
      ifNeeded: false,
      help: false,
    });
    expect(parseOptions(["--help"])).toMatchObject({ help: true });
  });

  it("WS-174 test 2: refuses an unknown option and names it", () => {
    const parsed = parseOptions(["--skip-db", "--yes"]);
    expect(parsed).toHaveProperty("error");
    expect("error" in parsed && parsed.error).toContain("--yes");
  });

  it("WS-174 test 3: the steps keep their order, none skipped by default", () => {
    const steps = planSteps(NONE);
    expect(steps.map((step) => step.id)).toEqual([
      "pnpm",
      "dependencies",
      "database",
      "dev-env",
      "test-env",
      "migrations",
      "browser",
    ]);
    expect(steps.filter((step) => step.skip)).toEqual([]);
  });

  it("WS-174 test 3: --skip-db leaves out the database and the migrations", () => {
    const steps = planSteps({ ...NONE, skipDb: true });
    expect(steps.filter((step) => step.skip).map((step) => step.id)).toEqual([
      "database",
      "migrations",
    ]);
  });

  it("WS-174 test 3: --skip-browsers leaves out the browser", () => {
    const steps = planSteps({ ...NONE, skipBrowsers: true });
    expect(steps.filter((step) => step.skip).map((step) => step.id)).toEqual(["browser"]);
  });
});

describe("the database port (WS-174, B16)", () => {
  const freeExcept =
    (...taken: number[]) =>
    (port: number) =>
      Promise.resolve(!taken.includes(port));

  it("WS-174 test 4: the existing container's port, whatever is free", async () => {
    const isFree = () => Promise.reject(new Error("not asked"));
    expect(await choosePort({ containerPort: 5433, isFree })).toBe(5433);
  });

  it("WS-174 test 4: else 5432 when free", async () => {
    expect(await choosePort({ isFree: freeExcept() })).toBe(5432);
  });

  it("WS-174 test 4: else the next free port", async () => {
    expect(await choosePort({ isFree: freeExcept(5432) })).toBe(5433);
    expect(await choosePort({ isFree: freeExcept(5432, 5433, 5434) })).toBe(5435);
  });

  it("WS-174 test 4: gives up, naming the variable, when no port up to 5532 is free", async () => {
    await expect(choosePort({ isFree: () => Promise.resolve(false) })).rejects.toThrow(
      /OPANEL_DB_PORT/,
    );
  });

  function inspect(state: Record<string, unknown>, hostPort = "5433"): string {
    return JSON.stringify([
      {
        Id: "95272aacbfdd0000",
        State: state,
        HostConfig: {
          PortBindings: { "5432/tcp": [{ HostIp: "127.0.0.1", HostPort: hostPort }] },
        },
      },
    ]);
  }

  it("WS-174 test 5: reads a running, healthy container", () => {
    expect(
      containerFromInspect(inspect({ Status: "running", Health: { Status: "healthy" } })),
    ).toEqual({ id: "95272aacbfdd0000", port: 5433, running: true, healthy: true });
  });

  it("WS-174 test 5: reads a stopped or starting container", () => {
    expect(
      containerFromInspect(inspect({ Status: "exited", Health: { Status: "unhealthy" } }, "5432")),
    ).toEqual({ id: "95272aacbfdd0000", port: 5432, running: false, healthy: false });
    expect(
      containerFromInspect(inspect({ Status: "running", Health: { Status: "starting" } })),
    ).toMatchObject({ running: true, healthy: false });
  });

  it("WS-174 test 5: no container, or no published port", () => {
    expect(containerFromInspect("[]")).toBeUndefined();
    expect(containerFromInspect("not json")).toBeUndefined();
    const unpublished = JSON.stringify([
      { Id: "abc", State: { Status: "running" }, HostConfig: { PortBindings: {} } },
    ]);
    expect(containerFromInspect(unpublished)).toMatchObject({ id: "abc", port: undefined });
  });
});

describe("the env files (WS-174)", () => {
  const example = read(".env.example");

  it("WS-174 test 6: a new .env keeps the example, with a secret and the port", () => {
    const secret = newSecret();
    const env = parseEnv(newDevEnv(example, 5433, secret));

    expect(env.get("BETTER_AUTH_SECRET")).toBe(secret);
    expect(env.get("DATABASE_URL")).toBe("postgres://opanel:opanel@localhost:5433/opanel");
    expect(env.get("OPANEL_DB_PORT")).toBe("5433");
    expect(env.get("APP_URL")).toBe(parseEnv(example).get("APP_URL"));
    expect(checkDevEnv(newDevEnv(example, 5433, secret), 5433)).toEqual([]);
  });

  it("WS-174 test 6: the secret is random, long enough, never the placeholder", () => {
    const first = newSecret();
    const second = newSecret();

    expect(first).not.toBe(second);
    expect(first.length).toBeGreaterThanOrEqual(32);
    expect(parseEnv(example).get("BETTER_AUTH_SECRET")).toBe(PLACEHOLDER);
    expect(newDevEnv(example, 5432, first)).not.toContain(PLACEHOLDER);
  });

  it("WS-174 test 7: an existing .env on the right port has nothing to report", () => {
    const text = "DATABASE_URL=postgres://u:p@localhost:5433/mine\nOPANEL_DB_PORT=5433\n";
    expect(checkDevEnv(text, 5433)).toEqual([]);
  });

  it("WS-174 test 7: an existing .env without OPANEL_DB_PORT names the line to add", () => {
    const text = "DATABASE_URL=postgres://opanel:opanel@localhost:5433/opanel\n";
    expect(checkDevEnv(text, 5433)).toEqual([expect.stringContaining("OPANEL_DB_PORT=5433")]);
  });

  it("WS-174 test 7: an existing .env on another port names what to change", () => {
    const text = "DATABASE_URL=postgres://opanel:opanel@localhost/opanel\nOPANEL_DB_PORT=5432\n";
    const warnings = checkDevEnv(text, 5433);

    expect(warnings).toHaveLength(2);
    expect(warnings.join("\n")).toContain("DATABASE_URL");
    expect(warnings.join("\n")).toContain("OPANEL_DB_PORT");
    expect(warnings.join("\n")).toContain("5433");
  });

  it("WS-174 test 8: a new .env.test.local names both test databases on the port", () => {
    const env = parseEnv(newTestEnv(5433));

    expect(env.get("DATABASE_URL")).toBe("postgres://opanel:opanel@localhost:5433/opanel_test");
    expect(env.get("E2E_DATABASE_URL")).toBe(
      "postgres://opanel:opanel@localhost:5433/opanel_e2e_test",
    );
    expect(checkTestEnv(newTestEnv(5433), 5433)).toEqual([]);
  });

  it("WS-174 test 8: an existing .env.test.local on another port, or without a URL", () => {
    expect(checkTestEnv(newTestEnv(5432), 5433)).toHaveLength(2);
    const warnings = checkTestEnv(
      "DATABASE_URL=postgres://opanel:opanel@localhost:5433/opanel_test\n",
      5433,
    );
    expect(warnings).toEqual([expect.stringContaining("E2E_DATABASE_URL")]);
  });

  it("WS-174 test 8: parseEnv reads the dotenv lines the repository uses", () => {
    const env = parseEnv('# comment\nA=1\n\nB="two words"\n  # C=3\nexport D=4\nE=\n');
    expect([...env]).toEqual([
      ["A", "1"],
      ["B", "two words"],
      ["D", "4"],
      ["E", ""],
    ]);
  });
});

describe("the browser and the migrations (WS-174)", () => {
  it("WS-174 test 9: reads every install location of Playwright's dry run", () => {
    const dryRun = [
      "Chrome for Testing 153.0.8010.12 (playwright chromium v1243)",
      "  Install location:    C:\\Users\\me\\AppData\\Local\\ms-playwright\\chromium-1243",
      "  Download url:        https://cdn.playwright.dev/x.zip",
      "",
      "FFmpeg (playwright ffmpeg v1011)",
      "  Install location:    /home/me/.cache/ms-playwright/ffmpeg-1011",
    ].join("\r\n");

    expect(browserLocations(dryRun)).toEqual([
      "C:\\Users\\me\\AppData\\Local\\ms-playwright\\chromium-1243",
      "/home/me/.cache/ms-playwright/ffmpeg-1011",
    ]);
    expect(browserLocations("nothing useful")).toEqual([]);
  });

  it("WS-174 test 10: migrations are pending until every journal entry is applied", () => {
    expect(migrationsPending("30\n", 30)).toBe(false);
    expect(migrationsPending("29", 30)).toBe(true);
    expect(migrationsPending("", 30)).toBe(true);
    expect(migrationsPending('ERROR: relation "drizzle.__drizzle_migrations"', 30)).toBe(true);
  });
});

describe("the summary (WS-174)", () => {
  const all = (status: StepResult["status"]): StepResult[] =>
    planSteps(NONE).map((step) => ({
      id: step.id,
      label: step.label,
      status,
    }));

  it("WS-174 test 11: names every step and its status", () => {
    const summary = formatSummary(all("already done"), []);

    for (const step of all("already done")) {
      expect(summary).toMatch(new RegExp(`${step.label}\\s+already done`));
    }
    expect(summary).not.toContain("Next step");
  });

  it("WS-174 test 11: lists the warnings and the failure's next step", () => {
    const results = all("not run").map((result, index): StepResult =>
      index === 0
        ? { ...result, status: "done" }
        : index === 1
          ? { ...result, status: "failed" }
          : result,
    );
    const summary = formatSummary(results, ["a warning"], "Docker is not running: start it.");

    expect(summary).toContain("a warning");
    expect(summary).toContain("failed");
    expect(summary).toContain("not run");
    expect(summary).toContain("Next step: Docker is not running: start it.");
  });

  it("WS-174 test 11: a detail follows its status", () => {
    const summary = formatSummary(
      [{ id: "dev-env", label: "dev env file", status: "done", detail: ".env written" }],
      [],
    );
    expect(summary).toMatch(/dev env file\s+done\s+\.env written/);
  });
});

describe("the committed files (WS-174)", () => {
  /** The text of one job of ci.yml, from its key to the next job's. */
  function job(name: string): string {
    // A Windows checkout may have CRLF line endings.
    const workflow = read(".github/workflows/ci.yml").replace(/\r\n/g, "\n");
    const start = workflow.indexOf(`\n  ${name}:\n`);
    if (start === -1) throw new Error(`no job ${name}`);
    const rest = workflow.slice(start + 1);
    const next = /\n {2}[a-z0-9-]+:\n/.exec(rest.slice(1));
    return next ? rest.slice(0, next.index + 1) : rest;
  }

  it("WS-174 test 12: CI's vitest job prepares itself with the command", () => {
    const vitest = job("vitest");

    expect(vitest).toContain("node --run bootstrap");
    expect(vitest).not.toContain("pnpm install");
    expect(vitest).not.toContain("docker compose up");
    expect(vitest).not.toContain("pnpm/action-setup");
    expect(vitest).toContain("pnpm test");
  });

  it("WS-174 test 13: node --run bootstrap runs the shim", () => {
    const scripts = (JSON.parse(read("package.json")) as { scripts: Record<string, string> })
      .scripts;
    expect(scripts.bootstrap).toBe("node scripts/run-bootstrap.mjs");
    expect(read("scripts/run-bootstrap.mjs")).toContain("./bootstrap.ts");
  });

  it("WS-174 test 13: Compose and .env.example name the recorded port", () => {
    expect(read("compose.yaml")).toContain("${OPANEL_DB_PORT:-5432}");
    expect(read(".env.example")).toMatch(/^# OPANEL_DB_PORT=5432$/m);
  });
});

describe("worktrees (WS-175)", () => {
  const MAIN = path.resolve("/work/opanel");
  const TREE = path.resolve("/work/opanel/.claude/worktrees/wi-1");
  const GITDIR = path.join(MAIN, ".git", "worktrees", "wi-1");

  function reader(files: Record<string, string>) {
    return (file: string) => files[path.resolve(file)];
  }

  it("WS-175 test 1: .worktreeinclude lists the env files, and git ignores them", () => {
    const listed = read(".worktreeinclude")
      .split("\n")
      .map((line) => line.trim())
      .filter((line) => line !== "" && !line.startsWith("#"));
    expect(listed).toEqual([".env", ".env.test.local"]);
    const ignored = read(".gitignore")
      .split("\n")
      .map((line) => line.trim());
    expect(ignored).toContain(".env*");
    expect(ignored).not.toContain("!.env");
    expect(ignored).not.toContain("!.env.test.local");
  });

  it("WS-175 test 2: a main checkout, whose .git is a folder, has no main checkout", () => {
    expect(mainCheckoutOf(MAIN, reader({}))).toBeUndefined();
  });

  it("WS-175 test 2: a linked worktree names the folder of the common .git", () => {
    const files = {
      [path.join(TREE, ".git")]: `gitdir: ${GITDIR.replaceAll("\\", "/")}\n`,
      [path.join(GITDIR, "commondir")]: "../..\n",
    };
    expect(mainCheckoutOf(TREE, reader(files))).toBe(MAIN);
  });

  it("WS-175 test 2: a relative gitdir is read from the checkout", () => {
    const files = {
      [path.join(TREE, ".git")]: "gitdir: ../../../.git/worktrees/wi-1",
      [path.join(GITDIR, "commondir")]: "../..",
    };
    expect(mainCheckoutOf(TREE, reader(files))).toBe(MAIN);
  });

  it("WS-175 test 2: a .git file without commondir (a submodule) is no worktree", () => {
    const files = { [path.join(TREE, ".git")]: `gitdir: ${GITDIR}` };
    expect(mainCheckoutOf(TREE, reader(files))).toBeUndefined();
  });

  it("WS-175 test 3: a missing env file is copied from the main checkout when it has one", () => {
    expect(envSource({ exists: false, inMain: true })).toBe("copy");
    expect(envSource({ exists: false, inMain: false })).toBe("generate");
    expect(envSource({ exists: true, inMain: true })).toBe("keep");
    expect(envSource({ exists: true, inMain: false })).toBe("keep");
  });
});

describe("--if-needed (WS-175)", () => {
  it("WS-175 test 4: reads --if-needed", () => {
    expect(parseOptions(["--", "--if-needed"])).toEqual({ ...NONE, ifNeeded: true });
  });

  it("WS-175 test 4: leaves out the migrations and the browser", () => {
    const skipped = (options: typeof NONE) =>
      planSteps(options)
        .filter((step) => step.skip)
        .map((step) => step.id);
    expect(skipped({ ...NONE, ifNeeded: true })).toEqual(["migrations", "browser"]);
    expect(skipped({ ...NONE, ifNeeded: true, skipDb: true })).toEqual([
      "database",
      "migrations",
      "browser",
    ]);
  });

  it("WS-175 test 5: dependencies count as installed only when pnpm's lock matches", () => {
    expect(dependenciesInstalled(undefined, "a", false)).toBe(false);
    expect(dependenciesInstalled("a", "a", false)).toBe(true);
    expect(dependenciesInstalled("a", "b", false)).toBe(false);
  });

  it("WS-175 test 5: with --if-needed, only when they are missing", () => {
    expect(dependenciesInstalled(undefined, "a", true)).toBe(false);
    expect(dependenciesInstalled("a", "b", true)).toBe(true);
  });

  it("WS-175 test 6: the recorded port is OPANEL_DB_PORT, else DATABASE_URL's", () => {
    expect(recordedPort("OPANEL_DB_PORT=5434\nDATABASE_URL=postgres://a@localhost:5433/x")).toBe(
      5434,
    );
    expect(recordedPort("DATABASE_URL=postgres://a@localhost:5433/x")).toBe(5433);
    expect(recordedPort("DATABASE_URL=postgres://a@localhost/x")).toBe(5432);
    expect(recordedPort("APP_URL=http://localhost:3000")).toBeUndefined();
    expect(recordedPort(undefined)).toBeUndefined();
    expect(recordedPort("OPANEL_DB_PORT=nope")).toBeUndefined();
  });

  it("WS-175 test 6: the container's port first, then the recorded one, never searched", async () => {
    const isFree = () => Promise.reject(new Error("not asked"));
    expect(await choosePort({ containerPort: 5433, recordedPort: 5434, isFree })).toBe(5433);
    expect(await choosePort({ recordedPort: 5434, isFree })).toBe(5434);
  });
});

describe("cloud sessions (WS-176)", () => {
  const facts = { cli: true, daemon: true, remote: false };

  it("WS-176 test 4: Docker is ready when its daemon answers, in a cloud session or not", () => {
    expect(dockerAction(facts)).toBe("ready");
    expect(dockerAction({ ...facts, remote: true })).toBe("ready");
  });

  it("WS-176 test 4: no docker command is Docker missing, everywhere", () => {
    expect(dockerAction({ ...facts, cli: false, daemon: false })).toBe("missing");
    expect(dockerAction({ ...facts, cli: false, daemon: false, remote: true })).toBe("missing");
  });

  it("WS-176 test 4: a stopped daemon is started only in a cloud session", () => {
    expect(dockerAction({ ...facts, daemon: false })).toBe("not running");
    expect(dockerAction({ ...facts, daemon: false, remote: true })).toBe("start daemon");
  });

  it("WS-176 test 5: corepack missing is installed with npm", () => {
    expect(pnpmAction({ corepack: false, pnpmVersion: "", wanted: "10.1.0" })).toBe(
      "install corepack",
    );
    expect(pnpmAction({ corepack: false, pnpmVersion: "10.1.0", wanted: "10.1.0" })).toBe(
      "install corepack",
    );
  });

  it("WS-176 test 5: the shim of the wanted version is enough; any other enables corepack", () => {
    const wanted = "10.1.0";
    expect(pnpmAction({ corepack: true, pnpmVersion: wanted, wanted })).toBe("already");
    expect(pnpmAction({ corepack: true, pnpmVersion: "9.15.0", wanted })).toBe("enable");
    expect(pnpmAction({ corepack: true, pnpmVersion: "", wanted })).toBe("enable");
  });

  it("WS-176 test 6: runs bare pnpm only for its version, and never installs pnpm", () => {
    const source = read("scripts/bootstrap.ts");
    const bare = [...source.matchAll(/run\(\s*"pnpm",\s*\[([^\]]*)\]/g)].map((match) => match[1]);
    expect(bare).toEqual(['"--version"']);
    expect(source).toMatch(/run\("npm", \["install", "-g", "corepack"\]/);
    expect(source).not.toMatch(/"install",\s*"-g",\s*"pnpm/);
    for (const match of source.matchAll(/run\(\s*"corepack",\s*\[\s*"([^"]+)"/g)) {
      expect(["--version", "enable", "pnpm"]).toContain(match[1]);
    }
  });
});
