# WI-227 — Hide and show board columns

- Status: Proposed
- Work-track: [WT-30](../work-tracks/WT-30-hidden-board-columns.md)
- Depends on: none
- Work-spec: WS-227 (during implementation)

## What to build

Let a person hide columns on one board and show them again whenever needed.

## Acceptance criteria

- [ ] The user's choice is scoped to the person and board and survives reloading. Another person
      and other boards keep their own views.
- [ ] A keyboard-accessible control lists hidden columns and can restore them to their shared
      order. At least one column remains visible.
- [ ] Hiding a column does not change task statuses or the shared configuration.
