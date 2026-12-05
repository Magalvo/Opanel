import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { loadEnvFiles } from "./env-files";

// Variables no other test or file sets, so loading them changes nothing else.
const NAMES = ["WS174_ONLY_LOCAL", "WS174_BOTH", "WS174_ONLY_TEST", "WS174_SHELL"] as const;

describe("loadEnvFiles (WS-174)", () => {
  let folder: string;

  beforeEach(() => {
    folder = mkdtempSync(path.join(tmpdir(), "opanel-env-files-"));
    for (const name of NAMES) delete process.env[name];
  });

  afterEach(() => {
    rmSync(folder, { recursive: true, force: true });
    for (const name of NAMES) delete process.env[name];
  });

  function write(name: string, text: string): void {
    writeFileSync(path.join(folder, name), text);
  }

  it("WS-174 test 1: in test mode loads .env.test.local before .env.test", () => {
    write(".env.test.local", "WS174_ONLY_LOCAL=local\nWS174_BOTH=local\n");
    write(".env.test", "WS174_ONLY_TEST=test\nWS174_BOTH=test\n");

    loadEnvFiles(folder, "test");

    expect(process.env.WS174_ONLY_LOCAL).toBe("local");
    expect(process.env.WS174_ONLY_TEST).toBe("test");
    expect(process.env.WS174_BOTH).toBe("local");
  });

  it("WS-174 test 1: a variable set in the shell still wins", () => {
    process.env.WS174_SHELL = "shell";
    write(".env.test.local", "WS174_SHELL=local\n");
    write(".env.test", "WS174_SHELL=test\n");

    loadEnvFiles(folder, "test");

    expect(process.env.WS174_SHELL).toBe("shell");
  });

  it("WS-174 test 1: works with .env.test alone", () => {
    write(".env.test", "WS174_ONLY_TEST=test\n");

    loadEnvFiles(folder, "test");

    expect(process.env.WS174_ONLY_TEST).toBe("test");
  });

  it("WS-174 test 1: outside test mode never reads the test files", () => {
    write(".env.test.local", "WS174_ONLY_LOCAL=local\n");
    write(".env", "WS174_BOTH=dev\n");

    loadEnvFiles(folder, "development");

    expect(process.env.WS174_ONLY_LOCAL).toBeUndefined();
    expect(process.env.WS174_BOTH).toBe("dev");
  });

  it("WS-174 test 1: the mode follows NODE_ENV when not given", () => {
    // Vitest sets NODE_ENV=test.
    write(".env.test.local", "WS174_ONLY_LOCAL=local\n");

    loadEnvFiles(folder);

    expect(process.env.WS174_ONLY_LOCAL).toBe("local");
  });
});
