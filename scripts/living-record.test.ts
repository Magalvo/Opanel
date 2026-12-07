// The living record names Symdeck (WS-193, WT-23 seam 3, canonical doc 0011).
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import { ROOT } from "./doc-checks";
import {
  changelogHeading,
  commentText,
  fileProblems,
  mayNameRenamedIdentifier,
  oldNameProblems,
  readingOf,
  STAYED_IDENTIFIERS,
} from "./living-record";

// The old prose name, built so that this file's own text does not name it.
const OLD = "Opa" + "nel";

function trackedFiles(): string[] {
  return execFileSync("git", ["ls-files", "-z"], { cwd: ROOT, encoding: "utf8" })
    .split("\0")
    .filter((path) => path !== "");
}

function text(path: string): string {
  return readFileSync(join(ROOT, path), "utf8").replaceAll("\r\n", "\n");
}

describe("oldNameProblems (WS-193)", () => {
  it("names each line where prose names the old product", () => {
    expect(oldNameProblems("a.md", ["# Symdeck", `Run ${OLD} here.`, `${OLD}'s API`])).toEqual([
      "a.md:2",
      "a.md:3",
    ]);
  });

  it("names an example hostname that spells the old product", () => {
    const lines = ["`https://opanel.example.com`", "OPANEL_URL=https://opanel.your-company.com"];

    expect(oldNameProblems("a.md", lines)).toEqual(["a.md:1", "a.md:2"]);
  });

  it("leaves a repository URL and a lower-case identifier alone", () => {
    const lines = [
      `[CI](https://github.com/Magalvo/${OLD}/actions)`,
      "`opanel_app`, `OPANEL_URL`, `x-opanel-permission`, opanel.session_token",
    ];

    expect(oldNameProblems("a.md", lines)).toEqual([]);
  });
});

describe("commentText (WS-193)", () => {
  it("keeps comment lines and trailing comments, and blanks code", () => {
    const source = [
      `// ${OLD}'s server`,
      ` * ${OLD} itself`,
      `# ${OLD} install`,
      `-- ${OLD} test database`,
      `const name = "${OLD}"; // the ${OLD} fixture`,
      `createProject(actor, { key: "OPA", name: "${OLD}" });`,
    ].join("\n");

    expect(oldNameProblems("a.ts", commentText(source))).toEqual([
      "a.ts:1",
      "a.ts:2",
      "a.ts:3",
      "a.ts:4",
      "a.ts:5",
    ]);
  });
});

describe("readingOf (WS-193)", () => {
  it("reads living documents, the license and our comments", () => {
    expect(readingOf("README.md")).toBe("document");
    expect(readingOf("docs/canonical/0006-operations.md")).toBe("document");
    expect(readingOf("addons/posthog/README.md")).toBe("document");
    expect(readingOf("LICENSE")).toBe("document");
    expect(readingOf("CHANGELOG.md")).toBe("changelog");
    expect(readingOf("src/server/auth/auth.ts")).toBe("comments");
    expect(readingOf("Dockerfile")).toBe("comments");
    expect(readingOf("docker/production/Caddyfile")).toBe("comments");
    expect(readingOf(".env.production.example")).toBe("document");
  });

  it("leaves out the index, the work docs, doc 0011, migrations and vendored text", () => {
    for (const path of [
      "docs/README.md",
      "docs/work-tracks/WT-23-product-name.md",
      "docs/work-items/WI-193-living-record.md",
      "docs/work-specs/WS-193-living-record.md",
      "docs/canonical/0011-product-name.md",
      "src/server/db/migrations/0014_runtime_role.sql",
      "docs/api/openapi.json",
      "vendor/agent-skills/tdd/SKILL.md",
      ".claude/skills/tdd/SKILL.md",
      ".agents/skills/tdd/SKILL.md",
      "pnpm-lock.yaml",
    ]) {
      expect(readingOf(path), path).toBeUndefined();
    }
  });

  it("reads only the changelog's heading, not its entries", () => {
    const changelog = [`What changes in ${OLD}.`, "", "## Unreleased", `- ${OLD} did a thing`];

    expect(changelogHeading(changelog.join("\n"))).toBe(`What changes in ${OLD}.\n`);
    expect(fileProblems("CHANGELOG.md", changelog.join("\n"))).toEqual(["CHANGELOG.md:1"]);
  });
});

describe("the living record (WS-193)", () => {
  const files = trackedFiles();

  it("names Symdeck, never the old product, in what it reads", () => {
    const problems = files.flatMap((path) =>
      readingOf(path) === undefined ? [] : fileProblems(path, text(path)),
    );

    expect(problems).toEqual([]);
  });

  it("keeps each identifier of doc 0011 decision 6 where it is defined", () => {
    for (const { identifier, file } of STAYED_IDENTIFIERS) {
      expect(text(file), file).toContain(identifier);
    }
  });

  it("spells no stayed identifier the Symdeck way", () => {
    const renamed = files.flatMap((path) => {
      if (mayNameRenamedIdentifier(path)) {
        return [];
      }
      const content = text(path);
      return STAYED_IDENTIFIERS.filter(({ renamed: spelling }) => content.includes(spelling)).map(
        ({ renamed: spelling }) => `${path}: ${spelling}`,
      );
    });

    expect(renamed).toEqual([]);
  });
});
