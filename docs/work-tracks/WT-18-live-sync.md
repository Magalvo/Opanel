# WT-18 — Live sync in one module, the board first

- Status: Done (2026-12-04, WI-162 and WI-163; approved by the owner on 2026-12-04)
- Canonical docs: [0002 real-time sync](../canonical/0002-realtime-sync.md), [0003 task
  management](../canonical/0003-task-management.md)

## Goal

The rules of **live sync** for an open board, and then the backlog, live in one module
with no React in it, tested directly and exactly, and both views follow the same rules,
including the **hold**.

## Problem

The board's live sync is a React hook of 634 lines whose rules live in 12 refs and 5
pieces of state: events held during a drag or a move, a forced reload past 200 held
events, one load at a time with only the newest applied, one read per column and per task,
column reads that a later change overtook (WS-123), and the version rule. Its pure helpers
are tested, but the rules that call them can only be reached through the hook, a fake
`fetch`, a fake event stream and a loop of real timeouts. The tests (65 cases in 1,165
lines) are hard to write and some orderings are not tested at all.

Two flaws follow:

- A change made on the task page reaches the board without the hold or the column read:
  during a drag it changes the board under the person's hand, and a task moved to another
  column lands at the end of that column instead of its place.
- The backlog's hook (592 lines) copies about a dozen pieces of the board's but not its
  protection against overtaken reads, and it applies a task it read even during a hold.

## Solution

One live-sync module per view, the board's first, with no React: it takes commands (stream
opened, reconnected, an event, a drop, a hold, a task added, a task-page change) and
publishes snapshots. The hook becomes a thin adapter and the board's page does not change.
The backlog then moves onto a core shared with the board, and gains the board's
protections.

## User stories

1. As a Member, I want the board to look and behave as today, so that this change is
   invisible to me.
2. As a Member dragging a card, I want changes made on the task page to wait until I drop
   it, as other people's changes already do, so that the board does not shift under my
   hand.
3. As a Member who moves a task to another column on the task page, I want the card to
   appear at its real place in that column, so that the board shows the true order.
4. As a Member on the backlog, I want a change that arrives while I drag a row to wait, as
   it does on the board, so that the backlog does not shift under my hand.
5. As a Member on the backlog, I want a slow read that a later change overtook never to
   replace the newer state, so that the backlog never goes back in time.
6. As a contributor, I want to test a live-sync rule by sending commands and releasing
   answers in an exact order, so that ordering tests are exact and never depend on timing.
7. As a contributor, I want every live-sync rule stated once in doc 0002, so that I can
   check the module against it.
8. As a contributor, I want the board and the backlog to share one implementation of the
   hold, the queue and the loads, so that a fix to one is a fix to both.
9. As a contributor, I want the orderings that are untested today covered, so that a
   regression there fails a test.

## Implementation decisions

Settled with the owner on 2026-12-04 (`/improve-codebase-architecture`, candidate 5).

1. **Board first, backlog later.** The first item moves the board alone. The backlog moves
   in the second item, which changes its behaviour (decision 9).
2. **A module with no React, behind a store.** The board's live-sync module owns the
   board's state and its rules. It takes commands and publishes snapshots of what the page
   shows today (the phase, whether a reload runs, the columns, the board, whether a move
   is being saved). The hook subscribes with React's external-store support and returns
   its current interface unchanged; the board's page does not change.
3. **An API port.** The module reaches the API through a port of six calls: the columns,
   every task of the board, one column's tasks, one task, the labels, and a move. The
   production adapter is built on the contract client (WT-17). Tests use an in-memory fake
   whose answers they release one by one. Stream events are commands, not a second port.
   WT-17's "fake `fetch` only" applies to clients, not to this module.
4. **No clock in the module.** The hook keeps the timers (start loading at once when the
   stream opens, or after the 3 s fallback) and sends plain commands for them.
5. **One path for task-page changes.** A change made on the task page goes through the
   same path as a live event: held during a drag or a move, checked against the version
   rule, and placed by reading its column when it moved. This changes behaviour (user
   stories 2 and 3).
6. **Tests move one for one.** Each of the 65 policy cases of the hook's tests is
   rewritten at the module's interface under the same name; the hook's tests keep only the
   wiring: the stream opening and the fallback, a reconnect, and a snapshot reaching
   React. The work-spec lists every moved test and where it went (owner approval under
   hard rule 3).
7. **Untested orderings get tests.** A progress read returning during a hold; a column
   read failing during the flush; a failure placing a task after a successful move; a
   queued `column.changed` forcing a reload; the module disposed during a load; a task
   read returning during a hold and needing another. A test that shows a bug comes back to
   the owner as a deviation.
8. **No shared core yet.** The first item builds a module for the board only, with no seam
   for the backlog: one user makes a seam hypothetical.
9. **The backlog on a shared core.** The second item takes out of the board's module the
   core both views need (the hold, the queue and its overflow, one load at a time with
   only the newest applied, one read per task, the version rule) and moves the backlog
   onto it. The backlog keeps its own placement of rows, the board its column reads. The
   backlog gains the hold check on its task reads and protection against overtaken reads.
10. **Doc 0002 states the rules.** The first item adds a "client rules" section to doc
    0002: the hold, the 200-event overflow, one load at a time, task-page changes on the
    same path. The second item says the backlog follows them.
11. **Glossary.** **Live sync** and **Hold** are added to `GLOSSARY.md`.

No schema change, no API change, no new dependency.

## Testing decisions

A good test sends the module commands, releases the fake port's answers in a chosen order,
and checks the snapshots it published, never its private state.

- **The live-sync module, at its commands and its API port.** Catches every rule and
  ordering exactly, with no timers. Misses whether the hook wires the stream and timers to
  it, and whether the API agrees.
- **The hook, at `renderHook` with the fake event stream and fake `fetch`.** Kept to the
  wiring: the stream opening, the fallback, a reconnect, a snapshot reaching React.
- **End to end.** The board's and backlog's Playwright tests, including the live board's,
  unchanged.

Prior art: the pure helpers' tests beside the board; the deferred answers of the hook's
tests (`deferNext`), which the fake port makes the norm.

## In scope

- The board's live-sync module, its API port and adapter, and the hook as its adapter.
- Task-page changes on the same path as events.
- The shared core and the backlog moved onto it.
- Doc 0002's client rules and the two glossary terms.

## Out of scope

- Any change to the event stream, the server or the API.
- The sprints' live updates, which the board's page holds itself.
- The board's own cursor loop beside the every-page helper (a WI-161 follow-up).

## Work-items

Split by `/to-tickets`. Statuses live in each work-item's own `Status:` line, not here.

| Item   | Title                                    | Depends on |
| ------ | ---------------------------------------- | ---------- |
| WI-162 | The board on its own live-sync module    | none       |
| WI-163 | The backlog on the shared live-sync core | WI-162     |

## Exit criteria

- The board's and the backlog's hooks hold no live-sync rule: each forwards commands and
  timers and subscribes to snapshots.
- Every rule of doc 0002's client rules section is covered by a test at the module's
  interface.
- The full quality gate passes, with the board's and backlog's Playwright tests unchanged.
