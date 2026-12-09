# WS-200 — A Done column shows its recent tasks

- Status: Done (approved by the owner on 2026-12-09, with WI-200 and the `order` API parameter and questions 1 to 4 as recommended: 50 first, "50+", board order, Done only)
- Work-item: [WI-200](../work-items/WI-200-board-done-recent.md)
- Canonical docs: [0004](../canonical/0004-api-conventions.md) (section 5, pagination),
  [0005](../canonical/0005-mcp-server.md) (`symdeck_get_board`); work-track
  [WT-03](../work-tracks/WT-03-board-core.md) (decision 11, risk 5); work-specs
  [WS-048](WS-048-live-board.md) (section 4), [WS-123](WS-123-live-board-consistency.md)
  (section 3)

## Approach

### 1. What is slow, read in the code

`listAllTasks` (`src/components/board/api.ts`) loads every page of
`GET /api/v1/projects/{key}/tasks` (100 a page), and `BoardColumn` draws every task as a
sortable card. A project with 800 done tasks makes 9 requests before the board shows,
then draws and registers 800 cards with the drag-and-drop context. WT-03 decision 11 says
"The board loads every page", and its risk 5 accepted it "until WT-07 moves unscheduled
work to the backlog"; done work never leaves the board, so the risk grows with the
project's age.

### 2. Which tasks are "recent"

