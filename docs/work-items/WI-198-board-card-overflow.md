# WI-198 — Board cards stay inside their column

- Status: Done (approved with WS-198 by the owner on 2026-12-09; done on 2026-12-09)
- Work-track: none (a small change)
- Depends on: none
- Work-spec: [WS-198](../work-specs/WS-198-board-card-overflow.md)

## What to build

On the live install (2026-12-09), every card of the board's "Feito" column (820 tasks) was
wider than the column and covered the next column, "Cancelado", and its "Add task" button.
One long unbroken word in any task's title (a path, a URL, `Name_With_Underscores`) is
enough to widen a whole column. After this item, a card is never wider than its column, and
a long word wraps inside the card, on the board and in the backlog.

## Acceptance criteria

- [x] On the board, a column holding a task whose title is one 120-character word keeps its
      width, and none of its cards is wider than the column.
- [x] That title wraps inside its card: the card's text does not spill past its edge.
- [x] The columns do not overlap: each column starts after the one before it ends.
- [x] A long assignee or team name wraps the same way.
- [x] In the backlog, the same task's row is no wider than the backlog list.

## Notes
