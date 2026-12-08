// The owner's checklist, docs/releasing.md (WS-196 seam 3): it names what the release
// workflow and scripts/release.ts name, so a change to either shows here. Whether its steps
// are right against GitHub is the first release's test, not this one.
import { describe, expect, it } from "vitest";

import { read, sectionHeadings } from "./doc-checks";
import { IMAGE, RELEASE_PR_FILES } from "./release";
import { COMMANDS } from "./release-cli";

const GUIDE = "docs/releasing.md";

/** A `##` section's text, each run of whitespace as one space. */
function section(markdown: string, title: string): string {
  const start = markdown.indexOf(`\n## ${title}\n`);
  if (start === -1) throw new Error(`no section "${title}"`);
  const rest = markdown.slice(start + 1);
  const next = rest.indexOf("\n## ", 1);
  return (next === -1 ? rest : rest.slice(0, next)).replace(/\s+/g, " ");
}

/** The inputs of the release workflow's `workflow_dispatch`. */
function dispatchInputs(): string[] {
  const yaml = read(".github/workflows/release.yml");
  const inputs = yaml.slice(yaml.indexOf("    inputs:\n"), yaml.indexOf("\n  pull_request:"));
  return [...inputs.matchAll(/^ {6}([\w-]+):$/gm)].map((match) => match[1] ?? "");
}

describe("docs/releasing.md (WS-196 section 2)", () => {
  const guide = read(GUIDE);
  const flat = guide.replace(/\s+/g, " ");

  it("has the checklist's sections, in order", () => {
    expect(sectionHeadings(guide)).toEqual([
      "Before you start",
      "1. Choose the commit",
      "2. Open the release pull request",
      "3. Merge it",
      "4. Dry run",
      "5. Release",
      "6. Check it",
      "7. The first publish only",
      "8. Install it",
      "When a release fails partway",
      "A wrong release",
      "Patch an older release",
    ]);
  });

  it("runs release.yml with each of its inputs, a dry run first", () => {
    const inputs = dispatchInputs();
    expect(inputs).toEqual(["version", "dry_run"]);
    expect(guide).toContain(".github/workflows/release.yml");
    for (const input of inputs) expect(guide).toContain(`-f ${input}=`);
    const dry = section(guide, "4. Dry run");
    expect(dry).toContain("-f dry_run=true");
    expect(section(guide, "5. Release")).toContain("-f dry_run=false");
  });

  it("reads the commit's check runs and statuses, as the refusals do (WS-196 review)", () => {
    const choose = section(guide, "1. Choose the commit");
    expect(choose).toContain("/check-runs");
    expect(choose).toContain("/status");
  });

  it("waits for the checks the image workflow adds, by their names (WS-196 review)", () => {
    const image = read(".github/workflows/image.yml");
    const names = [...image.matchAll(/^ {4}name: (.+)$/gm)].map((match) => match[1] ?? "");
    expect(names.length).toBeGreaterThan(0);
    const merge = section(guide, "3. Merge it");
    for (const name of names) expect(merge).toContain(`\`${name}\``);
  });

  it("names each file a release pull request changes", () => {
    const step = section(guide, "2. Open the release pull request");
    for (const file of RELEASE_PR_FILES) expect(step).toContain(`\`${file}\``);
    expect(step).toContain("pnpm openapi:generate");
  });

  it("names the image, the environment and the deploy key's bypass", () => {
    expect(guide).toContain(IMAGE);
    expect(flat).toContain("environment `release`");
    expect(section(guide, "7. The first publish only")).toMatch(/admin bypass/);
    expect(section(guide, "7. The first publish only")).toMatch(/public/);
  });

  it("shows only the release-cli.ts commands that exist", () => {
    const shown = [...guide.matchAll(/release-cli\.ts (\w+)/g)].map((match) => match[1] ?? "");
    expect(shown).toContain("prepare");
    for (const command of shown) expect(COMMANDS).toContain(command);
  });

  it("says what each failure leaves, and that a tag is never moved", () => {
    const failing = section(guide, "When a release fails partway");
    expect(failing).toMatch(/refused/i);
    expect(failing).toMatch(/before the tag/);
    expect(failing).toMatch(/after the tag/);
    // The Latest badge as releaseFlags decides it, never GitHub's default (WS-196 review).
    expect(failing).toContain("--latest=false");
    // A candidate's fix also goes under "Unreleased", which the release moves.
    expect(failing).toMatch(/release candidate[^.]*both/);
    // A first publish's image is its package's only version: the owner deletes the package (WS-197).
    expect(failing).toMatch(/first publish[^.]*package `symdeck`/);
    expect(failing).toContain('"Delete this package"');
    const wrong = section(guide, "A wrong release");
    expect(wrong).toMatch(/never/);
    expect(wrong).toMatch(/next version/);
  });

  it("patches an older release from release/X.Y, with the fix on main first", () => {
    const patch = section(guide, "Patch an older release");
    expect(patch).toContain("`vX.Y.0`");
    expect(patch).toMatch(/`main` first/);
    expect(patch).toContain("git cherry-pick");
    expect(patch).toContain("--ref release/X.Y");
    expect(patch).toContain("refs/heads/release/*");
  });
});

describe("the docs that point at the checklist (WS-196 section 6)", () => {
  it("doc 0007 section 5: a candidate copies Unreleased, a release moves it", () => {
    const doc = read("docs/canonical/0007-releases-and-versioning.md").replace(/\s+/g, " ");
    const releaseNotes = doc.slice(doc.indexOf("## 5. Release notes"), doc.indexOf("## 6."));
    expect(releaseNotes).toContain('A release candidate copies "Unreleased"');
    const branches = doc.slice(doc.indexOf("## 4. Branches"), doc.indexOf("## 5."));
    expect(branches).toContain("refs/heads/release/*");
  });

  it("CONTRIBUTING.md points at it", () => {
    expect(read("CONTRIBUTING.md")).toContain("docs/releasing.md");
  });
});
