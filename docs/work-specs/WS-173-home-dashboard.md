# WS-173 — Home page as a personal dashboard

- Status: Draft (must be `Approved` before any code is written, recorded here: for an item
  of an approved track, `Approved (within WT-NN)` by the session that writes it, unless it
  needs what the track did not decide (`AGENTS.md` section 4 step 6); otherwise
  `Approved (approved by the owner on YYYY-MM-DD, ...)`)
- Work-item: WI-173
- Canonical docs: [0003 task management](../canonical/0003-task-management.md)

## Approach

How the work-item will be implemented and why this way. Point at the track's decisions
rather than repeating them.

## Files

| Path | Change          |
| ---- | --------------- |
|      | create / modify |

## Data model changes

Tables, columns, indexes, migration name. "None" if none.

## API contract

Endpoints, Zod schemas, status codes, required scopes. "None" if none.

## Seams

The public interfaces the tests go through, from the track's testing decisions or agreed
with the owner: for each, what it catches and what it misses.

## Test plan (written first, in this order)

| #   | Level                    | Test | Covers criterion |
| --- | ------------------------ | ---- | ---------------- |
| 1   | unit / integration / e2e |      |                  |

## Risks and open questions

Questions for the owner, each with a recommendation and its alternative. Risks, and what
the tests do not cover.

## Deviations

Added while implementing, empty until then. Each place where the code differs from the text
above, or where the text left a choice open: what was done and why. A deviation that
changes behaviour, scope or an existing test is the owner's decision, asked before it is
made, and says so here; then the text above is corrected.

## Implementation record

Added while implementing, so the next contributor can check the work without its session:

- **Reproduced first:** each case the approach calls broken, failing on the old code before
  any change. A case that passes is raised with the owner.
- **Red:** the commit with the failing tests, and how many failed.
- **Existing tests changed:** each one, by file and name, and why.
- **Quality gate:** every run, by commit, including those that failed and why, up to the
  run on the branch with `main` taken in (`AGENTS.md` section 8).
- Anything measured (load, timings), and how.

## Follow-ups

Found while implementing and left out of scope: what, where, and whether it was run or only
read. Each is also recorded in the index by an index commit (`AGENTS.md` section 4).
