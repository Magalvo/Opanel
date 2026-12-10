# WI-200 — A Done column shows its recent tasks

- Status: Done (approved with WS-200 by the owner on 2026-12-09)
- Work-track: none (a small change; WT-03 decision 11 and open risk 5 are the context)
- Depends on: none
- Work-spec: [WS-200](../work-specs/WS-200-board-done-recent.md)

## What to build

The board loads every page of a project's tasks and draws every card (`listAllTasks`,
`src/components/board/api.ts`; WT-03 decision 11). WT-03 named this as an open risk for
large boards, and a project with 800 done tasks now pays it on every board load. After
this item a Done column loads and draws only its most recent tasks (the end of the column,
where finished tasks land), and a "Show earlier tasks" button at its top loads the page
before. The other columns, live sync and drag and drop behave as before, and the list view
still finds every task.

## Acceptance criteria

- [ ] The board loads every task of its columns that are not Done, and the last 50 tasks
      of each Done column, in board order; a Done column with earlier tasks says "50+" and
      shows "Show earlier tasks", which loads the 50 before them above the cards shown.
- [ ] `GET /api/v1/projects/{projectId}/tasks` takes `order=reverse`, which lists the same
      tasks from the end of the board order with its own cursors; a cursor sent with the
      other order is a `400`. Leaving `order` out changes nothing, and the OpenAPI
      document is generated from the schema.
- [ ] A task moved into a Done column, by this board or live, appears in it without hiding
      a task already shown; a change to a Done task that is not shown changes nothing on
      screen; a drag into a Done column lands where it was dropped.
- [ ] WT-03 decision 11 says what the board loads now, before any code.
- [ ] Each criterion is covered by a test written first; the full quality gate passes.

## Notes

- 2026-12-09, owner: a Done column shows its recent tasks with "Show more"; collapsing
  columns is not part of this item.
- This changes WT-03 decision 11 ("the board loads every page"), so the work-spec updates
  the decision where it is recorded before any code (AGENTS.md hard rule 11).
- WS-200 answers the first size (50), "recent" (the end of the column in board order),
  live moves (section 6) and the count ("50+"), and asks the owner about each under "Risks
  and open questions". It adds one optional query parameter to an endpoint, an API
  contract change the owner approves with the work-spec.
