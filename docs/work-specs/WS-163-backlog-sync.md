# WS-163 — The backlog on the shared live-sync core

- Status: Done (approved within WT-18; done on 2026-12-04)
- Work-item: [WI-163](../work-items/WI-163-backlog-sync.md)
- Canonical docs: [0002 real-time sync](../canonical/0002-realtime-sync.md) section 9

## Approach

WT-18 decisions 3, 4, 6, 9 and 10 apply as written, and WS-162 is the pattern: a module
with no React that takes commands and publishes snapshots, a port with a test fake that
releases answers in the test's order, and a hook that only wires the stream, the timers
and the task page to it. This spec settles what the track leaves to this item.

**The shared core** (`src/components/live-sync/live-sync.ts`, `createLiveSync`). What
both views need, taken out of `board-sync.ts` as it is:

- the store: the snapshot, `subscribe`, `attach`/`detach` (detached, an answer changes
  nothing and asks nothing more), and `setPage`;
- the hold and its queue: `hold(on)`, events and task-page changes held during a drag, a
  move or a load, the 200-event overflow (`MAX_HELD`), the flush;
- the loads: `opened`, `fallback`, `reconnected`, `reload`, one load at a time with only
  the newest applied, superseded by a drag or a move (WS-082);
- one read per task (WS-113), its result held during a hold and read again after it
  (WS-123 section 4), with the progress read (WS-135) on the same path: WS-162's review
  left `refreshOnce` and `refreshProgress` sharing two blocks for this item, and they
  become one function;
- the version rule, checked by the core before a view places a task;
- the event switch, the labels' read (WS-108), and the move's skeleton: supersede, hold,
  save, and after a failure load, then announce and tell the page of an archive.

The snapshot is the core's `{ phase, reloading, moving }` and the view's own fields. Each
view gives the core a `LiveView`: how it loads, which version of a task it holds, how a
task newer than that lands in it (`placeTask`), how a task leaves it, takes its progress
or its labels, whether a task-page change concerns it, what a `column.changed` does, and
what it reads again after a hold. The core's port, `LivePort`, has `task`, `labels` and
`move`; each view's port adds its loads. The production calls common to both,
`livePort(projectKey)`, move to `src/components/live-sync/api.ts`, and `boardPort` spreads
them.

**The board's module** (`board-sync.ts`) keeps its interface, its snapshot and its own
rules: the column reads with their epochs and generations (WS-123 section 3), the columns
read again after a hold, a queued `column.changed` loading the whole board, the placement
of a task in its column, `added` and `drop`. Its tests pass unchanged (criterion 2); its
fake port is rebuilt on a shared fake (`src/components/live-sync/fake-port.ts`) with the
same interface.

**The backlog's module** (`src/components/backlog/backlog-sync.ts`,
`createBacklogSync({ port, announce, onArchived })`) on the core. Its snapshot is the
core's and `{ columns, tasks, sending }`. Its commands are the core's and the backlog's
`added`, `drop(taskId, index)`, `place(taskId, after, request)` and `moveToBoard(taskId)`,
as the hook's today. Its own placement of rows, as `refreshOnce` and the task-page handler
have it today:

- a task on the board leaves the backlog;
- a task the backlog holds whose order cannot have changed is replaced in its row;
- otherwise (it arrived, or its order may have changed) the backlog loads again;
- a `column.changed` reads the columns only (for "Move to board"), and is held like any
  event, never loading the backlog;
- a task-page change concerns the backlog when it holds the task or the task is in the
  backlog.

Its port, `BacklogPort`, is the core's and `columns()` and `backlog()`;
`backlogPort(projectKey)` in `src/components/backlog/api.ts` builds it on the contract
client (`everyPage` with `listBacklogContract`). The fake is `fakeBacklogPort()`.

**What the backlog gains** (decision 9, criteria 3 to 5), all from the core:

- **The hold check on task reads.** A task read (or progress read) that returns during a
  drag or a move changes nothing; the task is read again once the hold ends.
- **Protection against overtaken reads.** The backlog's reads are its loads and its task
  reads. A load is now overtaken by nothing applied under it: task-page changes wait for
  it on the event path, as events already did, and then meet its result through the
  version rule; a load that a drag or a move overtook is dropped and done once after it
  (WS-082). A task read is applied only when it is newer than the row in every case: a
  read that finds the task on the board no longer removes a row the backlog holds at a
  newer version (today it does). A read that a later event overtook is read again (one
  read per task).
