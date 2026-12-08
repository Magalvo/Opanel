import { describe, expect, it } from "vitest";

import { changelogProblems, changelogSection, prepareChangelog } from "./changelog";
import {
  commitChecks,
  IMAGE,
  imageCleanup,
  imageTags,
  type PackageVersion,
  type ReleaseFacts,
  releaseFlags,
  releaseNotes,
  releaseRefusals,
  upgradeSources,
} from "./release";

const HEADINGS = ["Before you upgrade", "Added", "Changed", "Fixed", "Security"];

function section(title: string, added = ""): string {
  const parts = [`## ${title}`, ""];
  for (const heading of HEADINGS) {
    parts.push(`### ${heading}`, "");
    if (heading === "Before you upgrade") parts.push("Nothing.", "");
    if (heading === "Added" && added) parts.push(added, "");
  }
  return parts.join("\n");
}

function changelog(...sections: string[]): string {
  return ["# Changelog", "", ...sections].join("\n");
}

const GREEN = [
  { name: "Quality gate", status: "completed", conclusion: "success" },
  { name: "Production image smoke test", status: "completed", conclusion: "skipped" },
];

function facts(overrides: Partial<ReleaseFacts> = {}): ReleaseFacts {
  return {
    version: "1.0.0",
    ref: "main",
    packageVersion: "1.0.0",
    mcpVersion: "1.0.0",
    changelog: changelog(section("Unreleased"), section("1.0.0", "- Releases (WI-195).")),
    tags: ["v1.0.0-rc.1"],
    releases: ["v1.0.0-rc.1"],
    imageTags: ["1.0.0-rc.1"],
    checks: GREEN,
    ...overrides,
  };
}

