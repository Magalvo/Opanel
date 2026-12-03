import { describe, expect, it } from "vitest";

import { changelogProblems, changelogSection } from "./changelog";
import { read } from "./doc-checks";

const HEADINGS = ["Before you upgrade", "Added", "Changed", "Fixed", "Security"];

function section(title: string, body: Partial<Record<string, string>> = {}): string {
  const parts = [`## ${title}`, ""];
  for (const heading of HEADINGS) {
    parts.push(`### ${heading}`, "");
    const text = body[heading] ?? (heading === "Before you upgrade" ? "Nothing." : "");
    if (text) parts.push(text, "");
  }
  return parts.join("\n");
}

function changelog(...sections: string[]): string {
  return ["# Changelog", "", "What changes in each version.", "", ...sections].join("\n");
}

const VALID = changelog(
  section("Unreleased", { Added: "- One version (WI-153)." }),
  section("1.1.0", {
    Fixed: "- A fix (WI-160).",
    "Before you upgrade": "- Back up first (WT-15).",
  }),
  section("1.0.0", { Added: "- Sprints (WT-10)." }),
  section("1.0.0-rc.1"),
);

describe("changelogProblems (WS-153)", () => {
  it("accepts a changelog that follows doc 0007 section 4", () => {
    expect(changelogProblems(VALID)).toEqual([]);
  });

  it("wants Unreleased as the first section", () => {
    expect(changelogProblems(changelog(section("1.0.0")))).toContainEqual(
      expect.stringMatching(/Unreleased/),
    );
    expect(changelogProblems(changelog(section("1.0.0"), section("Unreleased")))).toContainEqual(
      expect.stringMatching(/Unreleased/),
    );
  });

  it("refuses an invalid version, one out of order, and one repeated", () => {
    expect(changelogProblems(changelog(section("Unreleased"), section("v1.0.0")))).toContainEqual(
      expect.stringMatching(/v1\.0\.0/),
    );
    expect(
      changelogProblems(changelog(section("Unreleased"), section("1.0.0"), section("1.1.0"))),
    ).toContainEqual(expect.stringMatching(/1\.1\.0.*newest first|order/));
    expect(
      changelogProblems(changelog(section("Unreleased"), section("1.0.0"), section("1.0.0"))),
    ).toContainEqual(expect.stringMatching(/1\.0\.0.*twice/));
  });

  it("puts a release candidate after its release, before the version below", () => {
    expect(
      changelogProblems(changelog(section("Unreleased"), section("1.0.0-rc.1"), section("1.0.0"))),
    ).toContainEqual(expect.stringMatching(/order|newest first/));
  });

  it("wants the five headings, in order, and no other", () => {
    const missing = VALID.replace("### Security\n", "");
    const swapped = changelog(
      section("Unreleased")
        .replace("### Added", "### X")
        .replace("### Changed", "### Added")
        .replace("### X", "### Changed"),
    );
    const extra = changelog(section("Unreleased") + "### Removed\n");

    for (const text of [missing, swapped, extra]) {
      expect(changelogProblems(text)).toContainEqual(expect.stringMatching(/heading/));
    }
  });

  it("wants each line to name a work-item or work-track", () => {
    const text = changelog(section("Unreleased", { Added: "- Something with no item." }));

    expect(changelogProblems(text)).toContainEqual(expect.stringMatching(/Something with no item/));
  });

  it("reads a line that wraps onto the next as one item", () => {
    const text = changelog(
      section("Unreleased", {
        Added: "- Something long that wraps\n  onto a second line (WI-153).",
      }),
    );

    expect(changelogProblems(text)).toEqual([]);
  });

  it('wants "Before you upgrade" to say "Nothing." or list steps', () => {
    const text = changelog(section("Unreleased", { "Before you upgrade": "Read the guide." }));

    expect(changelogProblems(text)).toContainEqual(expect.stringMatching(/Before you upgrade/));
  });
});

describe("changelogSection (WS-153)", () => {
  it("answers a version's section, without its title", () => {
    const text = changelogSection(VALID, "1.1.0");

    expect(text).toContain("- A fix (WI-160).");
    expect(text).not.toContain("## 1.1.0");
    expect(text).not.toContain("Sprints");
  });

  it("answers null for a version with no section", () => {
    expect(changelogSection(VALID, "2.0.0")).toBeNull();
  });
});

describe("CHANGELOG.md (WS-153)", () => {
  it("follows doc 0007 section 4", () => {
    expect(changelogProblems(read("CHANGELOG.md"))).toEqual([]);
  });
});
