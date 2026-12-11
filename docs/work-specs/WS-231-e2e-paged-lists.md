# WS-231 — Journeys load every page of a paged list

- Status: Done (approved by the owner on 2026-12-10, with WI-231 and questions 1 to 3 as
  recommended: the Portuguese `reveal` copies stay, a `CODING_STANDARDS.md` line, no
  changelog line; done on 2026-12-10)
- Work-item: [WI-231](../work-items/WI-231-e2e-paged-lists.md)
- Canonical docs: none (test code only)

## Approach

The end-to-end database is migrated, never emptied (`tests/e2e/prepare.ts`), and every
journey adds accounts and projects. `/projects` and `/people` list 50 rows a page, oldest or
by name first, so a row a journey just made is often on a later page. Two journeys already
page through: `showEveryProject` (private in `projects.spec.ts`, WS-110) and `showEveryone`
(private in `people.spec.ts`, WS-048 and WS-049). The avatars journey in
`accessibility.spec.ts` (WS-171) does not, so it fails once `/people` has more than 50 rows.

One new module, `tests/e2e/paged-lists.ts`:

- **`showEveryProject(page)`** and **`showEveryone(page)`**, the two names callers use today.
  Both call one private `loadEveryPage(page, path)` with `"/api/v1/projects?"` or
  `"/api/v1/accounts?"`.
- **`loadEveryPage`** first waits for the list: `expect(page.getByRole("table")).toBeVisible()`.
  Both pages render their rows in one table. `isVisible` does not wait, so without this
  step a call made before the first page is on screen sees no "Load more" and returns at
  once: the failure the WS-206 retro traced. Then it keeps today's loop: while "Load more"
  is visible, click it, wait for the list response of that path, and wait until no disabled
  "Load more" is left, so a second click never asks for the same page again.
- The module's doc comment says why it exists: the kept database, pages of 50, and that an
  absence check on page one only proves the row is not on page one.

Callers:

- `projects.spec.ts`: the Viewer journey imports `showEveryProject`; the private copy goes.
  Its own `expect(page.getByRole("table")).toBeVisible()` before the call stays (it is also
  what the journey checks).
- `people.spec.ts`: three journeys import `showEveryone`; the private copy goes.
- `accessibility.spec.ts`: the avatars journey calls `showEveryone(page)` after
  `page.goto("/people")`, before it looks for its person's row.

Other visits to these lists need no change: the People journey of `accessibility.spec.ts`
(line 567) takes the first row with an Actions menu, `agents.spec.ts` checks the sidebar,
and `projects-language.spec.ts` checks only the list's chrome. The two Portuguese journeys
(`interface-language-exit.spec.ts`, `people-teams-agents-language.spec.ts`) keep their own
`reveal`, which clicks "Carregar mais" until its target shows (question 1).

`CODING_STANDARDS.md` gains one line under "Tests" (question 2):

> A journey that looks for a row of a paged list, or checks that a row is absent, first
> loads every page with `tests/e2e/paged-lists.ts`: the end-to-end database is never emptied.
> The Portuguese journeys page with their own `reveal` until the row shows (WS-231).

## Files

| Path                              | Change                                                 |
| --------------------------------- | ------------------------------------------------------ |
| `tests/e2e/paged-lists.ts`        | create                                                 |
| `tests/e2e/projects.spec.ts`      | modify (import the helper, drop the private copy)      |
| `tests/e2e/people.spec.ts`        | modify (import the helper, drop the private copy)      |
| `tests/e2e/accessibility.spec.ts` | modify (the avatars journey loads every page)          |
| `CODING_STANDARDS.md`             | modify (one line under "Tests", question 2)            |
| `CHANGELOG.md`                    | none (test code only, nothing a user sees; question 3) |

## Data model changes

None.

## API contract

None.

## Seams

