// The work method of the agent skills (WS-157): AGENTS.md, CODING_STANDARDS.md, the doc
// templates and docs/agents/ say what the work-spec decided.
import { existsSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import { read, ROOT, sectionHeadings } from "./doc-checks";

/**
 * The text of a markdown section, from its heading to the next heading of its level, with
 * each run of whitespace as one space, so a phrase is found however Prettier wraps it.
 */
function section(markdown: string, heading: string): string {
  const start = markdown.indexOf(`\n${heading}`);
  if (start === -1) throw new Error(`no section "${heading}"`);
  const level = /^#+/.exec(heading)?.[0] ?? "##";
  const rest = markdown.slice(start + 1 + heading.length);
  const next = new RegExp(`\\n${level} `).exec(rest);
  return (heading + (next ? rest.slice(0, next.index) : rest)).replace(/\s+/g, " ");
}

/** The needles that do not appear in text in the order given; empty when all do. */
function missingInOrder(text: string, needles: readonly string[]): string[] {
  const missing: string[] = [];
  let from = 0;
  for (const needle of needles) {
    const at = text.indexOf(needle, from);
    if (at === -1) missing.push(needle);
    else from = at + needle.length;
  }
  return missing;
}

describe("the doc templates (WS-157)", () => {
  it("WS-157 test 3: the work-track template has the /to-spec sections, in order", () => {
    expect(sectionHeadings(read("docs/work-tracks/_TEMPLATE.md"))).toEqual([
      "Goal",
      "Problem",
      "Solution",
      "User stories",
      "Implementation decisions",
      "Testing decisions",
      "In scope",
      "Out of scope",
      "Work-items",
      "Exit criteria",
    ]);
  });

  it("WS-157 test 4: a work-item is a vertical slice for one session; a work-spec has Seams", () => {
    const item = read("docs/work-items/_TEMPLATE.md");
    expect(sectionHeadings(item)).toContain("What to build");
    expect(item).toMatch(/vertical slice/i);
    expect(item).toMatch(/one fresh session/i);
    expect(item).toContain("Approved (with WT-NN)");

    const spec = sectionHeadings(read("docs/work-specs/_TEMPLATE.md"));
    expect(spec).toContain("Seams");
    expect(spec.indexOf("Seams")).toBeLessThan(spec.findIndex((h) => h.startsWith("Test plan")));
  });
});

describe("AGENTS.md (WS-157)", () => {
  const agents = () => read("AGENTS.md");

  it("WS-157 test 5: section 4 runs the skills' flow, with the owner's stop at the work-track", () => {
    const flow = section(agents(), "## 4. Spec-driven workflow");
    expect(
      missingInOrder(flow, [
        "`/grill-with-docs`",
        "`/to-spec`",
        "`/to-tickets`",
        "The owner approves the work-track and its work-items at once",
        "`/implement WI-NNN`",
        "`/code-review`",
        "`/pr`",
        "`/retro`",
      ]),
    ).toEqual([]);
    expect(flow).toContain("**Flow for a small change**");
    expect(flow).toContain("the owner approves the work-spec");
    expect(flow).toContain("`/triage`");
    expect(
      missingInOrder(flow, [
        "a schema change",
        "an API contract change",
        "a public endpoint (hard rule 6)",
        "scope beyond the item",
        "a departure from a decision of the track",
      ]),
    ).toEqual([]);
    expect(flow).toContain(
      "Several sessions may work the frontier at once, one item each (hard rule 10)",
    );
  });

  it("WS-157 test 6: the layering rules live in CODING_STANDARDS.md, which AGENTS.md points at", () => {
    expect(existsSync(join(ROOT, "CODING_STANDARDS.md"))).toBe(true);
    const standards = read("CODING_STANDARDS.md");
    expect(standards).toContain("Services own business rules");
    expect(standards).toContain("The database is never mocked");
    expect(agents()).toContain("`CODING_STANDARDS.md`");
    expect(agents()).not.toContain("Services own business rules");
  });

  it("WS-157 test 7: the definition of done asks for /code-review, /pr and /retro", () => {
    const done = section(agents(), "## 7. Definition of done");
    expect(missingInOrder(done, ["`/code-review`", "`/pr`", "`/retro`"])).toEqual([]);
  });

  it("stays under its 300-line limit", () => {
    expect(agents().split("\n").length).toBeLessThanOrEqual(300);
  });
});

describe("docs/agents/issue-tracker.md (WS-157)", () => {
  it("WS-157 test 9: defines the frontier, and runs /implement-spec one pull request per item", () => {
    const tracker = read("docs/agents/issue-tracker.md");
    expect(tracker).toMatch(/frontier/i);
    expect(tracker).toContain("`/implement-spec`");
    expect(tracker).toContain("hard rule 10");
  });
});
