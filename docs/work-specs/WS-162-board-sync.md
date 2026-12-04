# WS-162 — The board on its own live-sync module

- Status: Done (approved within WT-18; done on 2026-12-04)
- Work-item: [WI-162](../work-items/WI-162-board-sync.md)
- Canonical docs: [0002 real-time sync](../canonical/0002-realtime-sync.md) sections 4 and
  9 (new)

## Approach

WT-18 decisions 2 to 8, 10 and 11 apply as written. This spec settles what the track
leaves to this item.

**The module.** `src/components/board/board-sync.ts` exports `createBoardSync({ port,
announce, onArchived })`, which returns a `BoardSync`: a store with `getSnapshot()` and
`subscribe(listener)` for React's `useSyncExternalStore`, and these commands:

| Command               | Sent by the hook when                               | Does                                                    |
| --------------------- | --------------------------------------------------- | ------------------------------------------------------- |
| `opened()`            | the stream opens (after its 0 ms timer)             | reloads the board                                       |
| `fallback()`          | the 3 s fallback timer fires                        | reloads the board, unless a load has already started    |
| `reconnected()`       | the stream reconnects                               | reloads the board                                       |
| `event(event)`        | a project event arrives                             | applies it, or holds it                                 |
| `hold(on)`            | a drag starts or ends                               | as the hook's `hold` today                              |
| `drop(id, col, i)`    | the page drops a card                               | as the hook's `drop` today                              |
| `added(task)`         | the page created a task                             | as the hook's `added` today (not held, as today)        |
| `taskChanged(task)`   | the task page announces a change                    | the event path: held, version rule, placed (below)      |
| `taskDeleted(id)`     | the task page announces a delete                    | the event path: held, then removed                      |
| `reload()`            | the page's "Try again"                              | as the hook's `reload` today                            |
| `setPage(page)`       | `announce` or `onArchived` change                   | the handlers a failed move calls                        |
| `attach()`/`detach()` | the hook mounts and unmounts (twice in strict mode) | detached, an answer that lands changes and asks nothing |

The snapshot is `{ phase, reloading, columns, board, moving }`, the five values the hook's
state holds today; a new object is published for every change, and the same object is
returned until then. The rules move from the hook as they are, refs becoming the module's
own variables: the hold and its queue, the 200-event overflow (`MAX_HELD`), one load at a
time with only the newest applied, superseding on a drag or a move, one read per task with
one more if asked meanwhile, one read per column with the WS-123 epochs and generations,
the results that came back during a hold read again once it ends, and the version rule.
`moveFailure` moves with `drop`.

**The API port.** `BoardPort` has six calls: `columns()`, `allTasks()`,
`columnTasks(columnId)`, `task(taskId)` (the full task; a failure is thrown as the
`ApiFailure` it is, so `404` stays a "gone" for the module to tell apart), `labels()` and
`move(taskId, request)`. Its production adapter, `boardPort(projectKey)` in
`src/components/board/api.ts`, calls the contract client: `callApi` with the columns,
task, labels and move contracts, and the existing `listAllTasks` and `listColumnTasks`,
which keep every page and drop a task listed twice (WS-123 section 5). The test fake,
`fakeBoardPort()` in `src/components/board/fake-board-port.ts`, records every call and
leaves each pending until the test answers or fails it by name (and by its argument, for
`columnTasks` and `task`), oldest first, then lets the module's continuations run on
microtasks only: no timer, no `fetch`.

**Task-page changes on the event path** (decision 5). `taskChanged` and `taskDeleted` enter
the same queue as events: held during a drag, a move or a load, and dropped with the queue
when it overflows. Applied, a change for a task the board does not show is ignored, as
today (its stream event brings it); otherwise it is placed as an event's task read is:
version rule, the backlog takes it off the board, the same column replaces it in place,
and another column is read so the card lands at its place (user story 3). A column read
that fails reloads the board, as for an event.

