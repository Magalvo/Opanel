// `node --run bootstrap` (WS-174, WT-21): prepares the checkout it runs in, from a fresh clone
// to a passing `pnpm check` and `pnpm test`. Runs before any dependency is installed, so it
// imports only Node.js built-ins (no Zod: its options and the env files it reads are checked
// by hand), and uses only TypeScript that Node.js can strip. Idempotent and not destructive:
// it never overwrites an env file, never recreates or removes a container, never drops a
// database (doc 0009 section 3).
//
// The decisions are pure and exported for scripts/bootstrap.test.ts; `main` does the rest.
import { spawnSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { constants, copyFileSync, existsSync, readFileSync, writeFileSync } from "node:fs";
import { connect, createServer } from "node:net";
import path from "node:path";

// ---------------------------------------------------------------------------------------
// Decisions
// ---------------------------------------------------------------------------------------

export interface Options {
  readonly skipDb: boolean;
  readonly skipBrowsers: boolean;
  /** For the session-start hook (WS-175): only what is missing or down. */
  readonly ifNeeded: boolean;
  readonly help: boolean;
}

/** The command's options, or the error that names an unknown one. */
export function parseOptions(argv: readonly string[]): Options | { readonly error: string } {
  let skipDb = false;
  let skipBrowsers = false;
  let ifNeeded = false;
  let help = false;
  for (const argument of argv) {
    if (argument === "--") continue;
    else if (argument === "--skip-db") skipDb = true;
    else if (argument === "--skip-browsers") skipBrowsers = true;
    else if (argument === "--if-needed") ifNeeded = true;
    else if (argument === "--help" || argument === "-h") help = true;
    else return { error: `Unknown option ${argument}. Run \`node --run bootstrap -- --help\`.` };
  }
  return { skipDb, skipBrowsers, ifNeeded, help };
}

export type StepId =
  "pnpm" | "dependencies" | "database" | "dev-env" | "test-env" | "migrations" | "browser";

export interface PlannedStep {
  readonly id: StepId;
  readonly label: string;
  readonly skip: boolean;
}

/**
 * The steps in order. The database comes before the env files: the port it runs on is the
 * one they record. `--if-needed` leaves out the migrations, which would change the shared
 * database under other worktrees, and the browser, a large download (WS-175).
 */
export function planSteps(options: Options): PlannedStep[] {
  return [
    { id: "pnpm", label: "pnpm", skip: false },
    { id: "dependencies", label: "dependencies", skip: false },
    { id: "database", label: "database", skip: options.skipDb },
    { id: "dev-env", label: "dev env file", skip: false },
    { id: "test-env", label: "test env file", skip: false },
    { id: "migrations", label: "migrations", skip: options.skipDb || options.ifNeeded },
    { id: "browser", label: "browser", skip: options.skipBrowsers || options.ifNeeded },
  ];
}

export const DEFAULT_PORT = 5432;
const LAST_PORT = 5532;

/**
 * The database port (WT-21 decision 4): the existing container's; else 5432 when free; else
 * the next free one. An env file that names another port gets a warning, never a change.
 * With `--if-needed`, the recorded port comes before the search (decision 6, WS-175).
 */
export async function choosePort(input: {
  readonly containerPort?: number | undefined;
  readonly recordedPort?: number | undefined;
  readonly isFree: (port: number) => Promise<boolean>;
}): Promise<number> {
  if (input.containerPort !== undefined) return input.containerPort;
  if (input.recordedPort !== undefined) return input.recordedPort;
  for (let port = DEFAULT_PORT; port <= LAST_PORT; port += 1) {
    if (await input.isFree(port)) return port;
  }
  throw new Error(
    `No free port from ${String(DEFAULT_PORT)} to ${String(LAST_PORT)} for PostgreSQL: ` +
      "free one, or set OPANEL_DB_PORT in .env to a free port, then run the command again.",
  );
}

export interface Container {
  readonly id: string;
  readonly port: number | undefined;
  readonly running: boolean;
  readonly healthy: boolean;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function field(value: unknown, ...keys: string[]): unknown {
  let current = value;
  for (const key of keys) {
    if (!isRecord(current)) return undefined;
    current = current[key];
  }
  return current;
}

/** The database container from the output of `docker inspect`, if there is one. */
export function containerFromInspect(json: string): Container | undefined {
  let parsed: unknown;
  try {
    parsed = JSON.parse(json);
  } catch {
    return undefined;
  }
  const first: unknown = Array.isArray(parsed) ? parsed[0] : undefined;
  const id = field(first, "Id");
  if (typeof id !== "string") return undefined;
  const bindings = field(first, "HostConfig", "PortBindings", "5432/tcp");
  const hostPort: unknown = Array.isArray(bindings) ? field(bindings[0], "HostPort") : undefined;
  const port = typeof hostPort === "string" ? toPort(hostPort) : undefined;
  return {
    id,
    port,
    running: field(first, "State", "Status") === "running",
    healthy: field(first, "State", "Health", "Status") === "healthy",
  };
}

function toPort(text: string | undefined): number | undefined {
  if (text === undefined || !/^\d{1,5}$/.test(text)) return undefined;
  const port = Number(text);
  return port >= 1 && port <= 65535 ? port : undefined;
}

/** The variables of a dotenv file, in order: `KEY=value`, comments and blanks ignored. */
export function parseEnv(text: string): Map<string, string> {
  const variables = new Map<string, string>();
  for (const line of text.split(/\r?\n/)) {
    const match = /^\s*(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*?)\s*$/.exec(line);
    if (match?.[1] === undefined) continue;
    const raw = match[2] ?? "";
    const quoted = /^(["'])(.*)\1$/.exec(raw);
    variables.set(match[1], quoted?.[2] ?? raw);
  }
  return variables;
}

/** The port an env file records: `OPANEL_DB_PORT`, else the port of `DATABASE_URL`. */
export function recordedPort(text: string | undefined): number | undefined {
  if (text === undefined) return undefined;
  const env = parseEnv(text);
  const variable = env.get("OPANEL_DB_PORT");
  if (variable !== undefined) return toPort(variable);
  const url = env.get("DATABASE_URL");
  return url === undefined ? undefined : urlPort(url);
}

/**
 * The main checkout of a linked worktree, whose `.git` is a file `gitdir: <dir>` and whose
 * `<dir>/commondir` names the shared `.git` folder; undefined for a main checkout (its `.git`
 * is a folder) or a submodule (no `commondir`). `read` gives a file's text, or undefined.
 */
export function mainCheckoutOf(
  root: string,
  read: (file: string) => string | undefined,
): string | undefined {
  const dotGit = read(path.join(root, ".git"));
  const gitDir = dotGit === undefined ? undefined : /^gitdir:\s*(.+?)\s*$/m.exec(dotGit)?.[1];
  if (gitDir === undefined) return undefined;
  const absolute = path.resolve(root, gitDir);
  const common = read(path.join(absolute, "commondir"))?.trim();
  if (common === undefined || common === "") return undefined;
  return path.dirname(path.resolve(absolute, common));
}

/** Where a missing env file comes from: kept, copied from the main checkout, or generated. */
export function envSource(input: {
  readonly exists: boolean;
  readonly inMain: boolean;
}): "keep" | "copy" | "generate" {
  if (input.exists) return "keep";
  return input.inMain ? "copy" : "generate";
}

/**
 * Whether the dependencies count as installed: pnpm's copy of the lockfile equals the
 * lockfile; with `--if-needed`, only that pnpm installed them at all (WS-175).
 */
export function dependenciesInstalled(
  installedLock: string | undefined,
  lockfile: string | undefined,
  ifNeeded: boolean,
): boolean {
  if (installedLock === undefined) return false;
  return ifNeeded || installedLock === lockfile;
}

/** A random session secret: 32 bytes, base64url. */
export function newSecret(): string {
  return randomBytes(32).toString("base64url");
}

function databaseUrl(port: number, database: string): string {
  return `postgres://opanel:opanel@localhost:${String(port)}/${database}`;
}

/** Sets `KEY=value` on the line that sets or comments out KEY, else at the end. */
function setVariable(text: string, key: string, value: string): string {
  const line = new RegExp(`^(?:# ?)?${key}=.*$`, "m");
  return line.test(text)
    ? text.replace(line, () => `${key}=${value}`)
    : `${text.replace(/\n*$/, "\n")}${key}=${value}\n`;
}

/** A new dev env file: the example, with a random secret and the database port. */
export function newDevEnv(example: string, port: number, secret: string): string {
  let text = setVariable(example, "DATABASE_URL", databaseUrl(port, "opanel"));
  text = setVariable(text, "BETTER_AUTH_SECRET", secret);
  return setVariable(text, "OPANEL_DB_PORT", String(port));
}

/** A new `.env.test.local`: the two test databases on the port. */
export function newTestEnv(port: number): string {
  return [
    "# Written by `node --run bootstrap` (WS-174): this checkout's database port, for the",
    "# integration and end-to-end tests, which load this file before .env.test. Ignored by",
    "# git. A variable set in the shell still wins.",
    `DATABASE_URL=${databaseUrl(port, "opanel_test")}`,
    `E2E_DATABASE_URL=${databaseUrl(port, "opanel_e2e_test")}`,
    "",
  ].join("\n");
}

function urlPort(url: string): number | undefined {
  if (!URL.canParse(url)) return undefined;
  const parsed = new URL(url);
  return parsed.port === "" ? DEFAULT_PORT : toPort(parsed.port);
}

function checkUrls(file: string, text: string, port: number, wanted: Record<string, string>) {
  const env = parseEnv(text);
  const warnings: string[] = [];
  for (const [key, url] of Object.entries(wanted)) {
    const value = env.get(key);
    if (value === undefined) {
      warnings.push(`${file} has no ${key}: add the line \`${key}=${url}\`.`);
    } else if (urlPort(value) !== port) {
      warnings.push(
        `${file}: ${key} is not on port ${String(port)}, where the database is: change its port.`,
      );
    }
  }
  return { env, warnings };
}

/** What an existing `.env` lacks for the port; the file itself is never changed. */
export function checkDevEnv(text: string, port: number): string[] {
  const { env, warnings } = checkUrls(".env", text, port, {
    DATABASE_URL: databaseUrl(port, "opanel"),
  });
  const recorded = env.get("OPANEL_DB_PORT");
  if (recorded === undefined) {
    warnings.push(
      `.env has no OPANEL_DB_PORT: add the line \`OPANEL_DB_PORT=${String(port)}\`, so a bare ` +
        "`docker compose up -d` keeps the port.",
    );
  } else if (toPort(recorded) !== port) {
    warnings.push(
      `.env sets OPANEL_DB_PORT=${recorded}, but the database is on port ${String(port)}: ` +
        `change it to ${String(port)}.`,
    );
  }
  return warnings;
}

/** What an existing `.env.test.local` lacks for the port; the file is never changed. */
export function checkTestEnv(text: string, port: number): string[] {
  return checkUrls(".env.test.local", text, port, {
    DATABASE_URL: databaseUrl(port, "opanel_test"),
    E2E_DATABASE_URL: databaseUrl(port, "opanel_e2e_test"),
  }).warnings;
}

/** The install locations in the output of `playwright install --dry-run`. */
export function browserLocations(dryRun: string): string[] {
  return [...dryRun.matchAll(/^\s*Install location:\s*(.+?)\s*$/gm)].map((match) => match[1] ?? "");
}

/** Whether migrations are pending, from `psql`'s count of applied ones. */
export function migrationsPending(appliedOutput: string, journalEntries: number): boolean {
  const text = appliedOutput.trim();
  return !/^\d+$/.test(text) || Number(text) < journalEntries;
}

export type Status = "done" | "already done" | "skipped" | "failed" | "not run";

export interface StepResult {
  readonly id: StepId;
  readonly label: string;
  readonly status: Status;
  readonly detail?: string;
}

/** The summary printed at the end: each step, the warnings, and the next step. */
export function formatSummary(
  results: readonly StepResult[],
  warnings: readonly string[],
  failure?: string,
): string {
  const width = Math.max(...results.map((result) => result.label.length)) + 2;
  const lines = ["", "Bootstrap summary:"];
  for (const result of results) {
    const status = result.detail === undefined ? result.status : result.status.padEnd(14);
    lines.push(`  ${result.label.padEnd(width)}${status}${result.detail ?? ""}`.trimEnd());
  }
  if (warnings.length > 0) {
    lines.push("", "Warnings:", ...warnings.map((warning) => `  - ${warning}`));
  }
  if (failure !== undefined) lines.push("", `Next step: ${failure}`);
  return lines.join("\n");
}

// ---------------------------------------------------------------------------------------
// Effects
// ---------------------------------------------------------------------------------------

const ROOT = path.resolve(import.meta.dirname, "..");
const PROJECT_LABELS = [
  "--filter",
  "label=com.docker.compose.project=opanel-dev",
  "--filter",
  "label=com.docker.compose.service=db",
];
const HEALTH_TIMEOUT_SECONDS = 60;

const HELP = `Usage: node --run bootstrap [-- options]

Prepares this checkout: pnpm, dependencies, PostgreSQL through Docker Compose on a free port,
the env files (.env and .env.test.local, never overwritten), the migrations and the
end-to-end browser. Safe to run again at any time.

In a linked worktree, a missing env file is copied from the main checkout when it has one.

Options:
  --skip-db        leave out the database and the migrations
  --skip-browsers  leave out the end-to-end browser
  --if-needed      only install missing dependencies and start a stopped database on its
                   recorded port; no migrations, no browser (the session-start hook)
  --help           show this text`;

class StepFailure extends Error {}

function say(text: string): void {
  process.stdout.write(`${text}
`);
}

interface RunResult {
  readonly ok: boolean;
  readonly stdout: string;
}

/**
 * Runs a command in the checkout. On Windows, corepack and pnpm are `.cmd` shims, which
 * only a shell runs; their arguments here never need quoting.
 */
function run(
  command: string,
  args: readonly string[],
  options: { readonly show?: boolean; readonly env?: Record<string, string> } = {},
): RunResult {
  const shell = process.platform === "win32" && (command === "corepack" || command === "pnpm");
  const env = { ...process.env, COREPACK_ENABLE_DOWNLOAD_PROMPT: "0", ...options.env };
  const stdio = options.show === true ? "inherit" : "pipe";
  const result = shell
    ? spawnSync([command, ...args].join(" "), { cwd: ROOT, env, stdio, shell, encoding: "utf8" })
    : spawnSync(command, args, { cwd: ROOT, env, stdio, encoding: "utf8" });
  return {
    ok: result.error === undefined && result.status === 0,
    stdout: typeof result.stdout === "string" ? result.stdout : "",
  };
}

function file(name: string): string {
  return path.join(ROOT, name);
}

function readIfExists(name: string): string | undefined {
  return readText(file(name));
}

/** A file's text; undefined when it is missing or is a folder. */
function readText(absolute: string): string | undefined {
  try {
    return readFileSync(absolute, "utf8");
  } catch {
    return undefined;
  }
}

/** The main checkout's copy of an env file, when this checkout is a linked worktree. */
function mainCopy(name: string): string | undefined {
  const main = mainCheckoutOf(ROOT, readText);
  if (main === undefined) return undefined;
  const copy = path.join(main, name);
  return existsSync(copy) ? copy : undefined;
}

/** Whether nothing accepts connections on the port and it can be listened on. */
async function isPortFree(port: number): Promise<boolean> {
  const answers = await new Promise<boolean>((resolve) => {
    const socket = connect({ port, host: "localhost", autoSelectFamily: true });
    socket.setTimeout(1000);
    socket.once("connect", () => {
      socket.destroy();
      resolve(true);
    });
    socket.once("timeout", () => {
      socket.destroy();
      resolve(false);
    });
    socket.once("error", () => {
      resolve(false);
    });
  });
  if (answers) return false;
  return new Promise<boolean>((resolve) => {
    const server = createServer();
    server.once("error", () => {
      resolve(false);
    });
    server.listen(port, "127.0.0.1", () => {
      server.close(() => {
        resolve(true);
      });
    });
  });
}

function findContainer(): Container | undefined {
  const listed = run("docker", ["ps", "-aq", ...PROJECT_LABELS]);
  const id = listed.ok ? listed.stdout.trim().split(/\s+/)[0] : undefined;
  if (id === undefined || id === "") return undefined;
  const inspected = run("docker", ["inspect", id]);
  return inspected.ok ? containerFromInspect(inspected.stdout) : undefined;
}

function sleep(milliseconds: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, milliseconds));
}

async function waitHealthy(id: string): Promise<void> {
  for (let second = 0; second < HEALTH_TIMEOUT_SECONDS; second += 1) {
    const inspected = run("docker", ["inspect", id]);
    if (inspected.ok && containerFromInspect(inspected.stdout)?.healthy === true) return;
    await sleep(1000);
  }
  throw new StepFailure(
    `PostgreSQL did not become healthy within ${String(HEALTH_TIMEOUT_SECONDS)} seconds: ` +
      "read `docker compose logs db`, then run the command again.",
  );
}

/** The state shared by the steps of one run. */
interface RunState {
  readonly options: Options;
  readonly warnings: string[];
  port?: number;
  container?: Container | undefined;
}

interface Outcome {
  readonly status: "done" | "already done" | "skipped";
  readonly detail?: string;
}

async function resolvePort(state: RunState): Promise<number> {
  if (state.port === undefined) {
    state.container ??= findContainer();
    if (state.container !== undefined && state.container.port === undefined) {
      throw new StepFailure(
        "The opanel-dev database container publishes no port, so no env file can name it: " +
          "recreate it with `docker compose up -d` when no other checkout is using it, then " +
          "run the command again.",
      );
    }
    const mainEnv = mainCopy(".env");
    state.port = await choosePort({
      containerPort: state.container?.port,
      recordedPort: state.options.ifNeeded
        ? recordedPort(readIfExists(".env") ?? (mainEnv && readText(mainEnv)))
        : undefined,
      isFree: isPortFree,
    });
  }
  return state.port;
}

function packageManagerVersion(): string {
  const manifest: unknown = JSON.parse(readFileSync(file("package.json"), "utf8"));
  const value = field(manifest, "packageManager");
  return typeof value === "string" ? (value.split("@")[1]?.split("+")[0] ?? "") : "";
}

/**
 * Copies a missing env file from the main checkout when this is a linked worktree and the
 * main checkout has it (WT-21 decision 5); resolves to its text, or undefined.
 */
function copyFromMain(name: string): string | undefined {
  const copy = mainCopy(name);
  const source = envSource({
    exists: readIfExists(name) !== undefined,
    inMain: copy !== undefined,
  });
  if (source !== "copy" || copy === undefined) return undefined;
  // COPYFILE_EXCL: never overwrite, even a file created since it was checked.
  copyFileSync(copy, file(name), constants.COPYFILE_EXCL);
  return readIfExists(name);
}

const STEPS: Record<StepId, (state: RunState) => Promise<Outcome> | Outcome> = {
  pnpm(state) {
    const version = packageManagerVersion();
    if (!run("corepack", ["--version"]).ok) {
      throw new StepFailure(
        "corepack not found: install it with `npm install -g corepack`, then run the command again.",
      );
    }
    if (run("pnpm", ["--version"]).stdout.trim() === version) {
      return { status: "already done", detail: `pnpm ${version}` };
    }
    if (!run("corepack", ["enable", "pnpm"], { show: true }).ok) {
      state.warnings.push(
        "`corepack enable pnpm` failed, often for lack of rights on Node.js's folder: use " +
          "`corepack pnpm <script>` for `pnpm <script>`, or run `corepack enable pnpm` as an " +
          "administrator.",
      );
      return { status: "done", detail: `pnpm ${version} through corepack only` };
    }
    return { status: "done", detail: `pnpm ${version}` };
  },

  dependencies(state) {
    const installed = readIfExists(path.join("node_modules", ".pnpm", "lock.yaml"));
    if (dependenciesInstalled(installed, readIfExists("pnpm-lock.yaml"), state.options.ifNeeded)) {
      return { status: "already done" };
    }
    if (!run("corepack", ["pnpm", "install", "--frozen-lockfile"], { show: true }).ok) {
      throw new StepFailure(
        "`pnpm install` failed: fix what its output above says, then run the command again.",
      );
    }
    return { status: "done" };
  },

  async database(state) {
    let problem: string | undefined;
    if (!run("docker", ["--version"]).ok) {
      problem =
        "Docker not found: install Docker Desktop (or Docker Engine with Compose), then run " +
        "the command again; or run `node --run bootstrap -- --skip-db`.";
    } else if (!run("docker", ["version", "--format", "{{.Server.Version}}"]).ok) {
      problem = "Docker is not running: start Docker, then run the command again.";
    }
    if (problem !== undefined) {
      // A session-start hook must still copy the env files (WS-175).
      if (!state.options.ifNeeded) throw new StepFailure(problem);
      state.warnings.push(problem);
      return { status: "skipped", detail: "no Docker" };
    }
    state.container = findContainer();
    const chosen = await resolvePort(state);
    const detail = `port ${String(chosen)}`;
    const container = state.container;
    if (container?.running === true && container.healthy) {
      return { status: "already done", detail };
    }
    if (container !== undefined) {
      // Started as it is, never recreated: it may belong to another checkout (WS-174).
      if (!container.running && !run("docker", ["start", container.id], { show: true }).ok) {
        throw new StepFailure(
          "`docker start` failed: read its output above, then run the command again.",
        );
      }
      await waitHealthy(container.id);
      return { status: "done", detail };
    }
    const up = run("docker", ["compose", "up", "-d", "--wait", "db"], {
      show: true,
      env: { OPANEL_DB_PORT: String(chosen) },
    });
    state.container = findContainer();
    if (!up.ok || state.container === undefined) {
      throw new StepFailure(
        "`docker compose up` failed: read its output above, then run the command again.",
      );
    }
    return { status: "done", detail };
  },

  async "dev-env"(state) {
    const chosen = await resolvePort(state);
    const existing = readIfExists(".env");
    if (existing !== undefined) {
      state.warnings.push(...checkDevEnv(existing, chosen));
      return { status: "already done", detail: ".env kept" };
    }
    const copied = copyFromMain(".env");
    if (copied !== undefined) {
      state.warnings.push(...checkDevEnv(copied, chosen));
      return { status: "done", detail: ".env copied from the main checkout" };
    }
    const example = readIfExists(".env.example");
    if (example === undefined) throw new StepFailure(".env.example is missing: restore it.");
    // "wx": never overwrite, even a file created since it was checked.
    writeFileSync(file(".env"), newDevEnv(example, chosen, newSecret()), { flag: "wx" });
    return { status: "done", detail: `.env written, port ${String(chosen)}` };
  },

  async "test-env"(state) {
    const chosen = await resolvePort(state);
    const existing = readIfExists(".env.test.local");
    if (existing !== undefined) {
      state.warnings.push(...checkTestEnv(existing, chosen));
      return { status: "already done", detail: ".env.test.local kept" };
    }
    const copied = copyFromMain(".env.test.local");
    if (copied !== undefined) {
      state.warnings.push(...checkTestEnv(copied, chosen));
      return { status: "done", detail: ".env.test.local copied from the main checkout" };
    }
    writeFileSync(file(".env.test.local"), newTestEnv(chosen), { flag: "wx" });
    return { status: "done", detail: `.env.test.local written, port ${String(chosen)}` };
  },

  migrations(state) {
    const container = state.container;
    const url = parseEnv(readIfExists(".env") ?? "").get("DATABASE_URL") ?? "";
    const database = URL.canParse(url) ? new URL(url).pathname.slice(1) : "opanel";
    const journal: unknown = JSON.parse(
      readFileSync(file("src/server/db/migrations/meta/_journal.json"), "utf8"),
    );
    const entries = field(journal, "entries");
    const count = Array.isArray(entries) ? entries.length : 0;
    if (container !== undefined) {
      const applied = run("docker", [
        "exec",
        container.id,
        "psql",
        "-U",
        "opanel",
        "-d",
        database,
        "-tAc",
        "select count(*) from drizzle.__drizzle_migrations",
      ]);
      if (applied.ok && !migrationsPending(applied.stdout, count)) {
        return { status: "already done", detail: `${String(count)} migrations` };
      }
    }
    if (!run("corepack", ["pnpm", "db:migrate"], { show: true }).ok) {
      throw new StepFailure(
        "`pnpm db:migrate` failed: check DATABASE_URL in .env (see the warnings), then run " +
          "the command again.",
      );
    }
    return { status: "done", detail: `${String(count)} migrations` };
  },

  browser() {
    const dryRun = run("corepack", [
      "pnpm",
      "exec",
      "playwright",
      "install",
      "--dry-run",
      "chromium",
    ]);
    const locations = dryRun.ok ? browserLocations(dryRun.stdout) : [];
    if (locations.length > 0 && locations.every((location) => existsSync(location))) {
      return { status: "already done", detail: "chromium" };
    }
    if (
      !run("corepack", ["pnpm", "exec", "playwright", "install", "chromium"], { show: true }).ok
    ) {
      throw new StepFailure(
        "The browser download failed: read its output above, then run the command again; or " +
          "run `node --run bootstrap -- --skip-browsers`.",
      );
    }
    return { status: "done", detail: "chromium" };
  },
};

/** Runs the command; resolves to its exit code. */
export async function main(argv: readonly string[]): Promise<number> {
  const options = parseOptions(argv);
  if ("error" in options) {
    console.error(options.error);
    return 1;
  }
  if (options.help) {
    say(HELP);
    return 0;
  }

  const state: RunState = { options, warnings: [] };
  const results: StepResult[] = [];
  let failure: string | undefined;
  for (const step of planSteps(options)) {
    if (failure !== undefined) {
      results.push({ id: step.id, label: step.label, status: "not run" });
      continue;
    }
    if (step.skip) {
      results.push({ id: step.id, label: step.label, status: "skipped" });
      continue;
    }
    say(`\n> ${step.label}`);
    try {
      const outcome = await STEPS[step.id](state);
      results.push({ id: step.id, label: step.label, ...outcome });
    } catch (error) {
      failure = error instanceof Error ? error.message : String(error);
      results.push({ id: step.id, label: step.label, status: "failed" });
    }
  }

  say(formatSummary(results, state.warnings, failure));
  if (failure !== undefined) return 1;
  say(
    "\nReady: `pnpm dev` serves the app on http://localhost:3000; `pnpm check` and " +
      "`pnpm test` run the quality gate (`pnpm test:e2e` too, with the database).",
  );
  return 0;
}