- **Task-page changes on the event path** (decision 5): held during a drag, a move or a
  load, dropped with the queue on overflow, checked against the version rule, then placed
  as a task read is.

Smaller consequences of the shared path, accepted with decision 9: an answer that lands
after the hook unmounts changes nothing and announces nothing (the board's rule; today the
backlog's moves have no such check); a progress read that finds a newer version places it
as any read does, so a task found on the board leaves the backlog (today nothing happens
until its own event); the snapshot gains `reloading`, which the backlog page does not show.

**The hooks.** The wiring both hooks share (the module in state per project, `setPage`,
`attach`/`detach`, `useSyncExternalStore`, the 3 s fallback and the 0 ms open timer, the
stream, the task-page events) moves into `useLiveSync` in
`src/components/live-sync/use-live-sync.ts`. `useBoard` and `useBacklog` each call it and
return their interfaces unchanged; neither holds a live-sync rule (criterion 1), and
`board.tsx`, `backlog.tsx` and `sprint-backlog.tsx` do not change.

**Doc 0002** section 9 says the backlog follows the same rules from the same core, and how
its placement differs (criterion 7).

## Files

| Path                                          | Change                                             |
| --------------------------------------------- | -------------------------------------------------- |
| `src/components/live-sync/live-sync.ts`       | create: the shared core                            |
| `src/components/live-sync/api.ts`             | create: `livePort`, the calls common to both ports |
| `src/components/live-sync/fake-port.ts`       | create: the shared test fake, `settle`             |
| `src/components/live-sync/use-live-sync.ts`   | create: the hooks' shared wiring                   |
| `src/components/board/board-sync.ts`          | modify: on the core, keeping its own rules         |
| `src/components/board/fake-board-port.ts`     | modify: on the shared fake, same interface         |
| `src/components/board/api.ts`                 | modify: `boardPort` spreads `livePort`             |
| `src/components/board/use-board.ts`           | modify: on `useLiveSync`                           |
| `src/components/backlog/backlog-sync.ts`      | create: the backlog's module                       |
| `src/components/backlog/backlog-sync.test.ts` | create: the moved policy cases and the new ones    |
| `src/components/backlog/fake-backlog-port.ts` | create: the backlog's fake port                    |
| `src/components/backlog/api.ts`               | create: `backlogPort`                              |
| `src/components/backlog/api.test.ts`          | create: the adapter's moved case                   |
| `src/components/backlog/use-backlog.ts`       | modify: the module's adapter                       |
| `src/components/backlog/use-backlog.test.tsx` | modify: only the wiring cases stay                 |
| `docs/canonical/0002-realtime-sync.md`        | modify: section 9, the backlog                     |
| `CHANGELOG.md`                                | modify: one line under "Unreleased"                |

## Data model changes

None.

## API contract

None.

## Seams

- **The backlog's module, at its commands and its port** (`backlog-sync.test.ts`).
  Catches every rule and ordering exactly. Misses the hook's wiring and the API's
  agreement.
- **The board's module, at its commands and its port** (`board-sync.test.ts`, unchanged).
  Catches that the core still holds the board's rules.
- **The adapter, at fake `fetch`** (`backlog/api.test.ts`). Catches the backlog's paging.
- **The hooks, at `renderHook`.** Kept to the wiring: the stream opening and the fallback,
  a reconnect, the task-page events, a snapshot reaching React.
- **End to end.** The board's and the backlog's Playwright tests, unchanged.

The core has no test file of its own: it is reached through both modules, whose interfaces
are the track's seams.

## Test plan (written first, in this order)

Every one of the backlog hook's 42 cases (39 `it`s, one `it.each` with 4 rows) and where it
goes (hard rule 3, owner approval in WT-18 decision 6). The describe column is short: in
the files, "other people" is "other people's changes (WS-109 section 6)", "task detail" is
"changes made in the task detail", "held" is "events during a drag, a move or a load
(WS-048, WS-082)", "progress" is "a parent's progress (WS-135 test 7)", and the prefix is
`backlogSync:` in the module, `backlogPort:` in the adapter. "Module" is `backlog-sync.test.ts`
under the same name; "adapter" is `backlog/api.test.ts` under the same name; "hook" stays
in `use-backlog.test.tsx` as it is.

| #   | Case (describe › name)                                                                                   | Rows | Goes to |
| --- | -------------------------------------------------------------------------------------------------------- | ---- | ------- |
| 1   | loading › loads the columns and the backlog in backlog order                                             | 1    | module  |
| 2   | loading › follows nextCursor until it is null                                                            | 1    | adapter |
| 3   | loading › reports an error, and loads again on reload                                                    | 1    | module  |
| 4   | loading › loads anyway when the stream has not opened in time, and reloads when it opens                 | 1    | hook    |
| 5   | loading › reloads after a reconnect                                                                      | 1    | hook    |
| 6   | adding › appends a task created in the backlog at its end                                                | 1    | module  |
| 7   | adding › shows a task once when its event put it in the backlog before the answer                        | 1    | module  |
| 8   | adding › does not show a task created on the board                                                       | 1    | module  |
| 9   | reordering › places the row at once, sends the move to the backlog, and takes the returned version       | 1    | module  |
| 10  | reordering › sends the task above as afterTaskId                                                         | 1    | module  |
| 11  | reordering › sends nothing when the row is dropped in its own place                                      | 1    | module  |
| 12  | reordering › reloads the backlog after a failed move and explains it                                     | 4    | module  |
| 13  | reordering › tells the page when the project turned out to be archived                                   | 1    | module  |
| 14  | moving to the board › sends the first column with no anchor, then removes the row and says where it went | 1    | module  |
| 15  | moving to the board › reloads the backlog and explains a failure                                         | 1    | module  |
| 16  | other people › ignores the echo of a version it already holds                                            | 1    | module  |
| 17  | other people › replaces an updated row in place while it stays in the backlog                            | 1    | module  |
| 18  | other people › reloads the backlog when a task in it was moved, for its new order                        | 1    | module  |
| 19  | other people › removes a row whose task moved to the board, with no reload                               | 1    | module  |
| 20  | other people › reloads the backlog when a task arrives in it from the board                              | 1    | module  |
| 21  | other people › only reads a task that moved on the board, and leaves the backlog alone                   | 1    | module  |
| 22  | other people › reloads the backlog for a task created or restored in it                                  | 1    | module  |
| 23  | other people › removes a deleted row without asking the server                                           | 1    | module  |
| 24  | other people › removes a row whose task turns out deleted or gone                                        | 1    | module  |
| 25  | other people › reads the columns again when a column changes, and not the backlog                        | 1    | module  |
| 26  | other people › leaves project changes to the frame, and ignores comments and epics                       | 1    | module  |
| 27  | other people › rewrites the rows' labels from one read of the labels (WS-108)                            | 1    | module  |
| 28  | task detail › replaces a changed task in place while it stays in the backlog                             | 1    | module  |
| 29  | task detail › removes a task moved to the board                                                          | 1    | module  |
| 30  | task detail › reloads the backlog for a task moved into it                                               | 1    | module  |
| 31  | task detail › removes a deleted task, and ignores an older version and tasks on the board                | 1    | module  |
| 32  | held › holds events while a row is dragged, and applies them once it ends                                | 1    | module  |
| 33  | held › holds events while a move is being saved                                                          | 1    | module  |
| 34  | held › holds events while a task is being moved to the board                                             | 1    | module  |
| 35  | held › reloads once instead of applying more than 200 held events                                        | 1    | module  |
| 36  | held › drops a load that was in flight when a drag started, and loads once after it                      | 1    | module  |
| 37  | held › runs one load at a time: a burst during a load costs one more                                     | 1    | module  |
| 38  | held › does not lose an event that arrives during the first load                                         | 1    | module  |
| 39  | progress › takes a parent's progress from a task.updated with the version it holds                       | 1    | module  |

Totals: 42 rows; 36 `it`s (39 rows) to the module, 1 to the adapter, 2 stay in the hook.
The adapter's case is a rule of `everyPage`, which the module receives already applied.
None changes its expectation: the moved cases check the same calls and the same rows
through the fake port.

New tests, in the module, under "what the backlog gains (WT-18 decision 9)":

| #   | Test                                                                              | Covers |
| --- | --------------------------------------------------------------------------------- | ------ |
| 40  | applies no task read under a drag, and reads the task again once it ends          | AC 3   |
| 41  | applies no task read while a move is saved, and reads the task again once it ends | AC 3   |
| 42  | does not remove a row for a task read that a newer change overtook                | AC 4   |
| 43  | does not let a load replace a task-page change made during it                     | AC 4   |
| 44  | a task-page change during a drag waits until the drag ends                        | AC 5   |
| 45  | a task-page delete while a move is saved waits until it ends                      | AC 5   |
| 46  | changes nothing and asks nothing more once detached during a move                 | AC 1   |
| 47  | publishes a new snapshot for a change and the same one otherwise                  | AC 1   |

In the hook, two wiring cases: "forwards a drop, a hold, an added task, a move to the
board and a reload to the module, and shows its snapshot", and "hands a task-page change
and delete to the module" (AC 1, AC 5). The board's tests, its module's, its adapter's and
its hook's, run unchanged (AC 2). End to end: the board's and backlog's Playwright tests,
unchanged (AC 8).

## Risks and open questions

- The core reshapes the board's module, whose tests are the guard: they must pass with no
  change at all, including the sprint-board page test that WS-162 found sensitive to the
  hook's timers (`useLiveSync` keeps the effects in the same order).
- Tests 40, 42, 43 and 44 are reproduced on the old hook before any change (Implementation
  record); one that passed there would be raised with the owner. Tests 41 and 45 are the
  same rules under a move instead of a drag.

## Deviations

1. **The version rule moved to `src/components/live-sync/version.ts`** (review): the core
   no longer imports from the board; `board/live.ts` re-exports `isNewer` for its callers
   (the board, the task page), which do not change.
2. **Two consequences of the shared read path the Approach did not name** (review; no
   behaviour the page shows): a read that finds a task the backlog holds at the same
   version takes its progress, where an ordered one loaded the whole backlog; and a
   progress read that returns during a hold is read again as a full read, whose failure
   other than `404` loads the backlog again, as on the board since WS-162.

## Implementation record

- **Reproduced first:** on the old hook (`origin/main` 58e8788), tests 40, 42, 43 and 44
  appended to `use-backlog.test.tsx` and run alone, then removed: all four failed (a task
  read applied under a drag; a row removed by a read older than its task-page change; a
  load replacing a task-page change made during it; a task-page change applied under a
  drag).
- **Red:** a41c46d, 47 tests failing (every module case, against a stub). The core was
  taken out of the board's module first (b667d29), with the board's tests green and
  unchanged. Green at adfe992.
- **Existing tests changed:** `use-backlog.test.tsx` keeps 2 of its cases unchanged and
  gains 2 wiring cases; the other 37 cases moved as the test plan lists. No other test
  file changed, the board's and the sprint-board page test included.
- **Quality gate** on adfe992: `pnpm check` passes; `pnpm test` 3561 passed.
- **Quality gate** on 0f792af (the final code; `origin/main` still 58e8788, nothing to take
  in): `pnpm check` passes; `pnpm test` 3561 passed; `pnpm test:e2e` 163 passed, run alone
  under the e2e lock (6.5 min).
- **Review** (`/code-review` against `origin/main` 58e8788, both axes):
  - Spec: nothing missing, no scope creep. Fixed: the empty implementation record (this
    section), and the test plan's short describe names (spelled out above the table).
  - Standards, no hard violation. Fixed: the core imported the version rule from the board
    (deviation 1); `noun` is now `"board" | "backlog"`; a repeated row check is the
    backlog's `holds`. Answered: `columnChangeLoads` and a no-op `flushStale` are the two
    places the views differ in what a column change and a hold leave behind; one hook
    each keeps the core's flush in one place. The board's re-exports (`MAX_HELD`,
    `BoardPage`, `BoardPhase`) keep its interface, which its tests use, unchanged. Two
    undocumented consequences are deviation 2. A rejection after detach still starts a
    load (follow-up 1).

## Follow-ups

1. **A failed column read or task-page placement after detach starts a load** (review;
   read, not run). In the core's `apply` (`place(...).catch(() => reload())`) and the
   board's `flushStale`, the catch does not check `isAttached()`. Inherited from WS-162;
   the backlog's placement never rejects, so it adds no case. A one-line check in both.

From `/retro`, followed by hand (it is user-invoked); proposals for the coordinator, most
useful first, none run:

2. **A check that a `Done` work-spec has its implementation record.** Review found this
   spec's record empty before the PR; `scripts/docs-index.test.ts` already reads every
   work-spec's status and could refuse a `Done` one whose "Implementation record" section
   is empty.
3. **The test-plan names drift again** (WS-162 follow-up 2): here the describe names were
   short forms. The check WS-162 proposed would catch both.
4. **Scripts that rewrite files on Windows write CRLF** (Python's text mode turned
   `board/api.ts` to CRLF here; `.gitattributes` normalised it). A line in the local
   test-environment notes: write with `newline=''`, or edit with the editor tools.
