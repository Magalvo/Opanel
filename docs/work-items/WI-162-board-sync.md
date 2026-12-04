# WI-162 — The board on its own live-sync module

- Status: Done (with WT-18, approved by the owner on 2026-12-04; done on 2026-12-04)
- Work-track: [WT-18](../work-tracks/WT-18-live-sync.md)
- Depends on: none
- Work-spec: [WS-162](../work-specs/WS-162-board-sync.md)

## What to build

The board's live sync moves out of its hook into a module with no React: it takes
commands, reaches the API through a port of six calls, and publishes snapshots. The hook
becomes its adapter, keeps the stream wiring and the timers, and returns its current
interface, so the board's page does not change. A change made on the task page now goes
through the same path as a live event. Doc 0002 gains the client rules.

## Acceptance criteria

- [x] The board behaves as today for every rule its hook's tests cover: each of the 65
      cases is rewritten at the module's interface under the same name, and the work-spec
      lists where each went.
- [x] The hook holds no live-sync rule and keeps only wiring tests (stream opening and
      fallback, reconnect, a snapshot reaching React); the board's page is unchanged.
- [x] The module's tests drive it through commands and a fake port whose answers they
      release in order, with no timers and no `fetch`.
- [x] A task-page change during a drag or a move waits until it ends.
- [x] A task moved to another column on the task page appears at its place in that column.
- [x] The six untested orderings of WT-18 decision 7 each have a test.
- [x] Doc 0002 has a client rules section, and `GLOSSARY.md` defines **Live sync** and
      **Hold**.
- [x] The board's Playwright tests, the live board's included, pass unchanged.

## Notes

- WT-18 decisions 2–8, 10 and 11 apply.
