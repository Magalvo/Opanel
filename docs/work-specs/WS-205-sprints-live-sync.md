# WS-205 — The open sprints follow the board's Live sync

- Status: Done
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

1. **Turned on after a fallback load, the sprints are read at once.** The hook started its
   own 3 s timer when sprints were turned on without the stream; the module has no timer of
   its own (decision 2), so it reads at once when the view has had its first trigger (an
   open, a fallback or a reconnect), and waits for that trigger otherwise. Only a page
   whose stream never opened sees a difference, and the board loads itself at once on the
   same change. Test: "turned on after the view's fallback load, reads at once".
2. **(Withdrawn after review.)** A first version kept a drag in progress holding the
   sprints read after turning them on or off. As the hook did, the part now drops its share
   of the hold with the rest: it is held from a drag's or a move's start (the core's
   `supersede`) until no hold is on, unless turned on or off meanwhile, and the next drag
   or move holds it again. Tests: "drops everything when off, and reads as the first time
   when on" (turned on again during the drag) and "after turning on, the next drag or move
   holds them again". No behaviour change is left here.
3. **The part has its own file and one more command.** The read machinery is
   `src/components/live-sync/part.ts`, which the core creates and drives (the refactor the
   risks foresaw); the commands are `{ put, remove, reload, refresh, setEnabled }`:
   `refresh` stays because the sprint backlog asks for one read when tasks name sprints it
   does not know (WS-148 section 4).
4. **`setEnabled` merges with the board's `setSprints`** (settled test-first): on the
   board it also sets whether Done columns load whole, and once the board's first load has
   started it loads the board again, which `board.tsx` did in an effect of its own; before
   that, the first load follows the change (doc 0002 rule 1). The backlog does not load on
   that change, as before.
5. **The pages' "a list that goes away during a drag never ends it" cleanup now ends the
   one hold** instead of the sprints' only, and the core ignores the end of a drag once
   detached, so an unmount asks nothing more.
6. **The one-hold and active-sprint cases for the board and the backlog** are in
   `open-sprints.test.ts` (rows 6, 8 and 9, each run on both views where the plan says
   so), not added to `board-sync.test.ts` and `backlog-sync.test.ts`; `board-sync.test.ts`
   changed only where it called `setSprints` and where its call list now includes the
   sprints' read.
7. **Files the table named that did not change.** The sprints' read went into the views'
   shared `live-sync/api.ts` (`livePort().openSprints`), not `board/api.ts` and
   `backlog/api.ts`; the fakes gained `openSprints` in `board/fake-board-port.ts` and
   `backlog/fake-backlog-port.ts`, so `live-sync/fake-port.ts` is unchanged;
   `use-live-sync.ts` already had one listener and one timer, so it is unchanged too.

### Review (`/code-review` against `main`)

- Standards: no hard violation. Answered judgement calls:
  - The `createOpenSprints` block and the hooks' `setEnabled` effect and `shownSprints`
    memo repeat across the board and the backlog (Duplicated Code). They are kept: each is
    a few lines of wiring to the view's own state type, and a shared helper would need the
    core's generic state to name `sprints`.
  - The board's `sprints = { on }` flag beside the part's own `enabled` predates this item
    (WS-200), with a different meaning: whether Done columns load whole.
  - `part.ts` as a general part with one implementer: decision 2 asks for it by name.
  - `put` asks the running read to be followed by another even when it then changes
    nothing: as the hook did (`overtake` before its guards), kept unchanged (decision 3).
- Spec: deviation 2 withdrawn (above); deviation 4's wording fixed; deviation 7 added. The
  cleanups ending the one hold (deviation 5) are kept: a drag whose cards go away cannot
  end otherwise, and before this item it left the view's events held.
- Open for the owner: deviation 1, in the pull request's Merge Danger.

## Implementation record

- `live-sync/part.ts` (new): a part's reads: first trigger, one read at a time with one
  more for reasons during it, the one-second limit, answers and failures held until no
  hold is on, turned on and off, nothing more once detached.
- `live-sync/open-sprints.ts` (new): the sprints' part: merge by version and by the page's
  clock, `put` and `remove`, the error and stale states, the view loaded when the active
  sprint changes; `shownSprints` derives `active` and `planned` for the pages.
- `live-sync/live-sync.ts`: `createLiveSync` takes a `part`, feeds it the same `opened`,
  `fallback`, `reconnected` and events, releases it at the end of a drag and of a move,
  and exposes `started` to the views. `use-live-sync.ts` is unchanged: one listener and
  one fallback timer already serve both.
