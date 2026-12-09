# WS-198 — Board cards stay inside their column

- Status: Approved (approved by the owner on 2026-12-09, with WI-198 and the risk as
  recommended: `wrap-anywhere` is accepted)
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

## Implementation record

## Follow-ups
