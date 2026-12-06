// The SessionStart hook of `.claude/settings.json` (WS-175, WT-21 decision 7), run through
// scripts/run-session-start.mjs, which calls `main` whatever path it was given. A session in
// a checkout without dependencies (a new worktree) runs `node --run bootstrap -- --if-needed`
// there; a cloud session (`CLAUDE_CODE_REMOTE=true`) runs the plain command, which starts and
// migrates its database (WS-176); any other session returns at once. Runs before dependencies are installed, so it
// imports only Node.js built-ins and uses only TypeScript that Node.js can strip, like
// bootstrap.ts. Its stdout reaches the session as context, so it prints the command's
// summary; it always exits 0, since a failing hook shows the agent nothing.
//
// The decisions are pure and exported for scripts/session-start.test.ts; `main` does the rest.
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

// ---------------------------------------------------------------------------------------
// Decisions
// ---------------------------------------------------------------------------------------

export type Session = "cloud" | "local";

export type Decision =
  | { readonly action: "none" }
  | { readonly action: "bootstrap"; readonly checkout: string; readonly session: Session };

/**
 * What the hook does. A cloud session (`CLAUDE_CODE_REMOTE=true`) always runs the command,
 * since its database process is never kept (WS-176); a folder outside a checkout, or a local
 * checkout with its dependencies, needs nothing.
 */
export function decide(input: {
  readonly remote: string | undefined;
  readonly checkout: string | undefined;
  readonly dependencies: boolean;
}): Decision {
  if (input.checkout === undefined) return { action: "none" };
  if (input.remote === "true") {
    return { action: "bootstrap", checkout: input.checkout, session: "cloud" };
  }
  if (input.dependencies) return { action: "none" };
  return { action: "bootstrap", checkout: input.checkout, session: "local" };
}

/**
 * The arguments of `node` for a session: the plain command in the cloud, which starts and
 * migrates the database; `--if-needed` locally, which leaves the shared database's schema
 * and the browser alone (WS-175).
 */
export function bootstrapArgs(session: Session): string[] {
  return session === "cloud" ? ["--run", "bootstrap"] : ["--run", "bootstrap", "--", "--if-needed"];
}

/** The session's folder: the `cwd` of the hook's JSON input, else the fallback. */
export function sessionFolder(stdin: string, fallback: string): string {
  try {
    const input: unknown = JSON.parse(stdin);
    if (typeof input === "object" && input !== null && "cwd" in input) {
      const cwd: unknown = input.cwd;
      if (typeof cwd === "string" && cwd !== "") return cwd;
    }
  } catch {
    // No input, or not JSON: the hook was run by hand.
  }
  return fallback;
}

/** The checkout that holds a folder: the nearest one upwards with the bootstrap command. */
export function findCheckout(
  folder: string,
  exists: (file: string) => boolean,
): string | undefined {
  let current = path.resolve(folder);
  for (;;) {
    if (exists(path.join(current, "scripts", "run-bootstrap.mjs"))) return current;
    const parent = path.dirname(current);
    if (parent === current) return undefined;
    current = parent;
  }
}

// Claude Code stops the hook after 600 seconds (.claude/settings.json); the command is
// stopped first, so the session still reads what happened.
const BOOTSTRAP_TIMEOUT_MS = 540_000;

/** Where pnpm records what it installed: the same check as bootstrap.ts's dependencies step. */
export const INSTALLED_LOCK = path.join("node_modules", ".pnpm", "lock.yaml");

/**
 * What the hook prints: one line on what ran, then the command's summary only. `outcome` is
 * the exit code, or why the command did not finish.
 */
export function hookReport(
  output: string,
  outcome: number | string,
  session: Session = "local",
): string {
  const start = output.indexOf("Bootstrap summary:");
  const ended = typeof outcome === "number" ? `exit code ${String(outcome)}` : outcome;
  const command = `node ${bootstrapArgs(session).join(" ")}`;
  const head =
    session === "cloud"
      ? `This is a cloud session, whose database does not outlive it, so the session-start ` +
        `hook ran \`${command}\` (${ended}): it starts and migrates the database and ` +
        "prepares whatever the environment's setup script left."
      : `This checkout had no dependencies, so the session-start hook ran \`${command}\` ` +
        `(${ended}). Run \`node --run bootstrap\` for the migrations and the end-to-end browser.`;
  const body = start === -1 ? output.trim() : output.slice(start).trim();
  return `${head}

${body}
`;
}

// ---------------------------------------------------------------------------------------
// Effects
// ---------------------------------------------------------------------------------------

function readStdin(): string {
  try {
    return readFileSync(0, "utf8");
  } catch {
    return "";
  }
}

/** Runs the hook; scripts/run-session-start.mjs calls it. */
export function main(): void {
  const folder = sessionFolder(readStdin(), process.cwd());
  const checkout = findCheckout(folder, existsSync);
  const decision = decide({
    remote: process.env.CLAUDE_CODE_REMOTE,
    checkout,
    dependencies: checkout !== undefined && existsSync(path.join(checkout, INSTALLED_LOCK)),
  });
  if (decision.action === "none") return;

  const result = spawnSync(process.execPath, bootstrapArgs(decision.session), {
    cwd: decision.checkout,
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
    timeout: BOOTSTRAP_TIMEOUT_MS,
  });
  // Null at run time when the command could not start, whatever the types say.
  const text = (value: unknown) => (typeof value === "string" ? value : "");
  const output = `${text(result.stdout)}${text(result.stderr)}`;
  const outcome =
    result.error === undefined
      ? (result.status ?? `stopped by ${String(result.signal)}`)
      : `it did not finish: ${result.error.message}`;
  process.stdout.write(hookReport(output, outcome, decision.session));
}
