# WS-198 — Board cards stay inside their column

- Status: Done (approved by the owner on 2026-12-09, with WI-198 and the risk as
  recommended: `wrap-anywhere` is accepted; done on 2026-12-09)
- Work-item: [WI-198](../work-items/WI-198-board-card-overflow.md)
- Canonical docs: [0003](../canonical/0003-task-management.md) (the board)

## Approach

A board column is a fixed `w-72` (288px) `section`. Its cards sit in a `ul.grid`, and each
card is itself a `grid` (`CARD` in `task-card.tsx`). Neither grid names its columns, so its
one implicit track is `minmax(auto, 1fr)`: never narrower than the widest content that
cannot break. The title, assignee and team carry `break-words` (`overflow-wrap:
break-word`), which breaks a long word when it is drawn but not when the browser measures
the content's minimum width. So one title with a long unbroken word sets the track of the
whole list wider than 288px; every card of the column widens with it, and the `section` does
not clip what spills, so the cards cover the next column.

Two changes, both CSS classes, nothing else:

1. **Tracks that cannot grow past their box.** `grid-cols-1` (`repeat(1, minmax(0, 1fr))`)
   on the card list in both `StaticColumn` and `SortableColumn`, on `CARD`, and on the
   backlog row's inner grid that holds `CardBody`. The list and the card then take their
   column's width whatever their content.
2. **Long words that really wrap.** `wrap-anywhere` (`overflow-wrap: anywhere`, Tailwind
   4.3.5) in place of `break-words` on the card's title (link and plain), assignee name and
   team name in `CardBody`. Without it, change 1 alone would keep the column's width but
   clip the word at the card's edge.

The column's own `w-72` stays: the width was never the problem. No `overflow: hidden` on the
column, which would hide the overflow rather than fix it and clip focus rings.

Label chips already truncate (`LabelChips`) and are not touched.

## Files

| Path                                     | Change                                                 |
| ---------------------------------------- | ------------------------------------------------------ |
| `src/components/board/board-column.tsx`  | modify: `grid-cols-1` on both card lists               |
| `src/components/board/task-card.tsx`     | modify: `grid-cols-1` on `CARD`; `wrap-anywhere` texts |
| `src/components/backlog/backlog-row.tsx` | modify: `grid-cols-1` on the grids holding `CardBody`  |
| `tests/e2e/board.spec.ts`                | modify: the long-word cases                            |
| `tests/e2e/backlog.spec.ts`              | modify: the backlog row case                           |
| `CHANGELOG.md`                           | modify: the item's line under "Unreleased"             |

## Data model changes

None.

## API contract

None.

## Seams

- **The board page in a real browser (Playwright).** Layout exists only in a browser: jsdom
  computes no widths, so a Vitest test of the classes would only restate the code. The
  e2e tests seed tasks through `/api/v1` and compare bounding boxes. They catch any future
  change that lets content widen a column or a backlog row; they miss widths other than the
  test viewport's, which do not change the mechanism.

## Test plan (written first, in this order)

| #   | Level | Test                                                                                                                                  | Covers criterion |
| --- | ----- | ------------------------------------------------------------------------------------------------------------------------------------- | ---------------- |
| 1   | e2e   | A task titled with one 120-character word in the first column: the column is 288px wide and every card's box lies within the column's | 1                |
| 2   | e2e   | The same card's title element is no wider than the card (`scrollWidth <= clientWidth` on the card)                                    | 2                |
| 3   | e2e   | The second column's left edge is at or after the first column's right edge                                                            | 3                |
| 4   | e2e   | A task assigned to a team with a 100-character one-word name: its card stays within the column                                        | 4                |
| 5   | e2e   | The backlog: the long-word task's row is no wider than the backlog list                                                               | 5                |

Tests 1 to 3 run on the same seeded board. Each is run red on the old code first.

## Risks and open questions

- `overflow-wrap: anywhere` may break a word at any letter, also where `break-word` would
  have moved it to the next line whole. On a 288px card this only shows for words longer
  than the card, which is the case being fixed. Recommendation: accept it.
- Test 4's 100 characters is the longest team name allowed (`accountNameSchema`).

## Deviations

The source changes are exactly those above. The tests differ from the test plan's wording
in five places, none of which changes behaviour, scope or an existing test:

1. **Test 1** compares the column's width with that of an empty column ("Done"), not with
   288px: the app's root font size makes `w-72` 252px at the test viewport, and the point
   is that content does not change the width.
2. **Test 2** checks the title element, not the card: its right edge against the column's,
   and `scrollWidth <= clientWidth` on the title. On the card the check passed on the old
   code (the card grew with its title), so it could not fail.
3. **Test 3** checks that no card of the first column reaches past the second column's
   left edge. As planned, the columns' own edges never overlapped (each is a fixed
   `w-72`), so the planned test passed on the old code; the cards are what covered the
   next column.
4. **Test 4** covers the assignee too, as criterion 4 asks: the task is assigned to the
   signed-in Manager, whose name is one 100-character word, and to a team whose name is
   one 100-character word. Both names must be visible, not spill, and stay in the column.
5. **Test 5** creates its own task in its own project, with a 200-character word (the
   longest title allowed): a 120-character word fits the backlog list at the test
   viewport, so the test passed on the old code. It checks the row against the list and
   the title against the row.

## Implementation record

- **Reproduced first:** tests 1 to 3 and 5 ran red on the old code (commit 028ecc9): the
  first card's right edge at 1054px in a column ending at 497px; the backlog title's right
  edge at 1691px in a row ending at 917px. Test 4's checks, extended after `/code-review`,
  were run alone on the old source files (the three reverted, checks 1 to 3 skipped in a
  scratch copy): the long name's right edge at 1032px in a column ending at 760px.
- **Red:** commit 028ecc9, 2 failing tests (board and backlog).
- **Existing tests changed:** none.
- **Quality gate**, by commit:
  - 26aef19: `check` passed, `test` passed (300 files, 4 173 tests), and `test:e2e` had
    184 passed and 1 failed. The failure was "a second person's open backlog and board
    follow, with no reload", and it was `read ECONNRESET` on a request to the test
    server, not an assertion. That test passed again when run on its own, together with
    the WS-198 tests (5 passed).
  - The final commit: see the pull request.

## Follow-ups

- The column heading (`board-column.tsx`, `h2 ... break-words`) and about ten other
  `break-words` uses (for example `home-dashboard.tsx`) have the same flaw: a long word
  there still widens its box. Read only, not run.
- The backlog's own list (`backlog.tsx`, `ol.grid`) has no `grid-cols-1`; test 5 would
  catch a regression there. Read only.
