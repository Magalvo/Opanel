import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { afterEach, describe, expect, it } from "vitest";

import { IMAGE, RELEASE_PR_FILES } from "./release";
import { COMMANDS, prepareRelease, run } from "./release-cli";

const directories: string[] = [];

function facts(files: Record<string, string>): string {
  const directory = mkdtempSync(join(tmpdir(), "release-facts-"));
  directories.push(directory);
  const all = {
    tags: "",
    releases: "",
    "image-tags": "",
    "check-runs": "",
    statuses: "",
    ...files,
  };
  for (const [name, text] of Object.entries(all)) writeFileSync(join(directory, name), text);
  return directory;
}

afterEach(() => {
  for (const directory of directories.splice(0)) rmSync(directory, { recursive: true });
});

describe("release-cli (WS-195 section 3)", () => {
  it("refuses the repository's own version, with every reason, from the facts files", () => {
    const directory = facts({
      "check-runs": '{"name":"Quality gate","status":"completed","conclusion":"failure"}\n',
      statuses: '{"context":"legacy","state":"pending"}\n',
    });
    const { output, ok } = run(["refusals", "1.0.0", "main", directory]);
    expect(ok).toBe(false);
    expect(output).toMatch(/^1\.0\.0 may not be released from main:/);
    expect(output).toMatch(/- package\.json says/);
    expect(output).toMatch(/- the check Quality gate is not green/);
    expect(output).toMatch(/- the check legacy is not green/);
  });

  it("only reports the refusals in a dry run", () => {
    const { output, ok } = run(["refusals", "1.0.0", "main", facts({}), "--report-only"]);
    expect(ok).toBe(true);
    expect(output).toMatch(/^Dry run, would refuse\./);
  });

  it("refuses facts that are not what GitHub gives", () => {
    expect(() =>
      run(["refusals", "1.0.0", "main", facts({ "check-runs": '{"name":1}\n' })]),
    ).toThrow();
  });

  it("prints the image's tags, one per line", () => {
    expect(run(["tags", "1.2.3"]).output).toBe("1.2.3\n1.2");
  });

  it("prints where the upgrade rehearsal starts", () => {
    const directory = facts({ tags: "v1.0.0\nv1.1.0\n" });
    expect(run(["sources", "1.2.0", join(directory, "tags"), "4da0784"]).output).toBe(
      "v1.1.0\nv1.0.0",
    );
  });

  it("takes an image reference only by tag and digest", () => {
    expect(() => run(["notes", "1.0.0", `${IMAGE}:1.0.0`])).toThrow();
  });
});

describe("release-cli flags (WS-195 review)", () => {
  it("prints the flags for the draft and for publishing, one per line", () => {
    const directory = facts({ tags: "v1.0.4\nv1.1.0\n" });
    expect(run(["flags", "publish", "1.0.5", join(directory, "tags")]).output).toBe(
      "--latest=false",
    );
    expect(run(["flags", "draft", "1.2.0-rc.1", join(directory, "tags")]).output).toBe(
      "--prerelease",
    );
  });
});

describe("release-cli prepare (WS-196 section 5)", () => {
  function checkout(): string {
    const directory = mkdtempSync(join(tmpdir(), "release-prepare-"));
    directories.push(directory);
    mkdirSync(join(directory, "mcp"));
    writeFileSync(
      join(directory, "package.json"),
      '{\n  "name": "symdeck",\n  "version": "0.0.0",\n  "private": true\n}\n',
    );
    writeFileSync(
      join(directory, "mcp/package.json"),
      '{\n  "name": "@symdeck/mcp",\n  "version": "0.0.0",\n  "type": "module"\n}\n',
    );
    writeFileSync(
      join(directory, "CHANGELOG.md"),
      [
        "# Changelog",
        "",
        "## Unreleased",
        "",
        "### Before you upgrade",
        "",
        "Nothing.",
        "",
        "### Added",
        "",
        "- Releases (WI-195).",
        "",
        "### Changed",
        "",
        "### Fixed",
        "",
        "### Security",
        "",
      ].join("\n"),
    );
    return directory;
  }

  it("writes the version into both package.json files, and nothing else in them", () => {
    const directory = checkout();
    const output = prepareRelease(directory, "1.0.0-rc.1");
    expect(readFileSync(join(directory, "package.json"), "utf8")).toBe(
      '{\n  "name": "symdeck",\n  "version": "1.0.0-rc.1",\n  "private": true\n}\n',
    );
    expect(readFileSync(join(directory, "mcp/package.json"), "utf8")).toBe(
      '{\n  "name": "@symdeck/mcp",\n  "version": "1.0.0-rc.1",\n  "type": "module"\n}\n',
    );
    expect(readFileSync(join(directory, "CHANGELOG.md"), "utf8")).toMatch(/\n## 1\.0\.0-rc\.1\n/);
    expect(output).toContain("pnpm openapi:generate");
  });

  it("changes nothing when the changelog refuses the version", () => {
    const directory = checkout();
    expect(() => prepareRelease(directory, "1.0")).toThrow(/not a version/);
    expect(readFileSync(join(directory, "package.json"), "utf8")).toMatch(/"version": "0\.0\.0"/);
  });

  it("writes only files a release pull request may change", () => {
    const directory = checkout();
    const output = prepareRelease(directory, "1.0.0");
    for (const file of ["package.json", "mcp/package.json", "CHANGELOG.md"]) {
      expect(RELEASE_PR_FILES).toContain(file);
      expect(output).toContain(file);
    }
  });

  it("refuses a command it does not know, before reading anything", () => {
    expect(() => run(["publish", "1.0.0"])).toThrow();
    for (const command of COMMANDS) expect(command).toMatch(/^[a-z]+$/);
  });
});

describe("release-cli cleanup (WS-197 section 2)", () => {
  const DIGEST = `sha256:${"a".repeat(64)}`;
  const SINCE = "2026-12-08T12:39:44Z";
  const version = (id: number, name: string, created: string, tags: string[]) =>
    JSON.stringify({ id, name, created_at: created, tags });

  it("prints the ids to delete, one per line", () => {
    const directory = facts({
      versions: [
        version(7, DIGEST, "2026-12-08T12:40:00Z", ["1.0.0-rc.2"]),
        version(8, "sha256:b", "2026-12-08T12:40:30Z", []),
        version(6, "sha256:c", "2026-12-01T10:00:00Z", ["1.0.0-rc.1"]),
      ].join("\n"),
    });
    expect(run(["cleanup", join(directory, "versions"), DIGEST, SINCE])).toEqual({
      output: "7\n8",
      ok: true,
    });
  });

  it("prints package when this run's versions are the whole package", () => {
    const directory = facts({ versions: version(7, DIGEST, "2026-12-08T12:40:00Z", ["x"]) });
    expect(run(["cleanup", join(directory, "versions"), DIGEST, SINCE]).output).toBe("package");
  });

  it("prints nothing when none is this run's, and an untagged version's tags may be null", () => {
    const directory = facts({
      versions: JSON.stringify({
        id: 6,
        name: "sha256:c",
        created_at: "2026-12-01T10:00:00Z",
        tags: null,
      }),
    });
    expect(run(["cleanup", join(directory, "versions"), DIGEST, SINCE]).output).toBe("");
  });

  it("refuses versions that are not what GitHub gives, and a digest that is not one", () => {
    const directory = facts({ versions: '{"id":"7"}' });
    expect(() => run(["cleanup", join(directory, "versions"), DIGEST, SINCE])).toThrow();
    const empty = facts({ versions: "" });
    expect(() => run(["cleanup", join(empty, "versions"), "latest", SINCE])).toThrow();
  });
});
