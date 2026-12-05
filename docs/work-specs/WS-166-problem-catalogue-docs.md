# WS-166 — Doc 0004 and agents guide track the catalogue

- Status: Done (approved within WT-19; done on 2026-12-05)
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

- **A shared module, `scripts/problem-docs.ts`.** Not in the first files table: both tests
  read `| status | code |` rows, so the readers (`codeRows`, `statusDrift`,
  `catalogueDrift`, `guideCodeDrift`) live once there, beside `doc-checks.ts` rather than
  in it, so that `pnpm skills:sync` and the image-pin check, which import `doc-checks.ts`,
  do not load the API schemas. The table above now lists it.
- **One more doc 0004 test**: the section still says codes are never renamed or reused
  (the work-item's rule), so the sentence cannot be lost when the tables are edited.
- **`docs/agents.md` unchanged.** Every code it names is in the catalogue with the status
  it gives; no drift was found.

## Implementation record

- **Reproduced first:** doc 0004's `Meaning` cells differed from the catalogue's
  documentation sentences for every specific code (no final full stop; `version_conflict`
  also lacked "as its `GET` returns it"), and the base table had no meanings.
- **Red:** `f0e2ed1` (rebased from `e23359c`). `api-conventions.test.ts` failed 1 of 6:
  "gives every code the catalogue's status and documentation sentence", 39 drifts. The guide
  had no drift, so its new tests passed on the real guide; with drift planted by hand
  (`400 link_exists`, a `400 payload_too_large` table row, `429 too_many_stream`) both new
  guide tests failed with those three findings, and the guide was restored.
- **Green:** `9b1cf47`, the tables rewritten from the catalogue by a throwaway script (not
  committed), then Prettier; the sentence naming the test now names the catalogue.
- **Existing tests changed** (`scripts/agents-guide.test.ts`): "names only real problem
  codes in its errors section" became two tests over the whole guide (catalogue codes with
  their status; the errors table's rows); the sprint test and "names only real problem
  codes, and the four of sub-tasks and links (WS-138)" (now "names the four codes of
  sub-tasks and links") keep their must-name checks and drop their realness checks, which
  the whole-guide test covers. `scripts/api-conventions.test.ts` keeps its WS-083 test.
- **Quality gate:**
  - `0849289`: `pnpm check` passed. `pnpm test`: 3611 passed, 6 failed, all
    `Test timed out in 5000ms` in integration files this item does not touch
    (event-stream, audit, task-filter, task-move), while another worktree ran its own
    tests on the same PostgreSQL and lint ran here.
  - Rebased on `origin/main` (`a27c4ea`, docs-only commits). The four files alone, still
    under that load: 12 timeouts.
  - `98a9698` (review fixes, on `origin/main`): `pnpm check` passed (lint alone took
    627 s). `pnpm test`: 3597 passed, 20 failed in 10 files this item does not touch: 18
    `Test timed out` and two cleanup queries after them. The 10 files again: 214 passed, 2
    timed out; those 2 files again: 21 passed. So every test passes; none failed twice.
  - `pnpm test:e2e` on `98a9698`, holding the e2e lock: 162 passed, 3 failed (two 30 s
    timeouts in the WS-171 avatar accessibility test, one `ECONNRESET` in the epics spec).
    Those again: all passed. Nothing under `src/`, `mcp/` or `tests/` changed in this item.
  - Rebased on `origin/main` `89e59b1` (WI-173 merged meanwhile; no conflict), `744835a`:
    `pnpm check` passed. `pnpm test`: 3616 passed, 11 `Test timed out in 5000ms` in 5 files;
    those files again: 30 passed. `pnpm test:e2e`: 160 passed, 8 failed (timeouts, a reset
    connection, and elements not found in time, in avatars, links, planning, priority,
    projects and sprint-field specs); those again: 10 passed.

### Code review (against `main`)

Standards: no hard violations. Spec: nothing implemented wrong, no scope creep.

- **The catalogue entry's shape written out again** (standards). Fixed: `problem-docs.ts`
  and the `Retry-After` test use the exported `ProblemCatalogueEntry`.
- **`otherName` says nothing** (standards). Fixed: renamed `isOtherGuideName`.
- **`catalogueDrift` pushed onto the array `statusDrift` returned** (standards). Fixed: it
  builds a new array.
- **Near-duplicate code patterns** (standards). Answered: the three patterns read three
  different things (a table row, a span with a status, a bare snake_case span); the older
  sprint test keeps its own, which only picks spans to look for. One shared constant would
  join them for little gain.
- **The errors-table test repeats part of `guideCodeDrift`** (standards). Answered: kept on
  purpose. It says the errors section has a table of codes (more than three rows), which the
  whole-guide check does not; its status check costs nothing.
- **No `problem-docs.test.ts`** (standards). Answered: as with `doc-checks.ts`, the helpers'
  fixture tests sit in the two tests that use them.
- **A `NNN code` span with a one-word code was not checked** (spec). Fixed: the span pattern
  takes one-word codes; the fixture has `403 conflict`.
- **A bare one-word span (`conflict`) is not checked** (spec). Answered: a one-word span
  cannot be told from a field name (`errors`, `current`), so it is not a code to the check;
  the guide names such codes in its errors table or with a status, which are checked.
- **The `Retry-After` check depended on key order** (spec). Fixed: it compares sets.
- **Statuses, deviations, CHANGELOG** (both). Done in this commit and the one before.

## Follow-ups

From `/retro` on this session, most severe first. None blocks this item.

1. **The gate is not trustworthy while sessions share one machine.** Lint took 627 s and
   `pnpm test` timed out 6 to 20 tests per run in files this item does not touch, because
   other worktrees ran their suites at the same time; three reruns were needed to see every
   test pass. A per-test 5 s timeout under parallel workers is the trigger. Proposal: let
   `pnpm test` take a longer timeout from an environment variable (or one worker fewer)
   when several worktrees share the host, and a gate lock in the notes folder like the e2e
   one, so sessions take turns. Playwright showed the same (two 30 s timeouts, one reset
   connection, all passing on rerun). Only observed, not tried.
2. **Doc 0004 section 3's status table is not checked.** Its `413` and `429` rows repeat
   facts the catalogue and budgets hold (512 KiB, `Retry-After`); nothing ties them. Small:
   a test could check that every status there has a catalogue code. Read only.
3. **Adding a code now means a doc 0004 row in the catalogue's words.** The failure message
   gives the exact sentence, but writing the row is still by hand. If codes are added
   often, a `pnpm` script that prints a row from the catalogue would save it. Not needed yet.