The journeys themselves, through the running app, as today: the helpers are test code and
get no tests of their own. A journey that uses one catches a row that is on a later page; it
does not catch a helper that returns early on an empty list (no table), which neither list
shows in a run: `/people` always lists the signed-in account, and every run creates projects.

## Test plan (written first, in this order)

| #   | Level | Test                                                                                                                                                           | Covers criterion |
| --- | ----- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------- |
| 1   | e2e   | Reproduce: `accessibility.spec.ts -g "avatars"` alone, against the kept end-to-end database once it has more than 50 accounts, fails on the person's row (red) | 3, 4             |
| 2   | e2e   | The avatars journey calls `showEveryone` from the new module, and passes alone in both colour schemes (green)                                                  | 1, 3, 4          |
| 3   | e2e   | `projects.spec.ts` and `people.spec.ts` on the shared module, run alone, pass (refactor)                                                                       | 1, 2             |
| 4   | e2e   | Full quality gate, `pnpm test:e2e` included                                                                                                                    | 4                |

No test of the helper in isolation: it has one behaviour, which the journeys above exercise.

## Risks and open questions

1. **The Portuguese `reveal` copies.** `interface-language-exit.spec.ts` and
   `people-teams-agents-language.spec.ts` each keep a private `reveal(page, target)` that
   clicks "Carregar mais" until its target shows (no absence checks, so it is not wrong
   today). Recommendation: leave them, and record a follow-up. Alternative: move one
   `reveal(page, target, label)` into the new module too, which widens the item to two
   more files and a second paging style.
2. **The `CODING_STANDARDS.md` line.** Recommendation: add it, so `/code-review` checks new
   list journeys and an agent finds the module. Alternative: only the module's doc comment.
3. **Changelog.** Recommendation: no line, as WS-203 (development only). Alternative: one
   line under "Unreleased".

Risks:

- WI-206 (Magalvo/Symdeck#252) changes the private `showEveryProject` and adds two callers in
  `projects.spec.ts`. Whichever merges second takes `main` in and moves those callers onto
  the module; the change is the import and the deleted copy.
- Each full run adds rows, so a journey that pages through grows slower over time. A
  journey today clicks at most a few pages; not measured, not in scope.

## Deviations

- Test plan row 1: the avatars journey run once alone passed (2 of 2), as the kept database
  then held fewer than 50 accounts. The red run repeats it instead
  (`--repeat-each=30`, 60 runs), each run adding one account. No change of behaviour or
  scope.
- The `CODING_STANDARDS.md` line gained a second sentence, naming the Portuguese `reveal`
  copies that question 1 keeps, so that `/code-review` does not flag them (found by the
  review below). It follows the owner's answer to question 1; no new decision.

### Review (`/code-review` against `main`)

- Standards: no hard violation. Fixed: the new standards line contradicted the `reveal`
  copies question 1 keeps, and its wording had drifted from the approved line (deviation
  above). Answered judgement calls: `showEveryProject` and `showEveryone` only pass a path
  to `loadEveryPage` (Middle Man): kept, as the spec names them and journeys read better;
  `listPath` is a bare URL prefix (Primitive Obsession): unchanged from the old copies.
- Spec: nothing missing, no scope creep. Notes kept as they are: `getByRole("table")`
  relies on each list page showing one table (true today, strict mode would say so); the
  response predicate matches any page of the list, as the old copies did.

## Implementation record

- **Reproduced first:** on `4cc8a6b` (no test change), `playwright test
tests/e2e/accessibility.spec.ts -g "avatars" --repeat-each=30`: 19 failed, 43 passed.
  14 failed at the person's row on `/people` (`accessibility.spec.ts:865`, element not
  found): the paging failure. The other 5 are not about paging: 3 at the board card's
  avatar (line 879) with the board still "Loading the board…" after 5 seconds, and 2 test
  timeouts (30 seconds). See "Follow-ups".
