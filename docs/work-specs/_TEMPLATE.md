# WS-NNN — Title

- Status: Draft (must be `Approved` by the owner before any code is written; the approval
  is recorded here: `Approved (approved by the owner on YYYY-MM-DD, ...)`)
- Work-item: WI-NNN
- Canonical docs: links

## Approach

How the work-item will be implemented and why this way.

## Files

| Path | Change          |
| ---- | --------------- |
|      | create / modify |

## Data model changes

Tables, columns, indexes, migration name. "None" if none.

## API contract

Endpoints, Zod schemas, status codes, required scopes. "None" if none.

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