**The hook** (`use-board.ts`) keeps its signature and return value. It builds the module
for its `projectKey` (a new project, a new module), attaches it in an effect, subscribes
with `useSyncExternalStore`, starts the fallback timer and the 0 ms timer on the stream's
open, forwards events, reconnects and the task-page events to the module, and returns the
snapshot with `live` and the commands. The page's `announce` and `onArchived` reach the
module through `setPage` in an effect, so it calls the latest ones (a ref read in render
is refused by the React lint). `board.tsx` does not change.

**Doc 0002** gains section 9, "Client rules": the hold, the 200-event overflow, one load
at a time with only the newest applied, the reads that changes overtook, results during a
hold read again after it, and task-page changes on the event path. The glossary terms
**Live sync** and **Hold** are already on the branch (WT-18 decision 11).

## Files

| Path                                      | Change                                               |
| ----------------------------------------- | ---------------------------------------------------- |
| `src/components/board/board-sync.ts`      | create: the module                                   |
| `src/components/board/board-sync.test.ts` | create: the moved policy cases and the new orderings |
| `src/components/board/fake-board-port.ts` | create: the test fake of the port                    |
| `src/components/board/api.ts`             | modify: `BoardPort`'s adapter, `boardPort`           |
| `src/components/board/api.test.ts`        | create: the adapter's moved cases                    |
| `src/components/board/use-board.ts`       | modify: the hook becomes the module's adapter        |
| `src/components/board/use-board.test.tsx` | modify: only the wiring cases stay                   |
| `docs/canonical/0002-realtime-sync.md`    | modify: section 9, client rules                      |
| `CHANGELOG.md`                            | modify: one line under "Unreleased"                  |

## Data model changes

None.

## API contract

None.

## Seams

- **The module, at its commands and its port** (`board-sync.test.ts`). Catches every rule
  and ordering exactly. Misses the hook's wiring and the API's agreement.
- **The port adapter, at fake `fetch`** (`api.test.ts`). Catches the paging and the
  dropped duplicates of the two task lists, which are the adapter's, not the module's.
- **The hook, at `renderHook`** (`use-board.test.tsx`). Kept to the wiring: the stream
  opening and the fallback, a reconnect, the stream's status, the task-page events, and a
  snapshot reaching React.
- **End to end.** The board's Playwright tests, unchanged.

## Test plan (written first, in this order)

Every one of the hook's 65 cases (58 `it`s, five of them `it.each` with 2 or 4 rows) and
where it goes (hard rule 3, owner approval in WT-18 decision 6). "Module" is
`board-sync.test.ts` under the same name; "adapter" is `api.test.ts` under the same name;
"hook" stays in `use-board.test.tsx` as it is.

