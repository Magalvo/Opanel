# WT-30 — Personal board column visibility

- Status: Proposed
- Priority: Medium (7 of 9)
- Canonical docs: [0002](../canonical/0002-realtime-sync.md), [0003](../canonical/0003-task-management.md)
- Product decisions: [PR #243](https://github.com/Magalvo/Symdeck/pull/243), decisions 5 and 24 in the [index](../README.md#follow-ups)

## Goal

A person can hide columns on a board and show them again without changing the shared board or
other people's view.

## Problem

A wide board can make it harder for someone to focus on their work. Everyone currently sees the
shared column set whether or not each column is useful to them.

## Solution

Save a person's choice for each board and provide a control that is always available to find and
show hidden columns.

## User stories

1. As a Member, I want to hide a column for myself, so that I can focus on the columns I need.
2. As a Member, I want hidden columns to remain easy to find, so that I can show one again in
   its shared position.
3. As a colleague, I want someone else's visibility choice to leave my board and task statuses
   intact, so that shared work stays consistent.

## Implementation decisions

- Store visibility per person and board. Keep at least one visible column and restore shown
  columns in shared board order.
- Use a personal display preference. Keep the shared board structure, ticket statuses, other
  people's view and other surfaces intact.

## Testing decisions

- Exercise the Board through the existing browser journey with two people. Verify persistence
  after reload, restoration order, the last visible column and a keyboard-accessible control at
  narrow width.
- Reuse the existing Board tests for shared ordering and Live sync so personal filtering cannot
  change shared state.

## In scope

- Hiding and showing columns as a personal preference on a board.

## Out of scope

- Deleting, archiving or reordering shared columns, changing task statuses, or changing the
  existing horizontal scrolling behavior.

## Work-items

| Item                                                 | Title                       | Depends on |
| ---------------------------------------------------- | --------------------------- | ---------- |
| [WI-227](../work-items/WI-227-hide-board-columns.md) | Hide and show board columns | None       |

## Exit criteria

- [ ] A person can hide and restore columns independently across boards and other people see the
      same shared board as before.
