// The SessionStart hook of `.claude/settings.json` (WS-175, WT-21 decision 7). A session in
// a checkout without dependencies (a new worktree) runs `node --run bootstrap -- --if-needed`
// there; any other session returns at once. Runs before dependencies are installed, so it
// imports only Node.js built-ins and uses only TypeScript that Node.js can strip, like
// bootstrap.ts. Its stdout reaches the session as context, so it prints the command's
// summary; it always exits 0, since a failing hook shows the agent nothing.
//
// The decisions are pure and exported for scripts/session-start.test.ts; `main` does the rest.
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

// ---------------------------------------------------------------------------------------
// Decisions
// ---------------------------------------------------------------------------------------

export type Decision =
  { readonly action: "none" } | { readonly action: "bootstrap"; readonly checkout: string };

/**
 * What the hook does. A cloud session (`CLAUDE_CODE_REMOTE=true`) is left to WI-176; a
 * folder outside a checkout, or a checkout with its dependencies, needs nothing.
 */
export function decide(input: {
  readonly remote: string | undefined;
  readonly checkout: string | undefined;
  readonly dependencies: boolean;
}): Decision {
  if (input.remote === "true") return { action: "none" };
  if (input.checkout === undefined || input.dependencies) return { action: "none" };
  return { action: "bootstrap", checkout: input.checkout };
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

const COMMAND = "node --run bootstrap -- --if-needed";

/** What the hook prints: one line on what ran, then the command's summary only. */
export function hookReport(output: string, exitCode: number): string {
  const start = output.indexOf("Bootstrap summary:");
  const head =
    `This checkout had no dependencies, so the session-start hook ran \`${COMMAND}\` ` +
    `(exit code ${String(exitCode)}). Run \`node --run bootstrap\` for the migrations and ` +
    "the end-to-end browser.";
  const body = start === -1 ? output.trim() : output.slice(start).trim();
  return `${head}\n\n${body}\n`;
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

function main(): void {
  const folder = sessionFolder(readStdin(), process.cwd());
  const checkout = findCheckout(folder, existsSync);
  const decision = decide({
    remote: process.env.CLAUDE_CODE_REMOTE,
    checkout,
    dependencies:
      checkout !== undefined &&
      existsSync(path.join(checkout, "node_modules", ".pnpm", "lock.yaml")),
  });
  if (decision.action === "none") return;

  const result = spawnSync(process.execPath, ["--run", "bootstrap", "--", "--if-needed"], {
    cwd: decision.checkout,
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
  });
  const output = `${result.stdout}${result.stderr}`;
  process.stdout.write(hookReport(output, result.status ?? 1));
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main();
}