- **Red:** the existing avatars journey, unchanged, is the failing test (above); no new test.
- **Green:** `171e94a`, the same 60-run command: 62 passed (60 plus the two setup
  projects), none failed, none flaky. `people.spec.ts` and `projects.spec.ts` alone:
  14 passed.
- **Existing tests changed:** `people.spec.ts` (three journeys) and `projects.spec.ts` (the
  Viewer journey) import the helpers instead of keeping private copies; their steps are
  unchanged. `accessibility.spec.ts` › "avatars have no accessibility violations" loads
  every page of `/people` before it looks for its person.
- **Quality gate:** on `171e94a`: `pnpm check` passed (typecheck, lint, format:check);
  `pnpm test` passed (310 files, 4346 tests); `pnpm test:e2e`: 189 passed, 1 failed:
  `live-board.spec.ts:96` ("a card moved in one browser moves in the other"), its 2-second
  poll at line 111. That is the known load failure in the index's follow-ups (WI-128, WI-158
  era), in code this item does not touch; `live-board.spec.ts` alone with
  `--repeat-each=3` failed 2 of 24 the same way. Both avatars journeys passed in the full
  run.
- **`main` taken in** (`86527cf`, WI-206 merged as Magalvo/Symdeck#252): the only conflict
  was `projects.spec.ts`, where WI-206 had changed the private `showEveryProject` (wait for
  the table first, as `tests/e2e/paged-lists.ts` already does) and added the restricted
  journey. The private copy is gone; the journey's two calls use the shared helper. Gate on
  `86527cf`: `pnpm check` passed; `pnpm test` passed (310 files, 4356 tests); `pnpm
test:e2e`: 187 passed, 4 failed, all on timeouts: `activity-language.spec.ts:17`,
  `agent-badge.spec.ts:11` (light), and both avatars journeys past `/people` (the board
  still "Loading the board…" at line 881, and a 30-second timeout in axe). The machine was
  under load: Docker Desktop had just been started (the first attempt found it off). Those
  four alone: 7 passed. The restricted journey passed in the full run.
- **`main` taken in again** (`a42148e`: the reservation, Magalvo/Symdeck#253, and WI-214,
  docs and a `scripts/` test only; no conflict). Gate on `a42148e`: `pnpm check` passed;
  `pnpm test` passed (310 files, 4360 tests); `pnpm test:e2e`: 190 passed, 1 failed:
  `links-flow.spec.ts:70` on the 30-second test timeout, a journey this item does not
  touch; alone it passed (3 of 3). Both avatars journeys and the restricted journey passed.
- **`main` taken in a third time** (`7c1871b`: only this item's follow-up index commit,
  Magalvo/Symdeck#254, 15 lines of `docs/README.md`). Checked with `pnpm format:check`
  and `scripts/docs-index.test.ts` (13 passed); the full gate was not run again for an
  index-only change.

## Follow-ups

1. **The board's first load took more than 5 seconds** (read and run, not fixed). In the red
   run, 3 avatars runs failed at the board card's avatar with the board still "Loading the
   board…", and 2 hit the 30-second test timeout, while two workers repeated one journey.
   The green run of the same command (60 runs) did not see it. Likely the same load as the
   known `live-board.spec.ts` failures; worth a look with a trace if it returns.
2. **The Portuguese `reveal` copies** in `interface-language-exit.spec.ts` and
   `people-teams-agents-language.spec.ts` stay private (question 1). A shared
   `reveal(page, target, label)` in `tests/e2e/paged-lists.ts` would leave one paging module.
3. **Retro: a check instead of the standards line** (proposal, not built). Clicking "Load
   more" or "Carregar mais" in a spec file is mechanical to find: a test in
   `scripts/` could fail when a file in `tests/e2e/` other than `paged-lists.ts` clicks
   it, with an allow-list for the journeys that test "Load more" itself
   (`people.spec.ts`, WS-080). That would catch a new private copy before review does.
