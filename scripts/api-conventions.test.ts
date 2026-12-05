// Keeps canonical doc 0004 section 4 in step with the API: its tables name every
// **Problem code** of the **Problem catalogue** once (WS-083), each with the catalogue's
// status and documentation sentence (WS-166).
import { describe, expect, it } from "vitest";

import {
  PROBLEM_CATALOGUE,
  PROBLEM_CODES,
  type ProblemCatalogueEntry,
} from "@/lib/schemas/problem";

import { read } from "./doc-checks";
import { catalogueDrift, codeRows } from "./problem-docs";

/** The text of section 4, "Errors", up to section 5. */
function errorsSection(): string {
  const doc = read("docs/canonical/0004-api-conventions.md");
  const start = doc.indexOf("\n## 4.");
  const end = doc.indexOf("\n## 5.");
  if (start === -1 || end === -1) throw new Error("doc 0004 has no sections 4 and 5");
  return doc.slice(start, end);
}

describe("codeRows and catalogueDrift (WS-166)", () => {
  it("read a row's status, code and meaning, with or without more cells", () => {
    expect(
      codeRows(
        [
          "| `404`  | `not_found` | The resource does not exist. |",
          "  | `409`  | `link_exists` | The two tasks already have that link. | WS-134 |",
          "| `500`  | `internal_error` |",
          "| Status | `code` |",
        ].join("\n"),
      ),
    ).toEqual([
      { status: 404, code: "not_found", meaning: "The resource does not exist." },
      { status: 409, code: "link_exists", meaning: "The two tasks already have that link." },
      { status: 500, code: "internal_error", meaning: undefined },
    ]);
  });

  it("names a wrong status, a wrong or missing meaning, and an unknown code", () => {
    expect(
      catalogueDrift([
        { status: 404, code: "not_found", meaning: "The resource does not exist." },
        { status: 400, code: "link_exists", meaning: "The two tasks already have that link." },
        { status: 409, code: "link_exists", meaning: "Already linked." },
        { status: 500, code: "internal_error", meaning: undefined },
        { status: 409, code: "made_up", meaning: "Nothing." },
      ]),
    ).toEqual([
      "link_exists is 409, not 400",
      'link_exists means "The two tasks already have that link.", not "Already linked."',
      'internal_error means "An unexpected server error.", not ""',
      "made_up is not in the catalogue",
    ]);
  });
});

describe("canonical doc 0004, section 4 (WS-083, WS-166)", () => {
  it("lists every error code once, in a table with its status", () => {
    const codes = codeRows(errorsSection()).map((row) => row.code);

    expect([...codes].sort()).toEqual([...PROBLEM_CODES].sort());
    expect(new Set(codes).size).toBe(codes.length);
  });

  it("gives every code the catalogue's status and documentation sentence", () => {
    expect(catalogueDrift(codeRows(errorsSection()))).toEqual([]);
  });

  it("says every 429 carries Retry-After, as the catalogue flags", () => {
    expect(errorsSection()).toContain("Every `429` carries `Retry-After`");
    const entries: [string, ProblemCatalogueEntry][] = Object.entries(PROBLEM_CATALOGUE);
    const flagged = entries.filter(([, entry]) => entry.retryAfter === true).map(([code]) => code);
    const tooMany = entries.filter(([, entry]) => entry.status === 429).map(([code]) => code);
    expect(new Set(flagged)).toEqual(new Set(tooMany));
  });

  it("keeps the rule that codes are never renamed or reused", () => {
    expect(errorsSection()).toContain("Codes are never renamed or reused.");
  });
});
