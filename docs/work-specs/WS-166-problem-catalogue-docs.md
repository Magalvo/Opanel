# WS-166 — Doc 0004 and agents guide track the catalogue

- Status: Approved (within WT-19)
- Work-item: [WI-166](../work-items/WI-166-problem-catalogue-docs.md)
- Canonical docs: [0004](../canonical/0004-api-conventions.md) section 4; work-track
  [WT-19](../work-tracks/WT-19-problem-catalogue.md) (decisions 5 and 7 slice 3, seam 3);
  [agents guide](../agents.md)

## Approach

WT-19 decisions 5 and 7 (slice 3) apply. WI-164 left the **Problem catalogue** as
`PROBLEM_CATALOGUE` in `src/lib/schemas/problem.ts`; each entry has a status, a default
detail and a documentation sentence. Doc 0004 section 4 and the agents guide are hand
written; this item makes their tests check them equal to the catalogue, and the docs follow.

**Doc 0004 section 4: checked equal, not generated.** The tables stay Markdown that
Prettier formats; a test reads every table row of the section and checks it against the
catalogue. Generating the tables would need a script and a second check that its output is
committed, for no more safety. The check:

- every row's code is a catalogue code, every catalogue code has exactly one row (as today,
  WS-083);
- the row's status is the entry's status;
- the row's `Meaning` cell is the entry's documentation sentence, word for word.

Both tables (base and specific) are rows of the one catalogue: the base table gains a
`Meaning` column so that every row is checked the same way. Which codes are "base" stays a
choice of the doc (the nine codes of every API, as today); the catalogue has no such flag
and this item adds none. The specific table keeps its `Work-spec` column, which records
where each code came from and is not part of the catalogue. The `Meaning` cells change to
the catalogue's sentences (the code is the source; the catalogue is not edited, since its
sentences are also the OpenAPI text WI-165 builds). The rule that codes are never renamed
or reused stays, and the sentence that names the test now names this one too.

The rule "every `429` carries `Retry-After`" is also checked against the catalogue: the
entries flagged `retryAfter` are exactly those with status `429`.

**Agents guide: its named codes are a subset of the catalogue, with their status.** Today
three tests each check one section's code spans by a pattern. They are replaced by checks
over the whole guide:

- every snake_case code span is a catalogue code, unless it is an agent role
  (`AGENT_ROLES`), a link type (`TASK_LINK_TYPES`) or an MCP tool name (`opanel_…`);
- every `NNN code` span (`409 link_exists`) and every row of the errors table has the
  catalogue's status for its code;
- the sections keep naming the codes they must name (the errors table's rows, the four
  of sub-tasks and links, the four of sprints), as the old tests did.

**Not changed:** `src/lib/schemas/problem.ts`, any contract, the OpenAPI document (WI-165),
any runtime behaviour.

## Files

| Path                                               | Change                              |
| -------------------------------------------------- | ----------------------------------- |
| `scripts/api-conventions.test.ts`                  | modify                              |
| `scripts/agents-guide.test.ts`                     | modify                              |
| `docs/canonical/0004-api-conventions.md`           | modify                              |
| `docs/agents.md`                                   | modify, only if a check finds drift |
| `docs/work-items/WI-166-problem-catalogue-docs.md` | modify (status)                     |
| `docs/work-specs/WS-166-problem-catalogue-docs.md` | create                              |
| `CHANGELOG.md`                                     | modify                              |

## Data model changes

None.

## API contract

None.

## Seams

Seam 3 of WT-19, the doc sync tests in `scripts/` (prior art: `api-conventions.test.ts`,
WS-083; `agents-guide.test.ts`, WS-078). They go through `PROBLEM_CATALOGUE` and the Markdown
files. They catch a row, a status or a meaning that disagrees with the catalogue, a missing
or duplicate row, and a guide span naming a code the catalogue lacks or with the wrong
status. They miss runtime HTTP behaviour (unchanged, covered by WI-164's tests) and the
guide's free prose about a code.

## Test plan (written first, in this order)

| #   | Level | Test                                                                                   | Covers criterion |
| --- | ----- | -------------------------------------------------------------------------------------- | ---------------- |
| 1   | unit  | doc 0004: every row's status is its catalogue entry's status                           | 1, 3             |
| 2   | unit  | doc 0004: every row has a meaning, and it is the entry's documentation sentence        | 1, 3             |
| 3   | unit  | doc 0004: codes are the catalogue's, once each (kept from WS-083)                      | 1, 3             |
| 4   | unit  | doc 0004: the `retryAfter` entries are exactly the `429` ones                          | 1                |
| 5   | unit  | guide: every snake_case span is a catalogue code, a role, a link type or an MCP tool   | 2, 3             |
| 6   | unit  | guide: every `NNN code` span and errors-table row has the catalogue's status           | 2, 3             |
| 7   | unit  | the row and span readers find a planted wrong status, meaning or code (drift fixtures) | 3                |

Criterion 4 (no runtime change) is met by touching no file under `src/`.

## Risks and open questions

- WI-165 runs in parallel and may edit `docs/canonical/0004-api-conventions.md` (the
  sentence about versioned writes documenting each `409`). Whichever merges second takes
  the other in; the tables are this item's.
- A new code added later needs its doc 0004 row with the catalogue's sentence: the test
  says which, which is the point.

## Deviations

## Implementation record

## Follow-ups
