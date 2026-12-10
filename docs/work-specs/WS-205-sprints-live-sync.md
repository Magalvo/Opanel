# WS-205 — The open sprints follow the board's Live sync

- Status: Approved (approved by the owner on 2026-12-10)
- Work-item: WI-205
- Canonical docs: [0002 real-time sync](../canonical/0002-realtime-sync.md) (sections 4 and
  9), [WT-18](../work-tracks/WT-18-live-sync.md) (decisions 5 and 9, out of scope)

## Approach

WT-18 put the board's and the backlog's Live sync in one core with no React
(`src/components/live-sync/live-sync.ts`) and left out "the sprints' live updates, which
the board's page holds itself". Those live in `src/components/sprints/use-open-sprints.ts`
(315 lines, WS-148), which repeats what the core already does: its own `FALLBACK_MS`, its
own `useProjectEventListener`, its own hold and its own merge by version and by a clock of
the page's own changes. So `board.tsx` and `sprint-backlog.tsx` each hold two systems in a
drag (`holdBoard(on); holdSprints(on)`, and a cleanup that ends the second), and a change
of the active sprint reaches the view by `onActiveChanged: () => void reload()`.

Decided with the owner on 2026-12-10:

1. **Scope.** The open sprints shown on the board and the backlog join each view's Live
   sync. The task page stays out: it follows one task, already uses `isNewer`, and its
   changes already reach the views by `taskChanged`. The project settings' sprint list and
   the completed sprints are not live views and are not touched.
2. **Shape.** The sprints become a part of the board's and the backlog's view: in their
   snapshot and their port. A view has one stream listener, one first-load trigger and one
   hold, and a read that finds another active sprint, or none, loads the view again inside
   the module. `onActiveChanged` goes. The core gains one general capability, a **part**:
   a piece of the view's snapshot read on its own, at the view's open, fallback and
   reconnect, at once on the events it names, and at most once a second on the events it
   names as frequent; held with the view's hold; one read at a time. The open sprints are
   the first part. The part is read on its own rather than inside the view's load, so a
   failed sprint read does not turn the board into an error (WS-148 section 5).
3. **Behaviour unchanged.** Every rule of WS-148 stays, including its deviations 2 to 5:
   `column.changed` asks for a read; a `put` at the version held changes nothing; a `put`
   of a sprint not held asks for one read; turning sprints on or off is as opening the
   page. Nothing changes on the server, the API or the events.
4. **Tests at the module.** The rules are tested at the view modules' commands with their
   fake ports, with no React, as WS-163 does. Each test of `use-open-sprints.test.tsx` gets
   a counterpart there before the hook is deleted (the table below), so none is lost.
5. **A small change:** this work-item and work-spec, approved by the owner.
6. **Glossary:** **Live sync** includes the sprints shown on the board and the backlog;
   **Hold** is unchanged.

The interface, roughly: the board's and the backlog's snapshot gain `sprints: { phase,
items, stale }` (`phase` is `"loading" | "error" | "ready"`), and their sync gains
`sprints: { put, remove, reload, setEnabled }`; `useBoard` and `useBacklog` return
`sprints` with `active` and `planned` derived as today (`sections.ts`), so the pages read
the same fields as now. Whether `setEnabled` merges with the board's `setSprints` is
settled test-first.

## Files

