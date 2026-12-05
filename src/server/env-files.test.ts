import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { loadEnvFiles } from "./env-files";

describe("loadEnvFiles (WS-174)", () => {
  let folder: string;

  beforeEach(() => {
    folder = mkdtempSync(path.join(tmpdir(), "opanel-env-files-"));
  });

  afterEach(() => {
    rmSync(folder, { recursive: true, force: true });
  });

  function write(name: string, text: string): void {
    writeFileSync(path.join(folder, name), text);
  }

  it("WS-174 test 1: in test mode loads .env.test.local before .env.test", () => {
    write(".env.test.local", "ONLY_LOCAL=local\nBOTH=local\n");
    write(".env.test", "ONLY_TEST=test\nBOTH=test\n");
    const env: Record<string, string | undefined> = {};

    loadEnvFiles(folder, "test", env);

    expect(env).toEqual({ ONLY_LOCAL: "local", ONLY_TEST: "test", BOTH: "local" });
  });

  it("WS-174 test 1: a variable set in the shell still wins", () => {
    write(".env.test.local", "SHELL=local\n");
    write(".env.test", "SHELL=test\n");
    const env: Record<string, string | undefined> = { SHELL: "shell" };

    loadEnvFiles(folder, "test", env);

    expect(env).toEqual({ SHELL: "shell" });
  });

  it("WS-174 test 1: works with .env.test alone", () => {
    write(".env.test", "ONLY_TEST=test\n");
    const env: Record<string, string | undefined> = {};

    loadEnvFiles(folder, "test", env);

    expect(env).toEqual({ ONLY_TEST: "test" });
  });

  it("WS-174 test 1: outside test mode never reads the test files", () => {
    write(".env.test.local", "ONLY_LOCAL=local\n");
    write(".env.local", "BOTH=local\n");
    write(".env", "BOTH=dev\nONLY_DEV=dev\n");
    const env: Record<string, string | undefined> = {};

    loadEnvFiles(folder, "development", env);

    expect(env).toEqual({ BOTH: "local", ONLY_DEV: "dev" });
  });
});