| #   | Case (describe › name)                                                                                         | Rows | Goes to                  |
| --- | -------------------------------------------------------------------------------------------------------------- | ---- | ------------------------ |
| 1   | loading › loads columns and tasks and groups them by column in board order                                     | 1    | module                   |
| 2   | loading › follows nextCursor until it is null                                                                  | 1    | adapter                  |
| 3   | loading › reports an error, and loads again on reload                                                          | 1    | module                   |
| 4   | adding › appends an added task at the end of its column                                                        | 1    | module                   |
| 5   | moving › places the card at once, sends the move, and takes the returned version                               | 1    | module                   |
| 6   | moving › places its own move within a column without reading the column (WS-113)                               | 1    | module                   |
| 7   | moving › sends nothing when the card is dropped on its own place                                               | 1    | module                   |
| 8   | moving › reloads the whole board after a failed move and explains it                                           | 4    | module                   |
| 9   | moving › reloads after a network failure too                                                                   | 1    | module                   |
| 10  | moving › tells the page when the project turned out to be archived                                             | 1    | module                   |
| 11  | task detail › replaces a changed task in place                                                                 | 1    | module                   |
| 12  | task detail › moves a task that changed column to the end of that column                                       | 1    | module, renamed (below)  |
| 13  | task detail › removes a deleted task                                                                           | 1    | module                   |
| 14  | task detail › removes a task moved to the backlog (WS-101)                                                     | 1    | module                   |
| 15  | task detail › ignores unknown tasks and malformed events                                                       | 1    | hook, and module (below) |
| 16  | first load › loads at once when the page's stream is already open (WS-049 section 2)                           | 1    | hook                     |
| 17  | first load › opens the project's stream and loads only once it is open                                         | 1    | hook                     |
| 18  | first load › loads anyway when the stream has not opened in time, and reloads when it opens                    | 1    | hook                     |
| 19  | first load › reloads the whole board after a reconnect                                                         | 1    | hook                     |
| 20  | first load › reports the stream's status                                                                       | 1    | hook                     |
| 21  | other people › ignores the echo of a version it already holds                                                  | 1    | module                   |
| 22  | other people › replaces an updated card in place when it stays in its column                                   | 1    | module                   |
| 23  | other people › moves a card by reloading its new column, and takes it out of the old one                       | 1    | module                   |
| 24  | other people › reorders a card moved within its column by reading that column (WS-113)                         | 1    | module                   |
| 25  | other people › still reads the column when an update follows a move during the task's fetch (WS-113)           | 1    | module                   |
| 26  | other people › removes a card whose task moved to the backlog, reading no column (WS-101)                      | 1    | module                   |
| 27  | other people › shows a created or restored task in its place in its column                                     | 1    | module                   |
| 28  | other people › removes a deleted card without asking the server                                                | 1    | module                   |
| 29  | other people › removes a card whose task turns out deleted or gone                                             | 1    | module                   |
| 30  | other people › reloads the whole board when a column changes                                                   | 1    | module                   |
| 31  | other people › leaves a project change to the frame (WS-049 section 2)                                         | 1    | module                   |
| 32  | other people › does nothing for comments and epics, which a card does not show                                 | 1    | module                   |
| 33  | label.changed › reads the labels once and rewrites the cards, without loading the tasks again                  | 1    | module                   |
| 34  | label.changed › waits while a drag is in progress                                                              | 1    | module                   |
| 35  | drag or move › holds events while a drag is in progress, and applies them once it ends                         | 1    | module                   |
| 36  | drag or move › holds events while a move is being saved                                                        | 1    | module                   |
| 37  | drag or move › reloads once instead of applying more than 200 held events                                      | 1    | module                   |
| 38  | WS-082 › a %s during a move loads nothing until the move ends, then loads once (test 1)                        | 2    | module                   |
| 39  | WS-082 › a %s answered with the board before the move never leaves a card in the wrong column (test 2)         | 2    | module                   |
| 40  | WS-082 › drops a load that was in flight when a drag started, and loads once after it (test 3)                 | 1    | module                   |
| 41  | WS-082 › runs one load at a time: a burst during a load costs one more (test 4)                                | 1    | module                   |
| 42  | WS-082 › applies only the last load, whichever lands last (test 5)                                             | 1    | module                   |
| 43  | WS-082 › does not report the error of a load that a newer one replaces (test 6)                                | 1    | module                   |
| 44  | during a load › holds an event until the load lands, then applies the version rule: the snapshot %s (test 7)   | 2    | module                   |
| 45  | during a load › does not lose an event that arrives during the first load (test 8)                             | 1    | module                   |
| 46  | consistent › puts a move's answer in the column it names, even when a refresh answers during the move (test 9) | 1    | module                   |
| 47  | consistent › shows a task once when its event put it on the board before the answer (test 10)                  | 1    | module                   |
| 48  | consistent › ignores a change from the task detail with version %i when the board holds 4 (test 11)            | 2    | module                   |
| 49  | WS-123 › does not apply a column read that a newer change overtook (test 4)                                    | 1    | module                   |
| 50  | WS-123 › does not bring back a card deleted before the old read returns (test 5)                               | 1    | module                   |
| 51  | WS-123 › does not bring back a card moved to another column before the old read returns (test 5)               | 1    | module                   |
| 52  | WS-123 › applies no column read under a drag, and reads the column once it ends (test 6)                       | 1    | module                   |
| 53  | WS-123 › applies no card fetched under a drag, and fetches it again once it ends (test 7)                      | 1    | module                   |
| 54  | WS-123 › shows a task listed twice during the load once, where its newest version is (test 8)                  | 1    | adapter                  |
| 55  | WS-123 › keeps the later of two equal versions listed during the load (test 8)                                 | 1    | adapter                  |
| 56  | WS-123 › shows a task listed twice by a column read once (test 9)                                              | 1    | adapter                  |
| 57  | progress › takes a parent's progress from a task.updated with the version it holds                             | 1    | module                   |
| 58  | progress › keeps the card when the read finds a newer version, and places that as before                       | 1    | module                   |

