import { describe, expect, it } from "vitest";

import { read } from "./doc-checks";

describe("doc 0007, releases and versioning (WS-153)", () => {
  const doc = () => read("docs/canonical/0007-releases-and-versioning.md");

  it("is approved, by WT-15's proposal P1", () => {
    expect(doc()).toMatch(/^- Status: Approved \(2026-12-03, .*P1/m);
  });

  it.each([
    "Version numbers",
    "One number",
    "Where the version shows",
    "Branches and tags",
    "Release notes",
    "The release workflow",
    "The published image",
    "The compatibility promise",
    "Releasing",
    "Reporting a vulnerability",
  ])("has a section for %s", (title) => {
    expect(doc()).toMatch(new RegExp(String.raw`^## \d+\. ${title}$`, "m"));
  });

  it("is what doc 0004 section 8 points to, from 1.0.0", () => {
    const section =
      read("docs/canonical/0004-api-conventions.md")
        .split(/^## 8\./m)[1]
        ?.split(/^## 9\./m)[0] ?? "";

    expect(section).toContain("`1.0.0`");
    expect(section).toContain("0007");
    expect(section).not.toContain("Until the first tagged release");
  });

  it("is named by SECURITY.md, which says how to report privately", () => {
    const security = read("SECURITY.md");

    expect(security).toContain("private vulnerability reporting");
    expect(security).toContain("0007");
  });
});
