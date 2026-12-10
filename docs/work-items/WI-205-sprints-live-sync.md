# WI-205 — The open sprints follow the board's Live sync

- Status: Approved (with WS-205, approved by the owner on 2026-12-10)
- Work-track: none (a small change after WT-18, which left the sprints out of scope)
- Depends on: none
- Work-spec: [WS-205](../work-specs/WS-205-sprints-live-sync.md)

## What to build

The board and the backlog follow their tasks through one Live sync module (WT-18), but the
open sprints shown on them are followed by a hook of their own (`useOpenSprints`), with its
own stream listener, its own first-load timer, its own hold and its own version merge, so
a drag has to hold both and a change of the active sprint reaches the view by a callback.
After this item, the open sprints are part of each view's Live sync: one stream listener,
one first-load trigger and one hold per view, and the view reloads itself when the active
sprint changes. What a person sees does not change.

## Acceptance criteria

- [ ] On the board and the backlog of a project with sprints, the open sprints are read at
      the triggers of the view's own first load (the stream opening, or the fallback time
      without it) and at every reconnect, with no timer or stream listener of their own.
- [ ] A drag, or a move being saved, holds what is read of the sprints through the view's
      one hold; the pages no longer hold the sprints themselves.
- [ ] The rules of WS-148 still hold: a read at once on `sprint.changed`; at most one a
      second after task and column events; one read at a time, and one more when a reason
      arrived during it; a sprint this page created, changed or deleted is not undone by a
      read asked before; an older version replaces nothing; a failed first read is the
      error, and a failed later one keeps the sprints and marks them as possibly old.
- [ ] When a read finds another active sprint, or none, the view loads itself again, with
      no callback from the page.
- [ ] Turning sprints on or off while the page is open behaves as opening it, and drops
      what a drag was holding.
- [ ] `use-open-sprints.ts` and its test are removed; each of its tests has a counterpart
      at the Live sync module's seam, listed in WS-205.
- [ ] The quality gate passes.

## Notes

- Source: the architecture review of 2026-12-10, candidate 1, narrowed on `main` to what
  WT-18 left out ("The sprints' live updates, which the board's page holds itself").
  Symdeck task SYMDK-210.
- The task page stays out: it follows one task, already shares the version rule
  (`isNewer`), and its changes already reach the views through `taskChanged`.
