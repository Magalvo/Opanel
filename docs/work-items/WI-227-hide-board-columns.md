# WI-227 — Hide and show board columns

- Status: Done (with WT-30, approved by the owner on 2026-12-12; done on 2026-12-12)
- Work-track: [WT-30](../work-tracks/WT-30-hidden-board-columns.md)
- Depends on: none
- Work-spec: [WS-227](../work-specs/WS-227-hide-board-columns.md)

## What to build

Let a person hide columns on one board and show them again whenever needed.

## Acceptance criteria

- [x] The user's choice is scoped to the person and board and survives reloading. Another person
      and other boards keep their own views.
- [x] A keyboard-accessible control lists hidden columns and can restore them to their shared
      order. At least one column remains visible.
- [x] Hiding a column does not change task statuses or the shared configuration.
- [x] The choice is kept on the server and served by one `/api/v1` endpoint that only a person
      who can see the board may use; an agent gets `403`. Each change is in the audit log
      (WT-30 decisions 1 to 4).
- [x] The server refuses a change that hides every column, a new column appears visible, and
      deleting a column deletes the preferences that name it (WT-30 decision 5).
