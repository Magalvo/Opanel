# WI-200 — A Done column shows its recent tasks

- Status: Draft
- Work-track: none (a small change; WT-03 decision 11 and open risk 5 are the context)
- Depends on: none
- Work-spec: [WS-200](../work-specs/WS-200-board-done-recent.md)

## What to build

The board loads every page of a project's tasks and draws every card (`listAllTasks`,
`src/components/board/api.ts`; WT-03 decision 11). WT-03 named this as an open risk for
large boards, and a project with 800 done tasks now pays it on every board load. After
this item a Done column loads and draws only its most recent tasks, and a "Show more" at
its foot loads the next page. The other columns, live sync and drag and drop behave as
before, and the list view still finds every task.

## Acceptance criteria

- [ ] To be written with the work-spec.

## Notes

- 2026-12-09, owner: a Done column shows its recent tasks with "Show more"; collapsing
  columns is not part of this item.
- This changes WT-03 decision 11 ("the board loads every page"), so the work-spec updates
  the decision where it is recorded before any code (AGENTS.md hard rule 11).
- Open for the work-spec: how many tasks a Done column shows first; whether "recent"
  means board order or the time a task reached Done (the second may need a new sort on
  `GET /api/v1/projects/{id}/tasks`, an API contract change); what a live move into or out
  of Done does to a column that is not fully loaded; and the column's count.
