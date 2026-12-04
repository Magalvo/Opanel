import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";

import ts from "typescript";
import { describe, expect, it } from "vitest";

// The web UI and the MCP server call the API through the contract client, never by a path
// of their own (WT-17 decision 8, WS-159 test 8).

const root = fileURLToPath(new URL("../../../", import.meta.url));

/** The client code checked: the web UI and the MCP server, outside the route handlers. */
const SCANNED = ["src/app", "src/components", "src/hooks", "mcp/src"];
const NOT_SCANNED = ["src/app/api"];
/** Test helpers, which name a request's path as a test file does. */
const TEST_HELPERS = ["src/components/fake-api.ts", "mcp/src/testing.ts"];
const TEST_DATA = "/test-data.ts";

/**
 * The files not yet moved onto the contract client, each still holding such a path. Each
 * item of WT-17 shrinks it; the track ends with it empty. Never add to it.
 */
const NOT_YET_MOVED: readonly string[] = [
  // The web UI: WI-160.
  "src/components/accept-form.tsx",
  "src/components/agents/api.ts",
  "src/components/app-shell/account-menu.tsx",
  "src/components/backlog/api.ts",
  "src/components/epics/api.ts",
  "src/components/filters/use-task-filter.ts",
  "src/components/labels/api.ts",
  "src/components/people/api.ts",
  "src/components/profile/profile-page.tsx",
  "src/components/projects/api.ts",
  "src/components/setup-form.tsx",
  "src/components/sign-in-form.tsx",
  "src/components/sprints/api.ts",
  "src/components/task-list/api.ts",
  "src/components/task/api.ts",
  "src/components/teams/api.ts",
  "src/hooks/use-project-events.ts",
  // The MCP server: WI-161.
  "mcp/src/api.ts",
  "mcp/src/start.ts",
];

function sourceFiles(directory: string): string[] {
  return readdirSync(directory).flatMap((name) => {
    const path = join(directory, name);
    if (statSync(path).isDirectory()) return sourceFiles(path);
    return /\.tsx?$/.test(name) ? [path] : [];
  });
}

/** The client files the guard reads, by their path from the root, with `/`. */
function checkedFiles(): string[] {
  return SCANNED.flatMap((directory) => sourceFiles(join(root, directory)))
    .map((path) => relative(root, path).replaceAll("\\", "/"))
    .filter((path) => !NOT_SCANNED.some((excluded) => path.startsWith(`${excluded}/`)))
    .filter(
      (path) =>
        !/\.test\.tsx?$/.test(path) && !path.endsWith(TEST_DATA) && !TEST_HELPERS.includes(path),
    )
    .sort();
}

/** The string and template literals of `text` that hold `/api/v1`; comments do not count. */
function handWrittenPaths(text: string, fileName = "file.tsx"): string[] {
  const source = ts.createSourceFile(fileName, text, ts.ScriptTarget.Latest, false);
  const found: string[] = [];
  const visit = (node: ts.Node): void => {
    if (
      (ts.isStringLiteral(node) ||
        ts.isNoSubstitutionTemplateLiteral(node) ||
        ts.isTemplateHead(node) ||
        ts.isTemplateMiddle(node) ||
        ts.isTemplateTail(node)) &&
      node.text.includes("/api/v1")
    ) {
      found.push(node.text);
    }
    ts.forEachChild(node, visit);
  };
  visit(source);
  return found;
}

function filesWithPaths(): string[] {
  return checkedFiles().filter(
    (path) => handWrittenPaths(readFileSync(join(root, path), "utf8"), path).length > 0,
  );
}

describe("hand-written /api/v1 paths", () => {
  it("are found in string and template literals, not in comments", () => {
    const text = [
      'const a = "/api/v1/things";',
      "// fetch('/api/v1/commented')",
      "/** Reads `/api/v1/documented`. */",
      "const b = `${base}/api/v1${path}`;",
      "const c = `/api/v1/things/${id}/parts`;",
      'const d = "/api/v2/other";',
    ].join("\n");

    expect(handWrittenPaths(text)).toEqual(["/api/v1/things", "/api/v1", "/api/v1/things/"]);
  });

  it("appear in no client file outside the files not yet moved", () => {
    const offending = filesWithPaths().filter((path) => !NOT_YET_MOVED.includes(path));

    expect(checkedFiles().length).toBeGreaterThan(0);
    expect(offending).toEqual([]);
  }, 30_000);

  it("are still in every file not yet moved, so the list only shrinks", () => {
    const withPaths = new Set(filesWithPaths());

    expect(NOT_YET_MOVED.filter((path) => !withPaths.has(path))).toEqual([]);
  }, 30_000);
});
