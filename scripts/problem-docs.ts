// Checks the docs that name **Problem codes** against the **Problem catalogue** (WS-166):
// canonical doc 0004 section 4 and the agents guide, docs/agents.md.
import { TASK_LINK_TYPES } from "@/lib/schemas/bug-reports";
import { AGENT_ROLES } from "@/lib/schemas/permissions";
import { PROBLEM_CATALOGUE, type ProblemCatalogueEntry } from "@/lib/schemas/problem";

import { codeSpans } from "./doc-checks";

/** One table row of a doc: its status, its code, and its next cell (the meaning), if any. */
export interface CodeRow {
  readonly status: number;
  readonly code: string;
  readonly meaning: string | undefined;
}

const CATALOGUE: Readonly<Record<string, ProblemCatalogueEntry>> = PROBLEM_CATALOGUE;

/** Every row of a table whose first cell is a status and second a code. */
export function codeRows(markdown: string): CodeRow[] {
  return markdown.split(/\r?\n/).flatMap((line) => {
    const match = /^ *\| `(\d{3})` +\| `([a-z_]+)` +\|(.*)$/.exec(line);
    if (!match) return [];
    const [, status = "", code = "", rest = ""] = match;
    const meaning = rest.split("|")[0]?.trim();
    return [{ status: Number(status), code, meaning: meaning === "" ? undefined : meaning }];
  });
}

/** What a status and code say that the catalogue does not; empty when they agree. */
export function statusDrift(status: number, code: string): string[] {
  const entry = CATALOGUE[code];
  if (entry === undefined) return [`${code} is not in the catalogue`];
  if (status !== entry.status) {
    return [`${code} is ${String(entry.status)}, not ${String(status)}`];
  }
  return [];
}

/** What each row says that its catalogue entry does not; empty when they agree. */
export function catalogueDrift(rows: readonly CodeRow[]): string[] {
  return rows.flatMap((row) => {
    const entry = CATALOGUE[row.code];
    const meaning =
      entry !== undefined && row.meaning !== entry.documentation
        ? [`${row.code} means "${entry.documentation}", not "${row.meaning ?? ""}"`]
        : [];
    return [...statusDrift(row.status, row.code), ...meaning];
  });
}

/** Snake_case names a guide may use that are not **Problem codes**. */
function isOtherGuideName(span: string): boolean {
  return (
    (AGENT_ROLES as readonly string[]).includes(span) ||
    (TASK_LINK_TYPES as readonly string[]).includes(span) ||
    /^symdeck_[a-z_]+$/.test(span)
  );
}

/**
 * What a guide's code spans say that the catalogue does not; empty when they agree. A
 * snake_case span (`version_conflict`) must be a catalogue code, unless it is an agent role,
 * a link type or an MCP tool; a span with a status (`409 link_exists`) must have the code's
 * status. Table rows are spans too: `codeRows` checks their status.
 */
export function guideCodeDrift(guide: string): string[] {
  const drift = new Set<string>();
  for (const span of codeSpans(guide)) {
    const withStatus = /^(\d{3}) ([a-z]+(?:_[a-z]+)*)$/.exec(span);
    if (withStatus) {
      const [, status = "", code = ""] = withStatus;
      for (const problem of statusDrift(Number(status), code)) drift.add(problem);
    } else if (/^[a-z]+(_[a-z]+)+$/.test(span) && !isOtherGuideName(span)) {
      if (CATALOGUE[span] === undefined) drift.add(`${span} is not in the catalogue`);
    }
  }
  for (const row of codeRows(guide)) {
    for (const problem of statusDrift(row.status, row.code)) drift.add(problem);
  }
  return [...drift];
}