describe("releaseRefusals (doc 0007 section 6)", () => {
  it("accepts a release on main whose every rule holds", () => {
    expect(releaseRefusals(facts())).toEqual([]);
  });

  it("accepts a first release candidate with nothing released before it", () => {
    expect(
      releaseRefusals(
        facts({
          version: "1.0.0-rc.1",
          packageVersion: "1.0.0-rc.1",
          mcpVersion: "1.0.0-rc.1",
          changelog: changelog(section("Unreleased"), section("1.0.0-rc.1")),
          tags: [],
          releases: [],
          imageTags: [],
        }),
      ),
    ).toEqual([]);
  });

  it("accepts a patch of X.Y on release/X.Y", () => {
    expect(
      releaseRefusals(
        facts({
          version: "1.0.1",
          ref: "release/1.0",
          packageVersion: "1.0.1",
          mcpVersion: "1.0.1",
          changelog: changelog(section("Unreleased"), section("1.0.1"), section("1.0.0")),
          tags: ["v1.0.0", "v1.1.0-rc.1"],
        }),
      ),
    ).toEqual([]);
  });

  it.each([
    ["a leading zero", "1.01.0"],
    ["a v prefix", "v1.0.0"],
    ["a pre-release other than rc", "1.0.0-beta.1"],
    ["an rc numbered from 0", "1.0.0-rc.0"],
  ])("refuses a version that breaks section 1: %s", (_, version) => {
    expect(releaseRefusals(facts({ version }))).toContainEqual(
      expect.stringMatching(/not a version \(doc 0007 section 1\)/),
    );
  });

  it.each([
    ["a v* tag", { tags: ["v1.0.0"] }],
    ["a GitHub release, a draft included", { releases: ["v1.0.0"] }],
    ["an image tag", { imageTags: ["1.0.0"] }],
  ])("refuses a version already released: %s", (_, overrides) => {
    expect(releaseRefusals(facts(overrides))).toContainEqual(
      expect.stringMatching(/1\.0\.0 is already released/),
    );
  });

  it.each([
    ["a patch older than one of its minor", "1.0.1", ["v1.0.2"]],
    ["a release candidate after its release", "1.0.0-rc.2", ["v1.0.0"]],
  ])(
    "refuses a version not newer than every release of its MAJOR.MINOR: %s",
    (_, version, tags) => {
      const refusals = releaseRefusals(
        facts({
          version,
          packageVersion: version,
          mcpVersion: version,
          changelog: changelog(section("Unreleased"), section(version)),
          tags,
          ref: version === "1.0.1" ? "release/1.0" : "main",
        }),
      );
      expect(refusals).toContainEqual(expect.stringMatching(/not newer than .* already released/));
    },
  );

  it("allows an older minor's line to be ahead of nothing: 1.0.1 after 1.1.0 on release/1.0", () => {
    expect(
      releaseRefusals(
        facts({
          version: "1.0.1",
          ref: "release/1.0",
          packageVersion: "1.0.1",
          mcpVersion: "1.0.1",
          changelog: changelog(section("Unreleased"), section("1.1.0"), section("1.0.1")),
          tags: ["v1.0.0", "v1.1.0"],
        }),
      ),
    ).toEqual([]);
  });

  it("refuses a version that differs from package.json or mcp/package.json", () => {
    const refusals = releaseRefusals(facts({ packageVersion: "0.0.0", mcpVersion: "0.9.0" }));
    expect(refusals).toContainEqual(expect.stringMatching(/package\.json says 0\.0\.0/));
    expect(refusals).toContainEqual(expect.stringMatching(/mcp\/package\.json says 0\.9\.0/));
  });

  it("refuses a version with no changelog section, and a changelog that breaks section 5", () => {
    expect(releaseRefusals(facts({ changelog: changelog(section("Unreleased")) }))).toContainEqual(
      expect.stringMatching(/CHANGELOG\.md has no section 1\.0\.0/),
    );
    expect(
      releaseRefusals(facts({ changelog: changelog(section("1.0.0"), section("Unreleased")) })),
    ).toContainEqual(expect.stringMatching(/CHANGELOG\.md: .*first section/));
  });

  it.each([
    ["a feature branch", "1.0.0", "claude/wi-195"],
    ["release/X.Y for a minor", "1.1.0", "release/1.1"],
    ["release/X.Y for a release candidate", "1.0.1-rc.1", "release/1.0"],
    ["release/X.Y of another minor", "1.1.1", "release/1.0"],
  ])("refuses a run from the wrong ref: %s", (_, version, ref) => {
    expect(
      releaseRefusals(
        facts({
          version,
          ref,
          packageVersion: version,
          mcpVersion: version,
          changelog: changelog(section("Unreleased"), section(version)),
          tags: [],
        }),
      ),
    ).toContainEqual(expect.stringMatching(/runs only from main, or from release\/X\.Y/));
  });

  it.each([
    ["a failed check", [...GREEN, { name: "E2E", status: "completed", conclusion: "failure" }]],
    ["a check still running", [...GREEN, { name: "E2E", status: "in_progress", conclusion: null }]],
  ])("refuses a commit with %s", (_, checks) => {
    expect(releaseRefusals(facts({ checks }))).toContainEqual(
      expect.stringMatching(/the check E2E is not green/),
    );
  });

  it("refuses a commit without a green Quality gate", () => {
    expect(releaseRefusals(facts({ checks: GREEN.slice(1) }))).toContainEqual(
      expect.stringMatching(/no green Quality gate/),
    );
  });

  it("leaves the release workflow's own jobs out of the checks", () => {
    const checks = [
      ...GREEN,
      { name: "Release: refusals", status: "in_progress", conclusion: null },
    ];
    expect(releaseRefusals(facts({ checks }))).toEqual([]);
  });

  it("names every reason at once", () => {
    const refusals = releaseRefusals(
      facts({
        version: "1.0.0",
        ref: "feature",
        packageVersion: "0.0.0",
        tags: ["v1.0.0"],
        checks: [],
      }),
    );
    expect(refusals.length).toBeGreaterThanOrEqual(4);
  });
});

describe("commitChecks", () => {
  it("joins check runs and commit statuses into one list", () => {
    expect(
      commitChecks(
        { check_runs: [{ name: "Quality gate", status: "completed", conclusion: "success" }] },
        {
          statuses: [
            { context: "ci/legacy", state: "pending" },
            { context: "ok", state: "success" },
          ],
        },
      ),
    ).toEqual([
      { name: "Quality gate", status: "completed", conclusion: "success" },
      { name: "ci/legacy", status: "in_progress", conclusion: null },
      { name: "ok", status: "completed", conclusion: "success" },
    ]);
  });
});

