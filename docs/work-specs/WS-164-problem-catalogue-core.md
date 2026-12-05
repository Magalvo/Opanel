# WS-164 — Problem catalogue, derived codes and factories

- Status: Done (approved within WT-19; done on 2026-12-04)
- Work-item: [WI-164](../work-items/WI-164-problem-catalogue-core.md)
- Canonical docs: [0004](../canonical/0004-api-conventions.md) section 4; work-track
  [WT-19](../work-tracks/WT-19-problem-catalogue.md) (decisions 1, 2, 6, 7 slice 1, 8)

## Approach

WT-19 decisions 1, 2, 6 and 7 (slice 1) apply. This item builds the catalogue and moves
factories onto it; contracts and doc 0004 stay as they are until WI-165 and WI-166.

**One catalogue.** `src/lib/schemas/problem.ts` holds `PROBLEM_CATALOGUE`: an object keyed
by every current **Problem code**. Each entry has `status` (HTTP), `detail` (default
English for the body), `documentation` (the sentence WI-165/166 will use in OpenAPI and
doc 0004), and optional `retryAfter: true` / `hasCurrent: true`. `PROBLEM_CODES` and
`ProblemCode` are derived from its keys (`as const` / `keyof`). The flat string array goes
away. `problemSchema` and the rest of the problem body stay.

**Titles.** The HTTP status phrase is not stored on the entry (doc 0004: `title` is the
status phrase). Factories map `status` → title with a small local table
(`400` → `Bad Request`, …), matching today's factories.

**Factories.** `src/server/http/errors.ts` keeps the same named exports and call-site
signatures. Each factory reads its entry from the catalogue for `status`, `code` and
default `detail`, and builds `ApiError` as today. Callers may still pass a `detail`
override (and `errors`, `retryAfterSeconds`, `current` where they already do). Factories
that always build a dynamic detail (`hasSubtasks`, and callers that must pass detail such
as `conflict` / `tooManyLinks`) still take those arguments; the catalogue default is the
doc sentence's companion for static cases and a fallback where a default already existed.

**Flags.** `rate_limited`, `too_many_streams` and `server_busy` have `retryAfter: true`.
`version_conflict` has `hasCurrent: true`. Seconds and the `current` value stay at the
throw site.

**Unchanged for this item.** `OTHER_CONFLICTS`, contract `409` prose, doc 0004 tables and
the agents guide stay; WI-165 and WI-166 migrate them. No new codes, no renames, no
on-the-wire change.

## Files

| Path                              | Change                                                    |
| --------------------------------- | --------------------------------------------------------- |
| `src/lib/schemas/problem.ts`      | modify: catalogue; derive `PROBLEM_CODES` / `ProblemCode` |
| `src/lib/schemas/problem.test.ts` | modify: catalogue key sync; entry shape                   |
| `src/server/http/errors.ts`       | modify: factories read the catalogue                      |
| `src/server/http/errors.test.ts`  | create: factory ↔ catalogue agreement; overrides; flags   |
| `docs/work-items/WI-164-*.md`     | modify: In progress → Done when shipped                   |
| `docs/work-specs/WS-164-*.md`     | this file                                                 |
| `CHANGELOG.md`                    | modify: Unreleased line                                   |

## Data model changes

None.

## API contract

None. Same **Problem codes**, statuses and body shapes.

## Seams

Seam 1 from WT-19 only:

1. **Problem catalogue module** (public catalogue / derived `ProblemCode`, factory
   helpers). Catches: entry shape; codes derived from keys; factory status, code, default
   detail; Retry-After / `current` flags; override leaves code/status fixed. Misses:
   whether every contract lists the right codes (WI-165); doc 0004 sync (WI-166).

## Test plan (written first, in this order)

| #   | Level | Test                                                                                                                                                             | Covers criterion |
| --- | ----- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------- |
| 1   | unit  | `PROBLEM_CODES` (sorted) still equals the known 39-code literal list in `problem.test.ts`                                                                        | 1, 6             |
| 2   | unit  | sorted `PROBLEM_CODES` equals sorted keys of `PROBLEM_CATALOGUE`                                                                                                 | 2                |
| 3   | unit  | every catalogue entry has `status`, non-empty `detail` and `documentation`; only the three 429 codes have `retryAfter`; only `version_conflict` has `hasCurrent` | 1                |
| 4   | unit  | for every code, the named factory's status, code and default detail match the catalogue (special args where required); `conflict` remains                        | 3, 4, 5          |
| 5   | unit  | a detail override changes only `detail`; code and status stay the catalogue's                                                                                    | 3                |
| 6   | unit  | `versionConflict` sets `current`; `rateLimited` / `tooManyStreams` / `serverBusy` set `retryAfterSeconds`                                                        | 1, 5             |
| 7   | gate  | `pnpm check` and `pnpm test` (existing suites stay green)                                                                                                        | 6                |

## Risks and open questions

None that need the owner: the track settled the shape. Risk: a factory whose default
detail string was only in `errors.ts` must be copied into the catalogue exactly, or a
call site that relied on the default string changes on the wire — tests 4 and the existing
integration suites catch that.

## Deviations

1. **Factory `detail` parameters are optional `string`, not defaulted to the catalogue
   literal.** With `exactOptionalPropertyTypes` and `as const` entries, a default of
   `PROBLEM_CATALOGUE.x.detail` made the parameter a string literal type and broke every
   call site that passes a different detail. Behaviour is unchanged: omitted detail still
   uses the catalogue default inside `fromCatalogue`.
2. **OpenAPI `Problem.code` enum order follows catalogue key order.** Regenerated
   `docs/api/openapi.json`. Same codes; only enum member order changed. No wire change.

## Implementation record

- **Reproduced first:** `PROBLEM_CODES` was a hand-maintained array; factories hard-coded
  status/detail; no `PROBLEM_CATALOGUE` (import failed in the new tests).
- **Red:** new catalogue/factory tests failed before the catalogue existed.
- **Existing tests changed:** `problem.test.ts` gained catalogue sync and entry-shape
  cases; `document.test.ts` stayed, after regenerating the OpenAPI snapshot.
- **Green:** catalogue + `fromCatalogue` factories; seam-1 tests 14 passed.
- **Quality gate:**
  - `pnpm check` passed.
  - `pnpm test`: 3513 passed, 275 files.
  - `pnpm test:e2e`: 162 passed, 1 failed (`search-flow.spec.ts:50`, known follow-up:
    sort read too early). That file alone: 3 passed. Unrelated to this item.

## Follow-ups

None from implementation. Code-review (vs `main`) found no hard standards or spec
violations; judgement-only notes on the 39-case test switch and keeping titles off the
catalogue. WI-164 stays `In progress` until the pull request merges.
