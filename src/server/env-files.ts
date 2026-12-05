import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { parseEnv } from "node:util";

export type EnvMode = "test" | "development";

/**
 * Loads `.env` files for code that runs outside Next.js (scripts, drizzle-kit, tests).
 * Next.js loads them by itself. Variables already set in the environment always win, and a
 * file loaded first wins over a later one.
 *
 * - test mode: `.env.test.local`, where `node --run bootstrap` records this checkout's
 *   database port (WS-174), then `.env.test`; never the development settings.
 * - otherwise: `.env.local`, then `.env`.
 *
 * The mode follows NODE_ENV unless given: the end-to-end configuration, which runs without
 * NODE_ENV=test, gives it (WS-174). `env` is the environment to fill, `process.env` but in
 * tests.
 */
export function loadEnvFiles(
  directory: string = process.cwd(),
  mode: EnvMode = process.env.NODE_ENV === "test" ? "test" : "development",
  env: Record<string, string | undefined> = process.env,
): void {
  const names = mode === "test" ? [".env.test.local", ".env.test"] : [".env.local", ".env"];
  for (const name of names) {
    const file = path.join(directory, name);
    if (!existsSync(file)) continue;
    for (const [key, value] of Object.entries(parseEnv(readFileSync(file, "utf8")))) {
      if (env[key] === undefined && value !== undefined) env[key] = value;
    }
  }
}
