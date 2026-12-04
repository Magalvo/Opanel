# WI-163 — The backlog on the shared live-sync core

- Status: Approved (with WT-18, approved by the owner on 2026-12-04)
- Work-track: [WT-18](../work-tracks/WT-18-live-sync.md)
- Depends on: WI-162
- Work-spec: WS-163 (once written)

## What to build

The core both views need (the hold, the queue and its overflow, one load at a time with
only the newest applied, one read per task, the version rule) is taken out of the board's
live-sync module, and the backlog moves onto it with its own placement of rows. Its hook
becomes an adapter like the board's. The backlog gains what the board already has: a task
read that returns during a hold waits, and a read that a later change overtook is redone
rather than applied.

## Acceptance criteria

- [ ] The backlog's hook holds no live-sync rule; the copies of the board's pieces in it
      are gone.
- [ ] The board's module tests pass unchanged on the shared core.
- [ ] A task read returning during a hold on the backlog waits until it ends.
- [ ] A backlog read that a later change overtook is redone, never applied.
- [ ] A task-page change reaches the backlog through the same path as a live event.
- [ ] The backlog's existing hook tests are rewritten at the module's interface, and the
      work-spec lists where each went.
- [ ] Doc 0002's client rules say the backlog follows them.
- [ ] The backlog's Playwright tests pass unchanged.

## Notes

- WT-18 decisions 3, 4, 6, 9 and 10 apply.