Totals: 65 rows; 48 `it`s (55 rows) to the module, 4 to the adapter, 6 stay in the hook
(case 15 also in the module). The four adapter cases are rules of `listAllTasks` and
`listColumnTasks` (every page, duplicates dropped), which the module receives already
applied, so they stay at fake `fetch` where those rules live. In the module the stream's
triggers of cases 38 and 39 become the commands `reconnected()` and, after `fallback()`,
`opened()`.

Case 12 changes behaviour by decision 5 (user story 3) and is renamed "moves a task that
changed column to its place in that column": the card stays until its new column is read,
then lands where the read puts it. Case 15 stays whole in the hook, as the wiring of the
task-page events (a malformed one never reaches the module); the module gets "ignores a
task-page change for a task it does not show".

New tests, in the module (63–68 under "orderings untested before WT-18 (decision 7)"):

| #   | Test                                                                             | Covers |
| --- | -------------------------------------------------------------------------------- | ------ |
| 59  | a task-page change during a drag waits until the drag ends (user story 2)        | AC 4   |
| 60  | a task-page change while a move is saved waits until it ends                     | AC 4   |
| 61  | a task-page delete during a drag waits until it ends                             | AC 4   |
| 62  | a task-page change during a load waits for it, then meets the version rule       | AC 4   |
| 63  | takes a progress read that returns during a hold after it                        | AC 6   |
| 64  | reloads the board when a column read fails during the flush                      | AC 6   |
| 65  | reloads once the move ends when placing its task fails after a successful move   | AC 6   |
| 66  | reloads the board instead of applying a queue that holds a column change         | AC 6   |
| 67  | changes nothing and asks nothing more once detached during a load                | AC 6   |
| 68  | reads a task again when its read returns during a hold with another event queued | AC 6   |
| 69a | changes nothing and asks nothing more once detached during a move (review)       | AC 6   |
| 69  | publishes a new snapshot for a change and the same one otherwise                 | AC 3   |

In the hook, two wiring cases: "forwards a drop, a hold, an added task and a reload to the
module, and shows its snapshot", and "hands a task-page change and delete to the module"
(AC 2). In the adapter, two cases for its other calls: "calls the columns, a task, the labels and a
move by their contracts" and "throws a gone task as the API's 404". End to end: the board's Playwright tests,
unchanged (AC 8).

## Risks and open questions

- Test 63 failed on the old hook (reproduced, below): after a hold, a progress read is
  read again through the task path, whose version rule drops an equal version, so the
  progress was lost until the next change. Asked of the owner with a recommendation to fix
  it here (alternative: a follow-up, without the test); **the owner answered "Yes, option
  A" on 2026-12-04**: fixed in this item (Deviations).
- Strict mode mounts the hook twice: `detach()` then `attach()` keep one module alive, as
  the hook's `mounted` ref did.
- The module's tests run continuations on microtasks; a chain longer than the fake's
  drain would show as a test that stops early, not a pass. The drain runs a
  fixed number of rounds (50), far more than the longest chain needs.

## Deviations

1. **The lost progress read is fixed** (owner's decision of 2026-12-04, above; behaviour
   change). Any task read that finds the version the board holds now takes its progress
   (`withProgress`), as the first progress read does, instead of being dropped by the
   version rule; the read after a hold is the case that lost it. An equal version changes
   nothing else, so other reads are unaffected. Test 63 covers it.