A task moved to a column without a place goes **to the end** of it (`moveTask`, "Moves the
task to the end of a column … or right after or right before a task"), as does a task
created in it. So in a Done column the tasks that finished last are the **last** ones in
board order, unless someone dragged them elsewhere. **Decision:** "recent" is the end of
the column in board order. No new data is stored (no "done at" time), and the column
still shows its tasks in the order people gave them.

### 3. The API: the board order, read from its end

`GET /api/v1/projects/{projectId}/tasks` gains one optional query parameter:

```ts
order: z.enum(["board", "reverse"]).default("board").meta({
  description:
    "`reverse` lists the same tasks from the end of the board order, so a page with " +
    "`columnId` gives a column's last tasks. A cursor belongs to the order it was read in.",
}),
```

`listTasks` (`src/server/services/tasks.ts`) orders by `columnOrder desc, t.position desc,
t.id desc` and compares the keyset with `<` when `order=reverse`. The cursor records its
order (one more field in the encoded board cursor), and a cursor sent with the other
order is a `400` with the field error `cursor`, as doc 0004 section 5 already says of "one
from a list with another sort key". The
change is additive: no client that leaves `order` out sees a difference (hard rule 9 holds
without a new API version). The OpenAPI document is generated again.

### 4. What the board loads

`boardPort` (`src/components/board/api.ts`) loads, in parallel:

- the columns (as today);
- every page of the tasks in columns that are not Done:
  `?category=todo&category=in_progress` (the existing filter), as `listAllTasks` does
  today for everything;
- for **each Done column**, one page of `?columnId={id}&order=reverse&limit=50`, shown in
  board order (the page reversed), with its `nextCursor` kept as the column's "more" cursor.

`BoardPort` gains `columnWindow(columnId, size)` for the column reads of a Done column: it
reads pages in reverse order until it has `size` tasks or none are left, so a column read
(WS-048 section 4, WS-123 section 3) shows the same number of tasks the person had
already loaded, not all of them and not only 50.

### 5. The Done column on screen

- Above the first card, while the column has a "more" cursor: a **Show earlier tasks**
  button. It loads the next reverse page and puts it above the cards shown; the focus
  stays on the button, or moves to the first card when nothing is left.
- The count in the column's header reads "50+" (`board.column.tasksMore`, new key) while
  there are earlier tasks not loaded, and the exact number once every task is loaded.
  No count of the whole column is added to the API (see the open questions).
- A column whose tasks are all loaded looks and behaves as today.

### 6. Live sync and drag and drop

The rules of WS-048, WS-082 and WS-123 hold; the board only learns that a Done column may
not hold every task:

- An event for a task the board does not show is left alone, as today
  (`shows(task)` is false): a change to an earlier task of a Done column changes nothing
  on screen.
- A task moved into a Done column (by the board or by someone else) reads that column's
  window again, with the size shown plus one, so a task appended at the end appears and
  none shown disappears.
- A drag into a Done column anchors on the cards shown (`beforeId` / `afterId`), as today:
  dropped above the first card shown, the task lands right before it, between earlier
  tasks and the shown ones. That is the place the person saw.
- A full reload (a reconnect, a column change) resets every Done column to its last 50.

### 7. Who else reads the board

**Decision by the owner on 2026-12-09:** in a project with sprints on, the board loads its
Done columns whole, with no window and no "Show earlier tasks"; projects without sprints
get the last-50 window as above. The sprint completion dialog (`completionCounts`,
`src/components/sprints/complete-sprint-dialog.tsx`) counts the done, leaving and kept
tasks from the board, so it needs every Done task of the active sprint; the active sprint
already bounds the board (WT-10 decision 5). Raised by `/code-review`; the alternative, the
dialog reading the sprint's tasks itself, was not chosen.

`symdeck_get_board` (MCP, doc 0005) keeps reading every page: an agent that asks for the
board gets the whole board. The list view and the search are unchanged and find every
task. WT-03 decision 11 is changed in place, its old text struck through and dated, to:
"The board loads every page of its columns that are not Done, and the last 50 tasks of
each Done column, more on request (WS-200)".

## Files

| Path                                                      | Change                                                             |
| --------------------------------------------------------- | ------------------------------------------------------------------ |
| `docs/work-tracks/WT-03-board-core.md`                    | modify: decision 11 and risk 5, first                              |
| `src/lib/schemas/tasks.ts`                                | modify: `order` on `taskListQuerySchema`, contract description     |
| `src/server/services/tasks.ts`                            | modify: `listTasks` reads in reverse; the cursor records its order |
| `src/server/services/tasks.integration.test.ts`           | modify: reverse pages, cursors                                     |
| `docs/api/openapi.json`                                   | regenerate (`pnpm openapi:generate`)                               |
| `src/components/board/api.ts`, `api.test.ts`              | modify: the three loads, `columnWindow`                            |
| `src/components/board/board-sync.ts`, its test            | modify: Done windows, their cursors, column reads by window        |
| `src/components/board/board-column.tsx`                   | modify: Show earlier tasks, the "50+" count                        |
| `src/components/board/board.test.tsx`                     | modify: the board's first load and the Done column                 |
| `src/components/board/test-data.ts`, `fake-board-port.ts` | modify: the new requests                                           |
| `src/lib/i18n/messages/board.ts`                          | modify: two keys, English and Portuguese                           |
| `tests/e2e/board.spec.ts` (or a new `board-done.spec.ts`) | modify/create: a project with 120 done tasks                       |

## Data model changes

None. A column's tasks in either direction are served by the existing unique index
`tasks_column_position_idx` on `(column_id, position)`; the implementation checks
`EXPLAIN` on a column of 1 000 tasks with `columnId` and `order=reverse`, records it, and
raises it with the owner if the plan sorts (an index is a migration, outside this spec).

## API contract

`GET /api/v1/projects/{projectId}/tasks`: new optional query `order` (`board` default,
`reverse`). A `400` with the field error `cursor` for a cursor read in the other order. `tasks:read`, as
today. Additive; no new version.

## Seams

- **The service** (`listTasks`, integration against PostgreSQL): reverse order, pages and
  cursors, with filters. Catches the SQL; misses the board.
- **`createBoardSync` with `fake-board-port`** (unit): which requests the board makes,
  what each Done column holds after loads, live events and column reads. Catches the
  window rules of section 6.
- **`Board` with a fake API** (unit): the button, the count and the focus.
- **e2e**: a real project with 120 done tasks shows 50 and the rest on request; a drag into
  Done stays where it was dropped after a reload.

## Test plan (written first, in this order)

| #   | Level       | Test                                                                                                                      | Covers criterion |
| --- | ----------- | ------------------------------------------------------------------------------------------------------------------------- | ---------------- |
| 1   | integration | `order=reverse&columnId=…&limit=2` lists a column's last two tasks, last first, and its cursor gives the two before       | 2                |
| 2   | integration | `order=reverse` keeps every filter, the sprint rule and the soft-delete rule of the board listing                         | 2                |
| 3   | integration | a cursor read in one order and sent with the other is a `400` with the field error `cursor`                               | 2                |
| 4   | unit        | the board loads non-Done columns with `category`, every page, and each Done column with one reverse page of 50            | 1                |
| 5   | unit        | a Done column with more shows its last 50 in board order, "50+", and Show earlier tasks loads the 50 before, above        | 1                |
| 6   | unit        | a task moved into Done appears at its end and no shown task disappears; an event for an unshown Done task changes nothing | 3                |
| 7   | unit        | a column read of a Done column with 120 shown reads 120 again, not 50 and not all                                         | 3                |
| 8   | unit        | a drag into Done above its first shown card sends `beforeId` of that card                                                 | 3                |
| 9   | e2e         | 120 done tasks: the board shows 50, Show earlier tasks shows the rest, and the board loads in 2 requests for tasks        | 1                |

## Risks and open questions

1. **How many first.** Recommend 50 (the API's default page). Alternative: 20, lighter,
   but a team that drags often inside Done pages more.
2. **The count.** Recommend "50+" from the cursor, with no API change. Alternative: a
   `taskCount` on each column in `GET /projects/{id}/columns`, which shows "50 of 812" at
   the cost of a second API change and a count query on every column read.
3. **"Recent" as board order.** Recommend it (section 2). Alternative: the time a task
   reached Done, which needs a stored `done_at` (a migration and a backfill from
   `task_events`) and shows Done in an order no one can drag. Choose it only if people
   reorder Done by hand often.
4. **Only Done.** A long To do column stays fully loaded; that is the backlog's job
   (WT-07). Recommend leaving it.
5. Risk: board-sync's column reads (WS-123) are the most delicate code on the board.
   Tests 6 to 8 are written against the existing fake port before the change.

## Deviations

- **The load is in parallel where it can be** (section 4). A Done column's window needs its
  id, so the columns and the open columns' tasks are read together, and each Done window
  starts as soon as the columns answer. The tasks are still read in 2 requests (test 9).
- **The count reads "50+ tasks"** ("50+ tarefas"), the existing "{count} tasks" with a
  `+`, so the header reads as before (section 5).
- **A column read that brings none of the tasks that asked for it is not applied** (section
  6). A task moved among a Done column's earlier tasks reads the window with one more, and
  that one more would be an earlier task no one asked for; while earlier tasks are left,
  such a read only takes the moved tasks out of other columns. A `task.updated` (which
  never moves a task) for a Done task the board does not load reads nothing at all. A
  column read of a Done column asks for no fewer than 50.
- **Show earlier tasks** keeps its cursor and its button when its answer is overtaken by a
  column read or a load, lands during a drag or a move, or fails: the person can ask again.
- **The port stops on a short page**, whatever its cursor says (the API never sends both).
- **Names.** The port's `allTasks` is `openTasks` and `listAllTasks` is gone (no other
  caller; `symdeck_get_board` reads the API itself). The board cursor carries `r: true` when
  read in reverse; a cursor without it is a board-order cursor, so cursors given out before
  stay valid. `TaskListQuery` keeps `order` optional for callers in the app.
- **Test sizes.** The `Board` tests (test 5) use a few cards per window: jsdom takes over 5 s
  to draw 50 sortable cards on a loaded machine. The 50 is counted at the `createBoardSync`
  and port seams and in the e2e test. `seedTasks` (e2e) takes a `category`.

## Implementation record

- **WT-03 first:** decision 11 and risk 5 changed in `5b6089c`, before any code.
- **Red, then green, by seam:** the service (tests 1 to 3, and the sprint rule in
  `task-sprints.integration.test.ts`): 3 failing, then `7acd2f4`. The port and
  `createBoardSync` (tests 4, 6 to 8, and 5's sync half): 86 failing (the renamed load),
  then `56a72ca`. `Board` (test 5): 3 failing, then `a398011`. e2e (test 9): `568d605`.
- **Existing tests changed:** the board's fake-API tests answer the load as two requests
  (`onBoardTasks` in `test-data.ts`), one count of task reads goes from 2 to 4 (two
  requests per load), the failed-move reload of a Done column reads its window, and
  `tasks.test.ts` expects the parsed query's `order: "board"`.
- **`EXPLAIN`** (`explain (analyze)` on the real query, 3 columns of 1 000 tasks each,
  `columnId` of Done, `limit=50`): **the plan sorts**, in both orders, as it did before this
  item. `Seq Scan on tasks t` (1 000 rows kept, 2 000 filtered), the sub-task aggregate per
  row, then `Sort … top-N heapsort` on `coalesce(c.position, '~') collate "C" desc,
t.position desc, t.id desc`. Reverse: 61 ms first page (cold), 35 ms after a cursor;
  board order: 39 ms. `tasks_column_position_idx` is not used in either direction, as the
  sort key is an expression on the joined column. Raised to the owner (follow-up 1); no
  index is added here (a migration, outside this spec).
- **Review** (`/code-review` against `main`, both axes). Standards: no hard violations.
  Fixed in `d05aeb4`: the button and its focus are in the column frame once, the open
  categories come from `columnCategorySchema`, `readTasks` says `windowed`. Kept: the
  hand-loosened `TaskListQuery` (callers in the app leave `order` out; `z.input` would
  loosen `limit` too); the schema test landing one commit after the field (the integration
  tests were red first). Spec: the sprint completion counts (section 7, the owner's
  decision, test "with sprints, a Done column loads whole"). Fixed in `d05aeb4`: Show
  earlier tasks dropped an answer only during a drag, not during a load, and moved the
  focus on a later change after a dropped click; its dropped and failed answers now have
  tests. Answered: two tasks moving at once, one to the end and one among the earlier
  tasks, can show one earlier task nobody asked for (the cursor stays right); with a filter
  the count reads "N+" of the matching tasks loaded, and "{shown} of {count} tasks match"
  counts the tasks loaded, as before for every column.
- **Quality gate** (on `4455ab8`, with `main` taken in, while three other sessions shared the
  machine and the test database): `pnpm check` passed. `pnpm test`: 4 089 passed, 100
  failed in 25 files, every failure a timeout, a deadlock or a dropped connection in tests
  this item does not touch; the 25 files run again passed but for 11, and those 11 passed
  alone (265 unit and UI tests; 172 integration tests, one file at a time). The e2e run:
  179 passed, 5 timed out (`accessibility`, `activity-language`, `links-flow`),
  and their 3 files passed alone (49 passed), WS-200's own e2e test included in the 179.
  Again on `8191197`, with `main` taken in a second time (WI-198 and WI-203; one e2e
  conflict, both tests kept; `openapi:generate` unchanged): `pnpm check` passed, `pnpm test`
  4 213 passed, `pnpm test:e2e` 186 passed, each in one run.

## Follow-ups

1. **For the owner: the board listing sorts every task of the column it reads** (`listTasks`,
   `src/server/services/tasks.ts`; the `EXPLAIN` above). Not new: the board order sorts the
   same way today. With `columnId`, ordering by `t.position, t.id` alone (one column, one
   column position) could use `tasks_column_position_idx` with no migration. Proposed: a
   small work-item that drops the column position from the sort key when one column is
   read, and checks the plan again.

From `/retro` on 2026-12-09, most severe first. None was run.

2. **Nothing says who reads the board's snapshot** (navigation; `BoardSnapshot.board`,
   `src/components/board/board-sync.ts`). This item changed what the board holds, and the
   spec's "who else reads the board" missed the sprint completion counts, which read it;
   only `/code-review` found them. Proposed: a comment on `BoardSnapshot.board` naming its
   readers (`completionCounts`, the filter's match count, the card menu's moves) and
   pointing to WT-03 decision 11.
3. **The full suite fails on timeouts while other sessions share the machine** (automated
   checks). One `pnpm test` here had 49 failures: 43 timeouts and others in files this item
   did not touch, all green alone. The e2e lock in the shared notes is a convention, not a
   tool. Proposed: a script that reruns a run's failed files alone and reports only what
   fails twice, and the e2e lock as a repo script that `pnpm test:e2e` takes.
4. **The `EXPLAIN` check took a scratch test** (tool economy). The SQL is built inside
   `listTasks`, so seeing its plan meant a throwaway integration test with a proxied
   `execute`. Proposed: an `explainingDb()` beside `recordingDb()`
   (`src/server/services/recording-db-testing.ts`) that keeps each query's plan, for any
   spec that asks for a plan.
5. **jsdom draws 50 sortable cards in over 5 s on a loaded machine** (coding standards,
   judgement). The `Board` tests first drew 50 cards a column and timed out. Proposed rule
   for `CODING_STANDARDS.md` (tests): a UI test draws the fewest items that show the
   behaviour; a count such as 50 is tested at the module that owns it.

From a second `/retro` on 2026-12-09, after the gate. None was run.

6. **Rerunning failed integration files together fails them again** (automated checks;
   refines 3). The final `pnpm test` failed 100 tests in 25 files; the 25 run again
   together still failed 11, on timeouts, deadlocks (`40P01`) and a dropped connection,
   and those passed one file at a time (`--no-file-parallelism`). The integration project's
   own 4 workers (`INTEGRATION_WORKERS`, `vitest.config.ts`) deadlock one another too.
   Proposed: the rerun script of 3 runs integration files with `--no-file-parallelism`.
7. **A deadlock in a test's clean-up fails the test** (automated checks). The deletes from
   `columns` and from `projects` deadlocked against other files' writes. Proposed:
   the integration clean-up (`vitest.integration.setup.ts` and its helpers) retries on
   `40P01`, or takes its table locks in one fixed order.