- `board-sync.ts`, `backlog-sync.ts`, their ports (`livePort` adds `openSprints`), fakes and
  hooks: `sprints` in the snapshot and the sync; `useBoard` and `useBacklog` take
  `sprints` and return the shown sprints.
- `board.tsx`, `backlog.tsx`, `sprint-backlog.tsx`: `useOpenSprints`, the second hold and
  `onActiveChanged` are gone. `use-open-sprints.ts` and its test are deleted.
- Doc 0002 section 9 gains rule 10; `CHANGELOG.md` one line.

Counterparts of `use-open-sprints.test.tsx` (old → new, in `open-sprints.test.ts`):

| Old test                                                                       | New test                                                                                                                |
| ------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------- |
| waits for the stream to open                                                   | waits for the view's opened                                                                                             |
| is made after the fallback time without it, once                               | is made at the view's fallback, once                                                                                    |
| shows a change made between the fallback read and the first open               | shows a change made between the fallback read and the first open, and loads the view                                    |
| reads again at every later open                                                | reads again at every reconnect                                                                                          |
| reads after %s (task events)                                                   | reads after %s                                                                                                          |
| reads after column.changed (deviation 2)                                       | reads after column.changed, at most once a second (deviation 2)                                                         |
| does not read after %s                                                         | does not read after %s                                                                                                  |
| reads at most twice for 200 events at once                                     | reads at most twice for 200 events at once, the sprint's own %s them                                                    |
| makes no read without an event                                                 | makes no read without an event                                                                                          |
| reads at once on sprint.changed, also within a second                          | reads at once on sprint.changed, also within a second of another read                                                   |
| under a minute of steady moves and slow reads                                  | under a minute of steady moves and slow reads, reads at most once a second and shows each answer                        |
| with sprints off, never reads                                                  | with sprints off, never reads                                                                                           |
| drops everything when off, and reads as the first time when on                 | drops everything when off, and reads as the first time when on                                                          |
| drops what a drag was holding, and reports nothing for it                      | drops what a drag was holding, and reports nothing for it                                                               |
| reports nothing for a list that ends its drag as it goes away with the sprints | drops what a drag was holding, and reports nothing for it (the module has no list; the end of the drag is the same)     |
| turned on without the stream, waits for the fallback time                      | turned on before the view's first load, waits for its fallback; turned on after the view's fallback load, reads at once |
| asks nothing more once unmounted                                               | asks nothing more once detached                                                                                         |
| makes one more read for the reasons that arrive during one                     | makes one more read for the reasons that arrive during one                                                              |
| makes one more for a task event during a read, a second after it began         | makes one more for a task event during a read, a second after it began                                                  |
| at the same version shows the progress of the read asked last                  | at the same version shows the progress of the read asked last                                                           |
| put during a read / put of a new sprint during a read / remove during a read   | the same three names                                                                                                    |
| an older version replaces nothing, by put / by a read                          | the same two names                                                                                                      |
| put at the version already held changes nothing (deviation 3)                  | the same name                                                                                                           |
| put of a sprint not held asks for one read (deviation 4) / held asks for none  | the same two names                                                                                                      |
| a deleted sprint does not come back / a completed sprint leaves at once        | the same two names                                                                                                      |
| calls onActiveChanged once per change of the active sprint                     | on the board, another active sprint, or none, loads it once per change; on the backlog, likewise                        |
| is the error when it is the first, until one succeeds                          | the same name                                                                                                           |
| keeps the sprints and is reported when it is a later one                       | keeps the sprints and marks them stale when it is a later one, until one succeeds                                       |
| applies what was read at its end, and only then reports a change               | applies what was read at the drag's end, and only then loads the view                                                   |
| reports a failure only at its end, over the answer read before it              | shows a failure only at the drag's end, over the answer read before it                                                  |

New: "holds them while a move is saved, too", "loads the board again when turned on or off
once it has loaded, not before", the one-trigger test for both views, and "the board's
hold is the sprints' hold".

## Follow-ups

- `src/server/services/bug-reports.integration.test.ts` › "reads the reports behind a task
  newest first, each as sent" failed once in the full `pnpm test` while another Vitest run
  overlapped it, and passed 3/3 alone: two reports created in the same millisecond may
  tie on the newest-first order. Not touched by this item; worth a look at its order's tie
  break.

Gate record (2026-12-10, this machine): `pnpm check` passed; `pnpm test` 4346/4346 passed;
`pnpm test:e2e` 182 passed and 8 failed in one full run under load (30 s timeouts, among
them avatars, bug detail and links specs this item does not touch); the six spec files
holding all eight then passed 57/57 with two workers.
