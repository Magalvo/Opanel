# WT-30 — Personal board column visibility

- Status: Done (2026-12-12, WI-227; approved by the owner on 2026-12-12)
- Priority: Medium (7 of 9)
- Canonical docs: [0002](../canonical/0002-realtime-sync.md), [0003](../canonical/0003-task-management.md), [0004](../canonical/0004-api-conventions.md)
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

Agreed with the owner on 2026-12-12, before approval:

1. **Stored on the server.** A new table holds one row per person, board and hidden column,
   added by a Drizzle migration. The choice follows the person to any browser, as the interface
   language does; `localStorage` was rejected because it is per browser, not per person.
2. **One endpoint under `/api/v1`.** A person reads and replaces their own hidden columns for
   one project's board (under `/api/v1/projects/{projectId}/`, path fixed in WS-227), with a
   Zod schema and the generated OpenAPI. Only a person who can already see that board may call
   it; any other person gets the board's usual answer for a project they cannot see.
3. **Humans only.** An agent gets `403`: it has no board view, so nothing to hide.
4. **Audited.** Each change records the acting account in the audit log, as a change of
   interface language does (`account.interface_language_changed`).
5. **Rules.** At least one column stays visible: the server refuses a change that hides every
   column, and the interface disables the last "hide". A new column appears visible. Deleting a
   column deletes the preferences that name it. Shown columns return in shared board order.
6. **No live sync of the preference.** Nobody else receives an event; another open tab of the
   same person shows the change after a reload. The shared board structure, ticket statuses,
   other people's view and other surfaces stay as they are.

## Testing decisions

- Exercise the Board through the existing browser journey with two people. Verify persistence
  after reload, restoration order, the last visible column and a keyboard-accessible control at
  narrow width.
- Test the endpoint at the API seam against a real PostgreSQL: per-person and per-board scope,
  the refusal to hide every column, `403` for an agent, the audit row, and a deleted column.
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

- [x] A person can hide and restore columns independently across boards and other people see the
      same shared board as before. (WI-227, PR #279: its acceptance criteria, the two-person
      journey in `tests/e2e/hidden-columns.spec.ts` and the API tests in
      `src/app/api/v1/projects/[projectId]/hidden-columns/route.integration.test.ts`.)

## Exit decision

The owner accepted on 2026-12-12 that a Viewer, who can see the board, may hide columns for
themselves: the personal `PUT` is the one named exception in
`src/app/api/v1/viewer-writes.integration.test.ts` (WS-227 "Deviations").