describe("imageTags (doc 0007 section 7)", () => {
  it("tags a release X.Y.Z and X.Y", () => {
    expect(imageTags("1.2.3")).toEqual(["1.2.3", "1.2"]);
  });

  it("tags a release candidate only with its own version", () => {
    expect(imageTags("1.0.0-rc.1")).toEqual(["1.0.0-rc.1"]);
  });

  it("never tags latest", () => {
    expect(imageTags("2.0.0")).not.toContain("latest");
  });

  it("names the published image", () => {
    expect(IMAGE).toBe("ghcr.io/magalvo/symdeck");
  });
});

describe("upgradeSources (doc 0007 section 8)", () => {
  const FALLBACK = "4da0784";

  it("rehearses from the fixed commit while nothing is released", () => {
    expect(upgradeSources("1.0.0-rc.1", [], FALLBACK)).toEqual([FALLBACK]);
  });

  it("leaves release candidates out", () => {
    expect(upgradeSources("1.0.0", ["v1.0.0-rc.1", "v1.0.0-rc.2"], FALLBACK)).toEqual([FALLBACK]);
  });

  it("rehearses from the previous release and from X.0.0", () => {
    expect(upgradeSources("1.3.0", ["v1.0.0", "v1.1.0", "v1.2.0", "v1.2.1"], FALLBACK)).toEqual([
      "v1.2.1",
      "v1.0.0",
    ]);
  });

  it("names X.0.0 once when it is the previous release", () => {
    expect(upgradeSources("1.0.1", ["v1.0.0"], FALLBACK)).toEqual(["v1.0.0"]);
  });

  it("ignores newer releases and tags that are not versions", () => {
    expect(upgradeSources("1.0.1", ["v1.0.0", "v1.1.0", "wi195-tag-test-1"], FALLBACK)).toEqual([
      "v1.0.0",
    ]);
  });
});

describe("releaseNotes", () => {
  const log = changelog(section("Unreleased"), section("1.0.0", "- Releases (WI-195)."));
  const reference = `${IMAGE}:1.0.0@sha256:${"a".repeat(64)}`;

  it("is the changelog's section, then the image by tag and digest", () => {
    const notes = releaseNotes(log, "1.0.0", reference);
    expect(notes.startsWith("### Before you upgrade")).toBe(true);
    expect(notes).toContain("- Releases (WI-195).");
    expect(notes).toContain(`OPANEL_IMAGE=${reference}`);
  });

  it("refuses a version with no section", () => {
    expect(() => releaseNotes(log, "2.0.0", reference)).toThrow(/no section 2\.0\.0/);
  });
});

describe("releaseFlags (WS-195 review)", () => {
  it("drafts a release candidate as a pre-release, never the latest", () => {
    expect(releaseFlags("1.0.0-rc.1", [])).toEqual({
      draft: ["--prerelease"],
      publish: ["--latest=false"],
    });
  });

  it("makes a release the latest when it is newer than every release", () => {
    expect(releaseFlags("1.1.0", ["v1.0.0", "v1.1.0-rc.1"])).toEqual({
      draft: [],
      publish: ["--latest"],
    });
  });

  it("leaves the latest alone for a patch of an older line", () => {
    expect(releaseFlags("1.0.5", ["v1.0.4", "v1.1.0"])).toEqual({
      draft: [],
      publish: ["--latest=false"],
    });
  });
});