| Path                                                                                                | Change                                                                    |
| --------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------- |
| `src/components/live-sync/live-sync.ts`                                                             | modify (the part: reads, limit, hold, triggers)                           |
| `src/components/live-sync/open-sprints.ts`                                                          | create (the open sprints' part: merge by version and by the page's clock) |
| `src/components/live-sync/open-sprints.test.ts`                                                     | create (the rules of WS-148 at the part, through the board's module)      |
| `src/components/live-sync/fake-port.ts`, `board/fake-board-port.ts`, `backlog/fake-backlog-port.ts` | modify (an `openSprints` read the test controls)                          |
| `src/components/live-sync/use-live-sync.ts`                                                         | modify (no second listener or timer; nothing for the sprints)             |
| `src/components/board/board-sync.ts`, `board/api.ts`, `board/use-board.ts`                          | modify (the part in the view, its port, the hook's return)                |
| `src/components/backlog/backlog-sync.ts`, `backlog/api.ts`, `backlog/use-backlog.ts`                | modify (likewise)                                                         |
| `src/components/board/board.tsx`, `backlog/backlog.tsx`, `sprints/sprint-backlog.tsx`               | modify (drop `useOpenSprints`, the second hold and `onActiveChanged`)     |
| `src/components/sprints/use-open-sprints.ts`, `use-open-sprints.test.tsx`                           | delete                                                                    |
| `src/components/board/board-sync.test.ts`, `backlog/backlog-sync.test.ts`                           | modify (a few cases: one hold, the active sprint reloads the view)        |
| `docs/canonical/0002-realtime-sync.md`                                                              | modify (section 9 names the sprints as a part of the view)                |
| `GLOSSARY.md`                                                                                       | modify (**Live sync**)                                                    |
| `CHANGELOG.md`                                                                                      | modify (one line under Unreleased)                                        |

## Data model changes

None.

## API contract

None. The sprints are read with the same `listOpenSprints` call (`sprints/api.ts`).

## Seams

- **The board's and the backlog's Live sync modules** (`createBoardSync`,
  `createBacklogSync`), driven by their commands (`opened`, `fallback`, `reconnected`,
  `event`, `hold`, `sprints.put`, ...) with their fake ports and fake timers. They catch
  every rule of WS-148 and the one-hold rule. They miss whether the pages wire them.
- **The pages' existing tests** (`board.test.tsx`, `backlog.test.tsx`,
  `sprint-backlog.test.tsx`, `sprint-board.test.tsx`), rendered with the fake stream. They
  stay as they are, and catch a page that no longer shows the active sprint, the stale
  notice or the error, or no longer reloads after a start. They change only where they
  call `useOpenSprints` directly.
- **The e2e live-board specs.** Unchanged; they catch the whole path in a browser.

## Test plan (written first, in this order)

The counterparts of `use-open-sprints.test.tsx`, each at `open-sprints.test.ts` through the
board's module unless it says the backlog's:

| #   | Level | Test                                                                                                                                                                                                                                                                                                                  | Covers criterion |
| --- | ----- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------- |
| 1   | unit  | The first read: waits for `opened`; is made after `fallback`, once; a change between the fallback read and the first open is shown; reads at every reconnect                                                                                                                                                          | 1                |
| 2   | unit  | What asks for a read: `column.changed` (deviation 2); nothing without an event; `sprint.changed` at once, even within a second; a minute of moves with slow reads, at most one a second, each answer shown; sprints off, never                                                                                        | 3                |
| 3   | unit  | Turned on and off: drops everything when off and reads as the first time when on; drops what a drag held and reports nothing; on without the stream waits for the fallback; detached, asks nothing more                                                                                                               | 5                |
| 4   | unit  | One read at a time: one more for the reasons during one; a task event during a read, a second after it began; at the same version, the progress of the read asked last                                                                                                                                                | 3                |
| 5   | unit  | The page's own changes: `put` and `remove` during a read; a new sprint's `put` stays until the next read decides; an older version replaces nothing, by `put` or by a read; `put` at the version held changes nothing; `put` of a sprint not held asks for one read; a deleted or completed sprint does not come back | 3                |
| 6   | unit  | The active sprint: another, or none, loads the view once per change, with no page callback (board and backlog)                                                                                                                                                                                                        | 4                |
| 7   | unit  | A failed read: the first is the error until one succeeds; a later one keeps the sprints and marks them stale until one succeeds                                                                                                                                                                                       | 3                |
| 8   | unit  | During a drag (one `hold`): what was read applies at its end, and only then does a change of the active sprint load the view; a failure shows only at its end, over the answer before it; a move being saved holds them too                                                                                           | 2, 4             |
| 9   | unit  | One stream listener and one first-load timer: the view's sprints and tasks are read from the same `opened`, `fallback` and `reconnected` (board and backlog)                                                                                                                                                          | 1                |
| 10  | unit  | Page tests stay green; the ones that used `useOpenSprints` call the view's `sprints` instead                                                                                                                                                                                                                          | 2, 4             |
| 11  | gate  | `pnpm check`, `pnpm test`, `pnpm test:e2e`                                                                                                                                                                                                                                                                            | 7                |

Rows 1 to 5, 7 and 8 together are the counterparts of every test in
`use-open-sprints.test.tsx` (criterion 6); the implementation record lists them by name.

## Risks and open questions

- **A move being saved now holds the sprints too.** Today only a drag holds them. The
  core's hold covers both, so after this item an answer that lands while a move is saved
  waits for its end. This is the same rule the tasks already follow and is meant; a test
  (row 8) covers it.
- **The core grows.** The part adds to a 594-line file. If it reads better as its own
  file under `live-sync/` with the core calling it, that is a refactor inside the item.
- **Timing in the e2e live-board specs.** One of them missed once under load in WI-204's
  local run and passed 3/3 alone. A failure here is checked against that before it is
  blamed on this change.

## Deviations

## Implementation record

## Follow-ups