2. **`setPage`.** The page's handlers reach the module by a command from an effect, not a
   ref read during render, which the React lint refuses (Approach, "The hook").
3. **Two hook wiring cases** instead of one: the forwarding case and "hands a task-page
   change and delete to the module".
4. **One sprint-board test waits 1 ms more** (owner's decision of 2026-12-04; see
   "Existing tests changed"). `useSyncExternalStore` is kept, as decision 2 says.

## Implementation record

- **Reproduced first:** on the old hook (commit 9539fb3), three cases appended to
  `use-board.test.tsx` and run alone, then removed: a task-page change during a drag
  applied at once (test 59), a task-page move landed at the end of its column instead of
  its place (case 12 renamed), and a progress read that returned during a hold was read
  again after it but its progress dropped (test 63). All three failed.
- **Red:** 756e1b0, 73 tests failing (the module and the adapter were stubs). Green for
  every test but 63 at dbfcba9; 63 green after the owner's answer.
- **Existing tests changed:** `use-board.test.tsx` keeps 6 of its cases unchanged and
  gains 2 wiring cases; the other 59 cases moved as the test plan lists. No other test
  file changed but one: `src/components/sprints/sprint-board.test.tsx` › "follows
  sprints turned on, with no sprint request before (test 12)", whose second
  `await pass(0)` became `await pass(1)` with a comment. The hook's
  `useSyncExternalStore` renders a snapshot at once, inside the fake timer that sends
  `opened()`, so the sprints hook's 0 ms timer is created during a fake-timer tick, which
  schedules it 1 ms ahead; in the app the sprint read starts at most a few ms later. The
  owner approved this change on 2026-12-04 (hard rule 3), over subscribing without the
  external store (deviation 4).

- **Quality gate** on `4bff26d` (before the owner's two answers): `pnpm check` passes;
  `pnpm test` 3543 passed, 1 failed: the sprint-board test that became deviation 4.
- **Quality gate** on `fb7fc5d` (the final code, with `origin/main` `6ee207a` taken in):
  `pnpm check` passes; `pnpm test` 3545 passed; `pnpm test:e2e` 162 passed, 1 failed
  (`links.spec.ts` › "a Viewer reads a task's links and cannot change them", the task
  page's links, untouched here), which passed alone with its file (4 passed); run alone
  under the e2e lock (7.4 min).
- **Review** (`/code-review` against `origin/main` 6ee207a, both axes):
  - Spec: tests 63 to 68 were named differently from the table (table aligned), the
    adapter's two extra cases were not listed (listed), and deviation 1 was worded
    narrower than the code (reworded). Nothing missing.
  - Standards, no hard violation. Fixed: a move answer that lands after `detach()` still
    placed, loaded and announced, against `detach`'s contract (inherited from the hook;
    now checked, test 69a); the CHANGELOG line now names the load and the progress fix;
    `loadStarted` moved into the loader's state; the hook keeps its module in state, not
    a memo React may drop. Answered: commit dbfcba9 is labelled `refactor:` though it
    carries decision 5's behaviour change (said in its message and here; history is not
    rewritten). `refreshOnce` and `refreshProgress` share two blocks; they are kept
    apart as the hook had them, and WI-163's shared core is where they merge. The no-op
    handlers at creation are replaced by `setPage` before the module can call them.

## Follow-ups

From `/retro`, most useful first; none was run, all are proposals for the coordinator:

1. **A 0 ms timer created inside a fake-timer tick lands 1 ms ahead.** The page tests'
   `pass(0)` steps assume otherwise; `useSyncExternalStore` made one fail (deviation 4).
   A note beside `pass` in the sprint-board and board page tests, or a shared helper that
   advances by 1 ms, would save the next store-backed hook the diagnosis.
2. **The work-spec's test-plan names drift from the tests.** Review found six names that
   differed. A check that every test named in a work-spec's test-plan table exists in the
   files it names would catch this mechanically.
3. **The e2e suite still loses a test to load** when run whole (`links.spec.ts` here), as
   WI-160 recorded for `pnpm test`.