describe("prepareChangelog (WS-196 section 5)", () => {
  const unreleased = section("Unreleased", "- Releases (WI-195).");
  const before = changelog(unreleased, section("0.9.0", "- Older (WI-100)."));

  it("moves Unreleased under a release, with a new empty Unreleased above it", () => {
    const after = prepareChangelog(before, "1.0.0");
    expect(changelogProblems(after)).toEqual([]);
    expect(changelogSection(after, "1.0.0")).toContain("- Releases (WI-195).");
    expect(changelogSection(after, "Unreleased")).not.toContain("WI-195");
    expect(changelogSection(after, "Unreleased")).toMatch(
      /### Before you upgrade\n\nNothing\.\n\n### Added\n\n### Changed\n\n### Fixed\n\n### Security$/,
    );
    expect(after.indexOf("## Unreleased")).toBeLessThan(after.indexOf("## 1.0.0"));
    expect(after.indexOf("## 1.0.0")).toBeLessThan(after.indexOf("## 0.9.0"));
    expect(after.startsWith("# Changelog\n")).toBe(true);
  });

  it("copies Unreleased under a release candidate and keeps it", () => {
    const after = prepareChangelog(before, "1.0.0-rc.1");
    expect(changelogProblems(after)).toEqual([]);
    expect(changelogSection(after, "1.0.0-rc.1")).toBe(changelogSection(before, "Unreleased"));
    expect(changelogSection(after, "Unreleased")).toBe(changelogSection(before, "Unreleased"));
  });

  it("puts a release above its candidates and keeps them", () => {
    const candidate = prepareChangelog(before, "1.0.0-rc.1");
    const after = prepareChangelog(candidate, "1.0.0");
    expect(changelogProblems(after)).toEqual([]);
    expect(changelogSection(after, "1.0.0")).toContain("- Releases (WI-195).");
    expect(changelogSection(after, "1.0.0-rc.1")).toContain("- Releases (WI-195).");
    expect(after.indexOf("## 1.0.0\n")).toBeLessThan(after.indexOf("## 1.0.0-rc.1"));
  });

  it("refuses what is not a version, a version it has, and an Unreleased with no line", () => {
    expect(() => prepareChangelog(before, "1.0")).toThrow(/not a version/);
    expect(() => prepareChangelog(before, "0.9.0")).toThrow(/already has a section/);
    const empty = changelog(section("Unreleased"), section("0.9.0", "- Older (WI-100)."));
    expect(() => prepareChangelog(empty, "1.0.0")).toThrow(/nothing to release/);
  });

  it("writes LF line endings, even from a CRLF changelog (WS-196 review)", () => {
    const crlf = before.replace(/\n/g, "\r\n");
    expect(prepareChangelog(crlf, "1.0.0")).toBe(prepareChangelog(before, "1.0.0"));
    expect(prepareChangelog(crlf, "1.0.0-rc.1")).toBe(prepareChangelog(before, "1.0.0-rc.1"));
  });
});

describe("imageCleanup (WS-197 section 2)", () => {
  const DIGEST = `sha256:${"a".repeat(64)}`;
  const SINCE = "2026-12-08T12:39:44Z";
  const image: PackageVersion = {
    id: 1,
    name: DIGEST,
    created_at: "2026-12-08T12:40:00Z",
    tags: ["1.0.0-rc.2"],
  };
  const attestation: PackageVersion = {
    id: 2,
    name: `sha256:${"b".repeat(64)}`,
    created_at: "2026-12-08T12:40:30Z",
    tags: [],
  };
  const older: PackageVersion = {
    id: 3,
    name: `sha256:${"c".repeat(64)}`,
    created_at: "2026-12-01T10:00:00Z",
    tags: ["1.0.0-rc.1"],
  };
  const olderUntagged: PackageVersion = { ...older, id: 4, tags: [] };
  const laterTagged: PackageVersion = { ...attestation, id: 5, tags: ["other"] };

  it("deletes this run's image and the untagged versions pushed since the draft", () => {
    expect(
      imageCleanup([older, image, olderUntagged, attestation, laterTagged], DIGEST, SINCE),
    ).toEqual({ kind: "versions", ids: [1, 2] });
  });

  // GitHub refuses to delete a package's last tagged version (owner, 2026-12-08).
  it("deletes nothing, and names the package, when no other version carries a tag", () => {
    expect(imageCleanup([image, attestation], DIGEST, SINCE)).toEqual({ kind: "package" });
    expect(imageCleanup([image], DIGEST, SINCE)).toEqual({ kind: "package" });
    expect(imageCleanup([olderUntagged, image, attestation], DIGEST, SINCE)).toEqual({
      kind: "package",
    });
  });

  it("deletes nothing when no version is this run's", () => {
    expect(imageCleanup([older, olderUntagged], DIGEST, SINCE)).toEqual({ kind: "nothing" });
    expect(imageCleanup([], DIGEST, SINCE)).toEqual({ kind: "nothing" });
  });
});
