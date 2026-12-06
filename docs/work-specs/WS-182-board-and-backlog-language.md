# WS-182 — The board and the backlog follow the interface language

- Status: Done (approved within WT-22 by the implementing session on 2026-12-06; done on
  2026-12-06)
- Work-item: [WI-182](../work-items/WI-182-board-and-backlog-language.md)
- Canonical docs: [0010 interface language](../canonical/0010-interface-language.md),
  [0003 task management](../canonical/0003-task-management.md) (column names and categories)

## Approach

WT-22's decisions stand. This item applies decision 7 to the board and the backlog, with
the mechanism WI-179 built (WS-179, "What later items reuse"): `useInterfaceLanguage()` in
the client components, `getTranslator()` in `generateMetadata`, new area files under
`src/lib/i18n/messages/`, and `formatCalendarDate` for the due date. Nothing new is
invented.

**What this item owns.** Every fixed sentence written in `src/components/board/` and
`src/components/backlog/`: the board and its columns, the cards (shared by the backlog's
rows), a card's menu, the "Add task" dialog (also opened for a sub-task from the task page:
it is this directory's component), the backlog and its rows, the screen-reader
instructions and drag announcements, the status messages, the filter bar's count sentence
that the board and backlog pass in. Also the move-failure
sentences of `src/components/live-sync/live-sync.ts`, which only the board and the backlog
use.

**What the card borrows.** A card shows a priority, a type, a severity, a due date with its
overdue words, and story points. Their words are added to the catalog here, because the
card is the first screen to need them in both languages:

- `DueDateText`, `PriorityIcon` and `storyPointsName` in `src/components/task/task-meta.tsx`
  read the page's language themselves (`useInterfaceLanguage()`; `storyPointsName` becomes
  the hook-free `storyPointsName(t, points)`, its one caller is the card). Every screen
  that renders `DueDateText` or `PriorityIcon` (the home, the task list, the task page)
  follows the language from then on, which is what their items would do anyway; their
  English tests are unchanged, since English is the default.
- `TYPE_KEYS`, `PRIORITY_KEYS`, `SEVERITY_KEYS` and `CATEGORY_KEYS` map each value to its
  catalog key, beside the English `*_LABELS` maps, which stay for the screens that have not
  moved yet (filters, task page, activity, settings). The later items switch to the keys;
  WI-190, or the last of them, deletes the English maps.

**Not this item's.** Components imported from other areas keep their English until their
item: the sprint header, "no active sprint", the sprint backlog and the completion dialog
and the sprint-rule sentences (WI-188); the filter bar itself (WI-183); label chips (stored
names); field help (`FieldHelp`, WI-184); the project frame and its tabs (WI-186). The
sprint-specific button "Complete sprint", its load failure ("Could not load the sprint.")
and "{sprint} is no longer active." are written in `board.tsx` and are translated here.

**Stored text stays stored** (decision 2, 15). A column's name, a card's title, a task
key, a person's or a team's name, a sprint's name, a label: inserted as values into the
sentence, never looked up. A column's category badge comes from `CATEGORY_KEYS`, so a
column still titled "To do" shows "To do" beside the category "Por fazer". A card's menu
names the other columns by their stored names.

**The catalog.** Four area files, each with both languages complete:

- `messages/board.ts`: `board.*` (the board, its columns, the cards' own sentences, the
  card's menu, the "Add task" dialog `board.newTask.*`, and the move failures
  `board.moveFailed.*`).
- `messages/backlog.ts`: `backlog.*`, including its move failures.
- `messages/categories.ts`: `category.todo`, `category.in_progress`, `category.done`.
- `messages/task-meta.ts`: `taskMeta.*`: priority, type, severity, story
  points.

`messages/index.ts` gains each area in each list, in alphabetical places rather than at the
end, so a parallel branch appending its own area does not touch the same lines.

**Counts are plurals.** "1 task", "3 tasks", "2 of 5 tasks match.", "3 reports" become
catalog plurals on `count`. "position 2 of 5" is one sentence with `{index}` and `{total}`.

**Move failures.** `LivePage` gains an optional `t` (the bound translator); without it the
core speaks English, so the sync modules' tests stay as they are. `useLiveSync` sets it
from `useInterfaceLanguage()` with the other page handlers. `LiveCore` exposes `t()` so the
backlog's "moved to {column}" uses it too. The sentence for each noun is its own key, so
the Portuguese does not compose "o quadro" from a noun.

**Field errors** (decision 7). The "Add task" dialog's title error from the wire shows the
catalog sentence (empty, or "at most 200 characters" for anything else at `title`), never
the wire's `message`.

**Dates.** The due date goes through `formatCalendarDate(language, dueDate)`, the same day
everywhere; "today" and overdue still come from `useToday()` and `isOverdue`, on the
browser's zone (decision 9). `formatDueDate` stays for the screens that still call it.

**The backlog's title** stays the static `metadata` "Backlog": the word is the same in
both languages, so `generateMetadata` would change nothing a reader sees.

**Order.** Nothing that orders columns, cards or rows reads the language. The board's
assignee list in the filter keeps `localeCompare` without a locale argument, as today.

**What a switch does to a message already shown.** A status message set before the switch
stays in the language it was written in until the next message replaces it. Everything
rendered from state (labels, counts, dates, empty states) follows at once.

## Files

| Path                                                                       | Change                                |
| -------------------------------------------------------------------------- | ------------------------------------- |
| `src/lib/i18n/messages/board.ts`, `backlog.ts`                             | create                                |
| `src/lib/i18n/messages/categories.ts`, `task-meta.ts`                      | create                                |
| `src/lib/i18n/messages/index.ts`                                           | the four areas                        |
| `src/components/projects/categories.ts`                                    | `CATEGORY_KEYS`                       |
| `src/components/task/task-meta.tsx`, `task-meta.test.tsx`                  | the language; `PRIORITY_KEYS`; test 3 |
| `src/components/task/bug-labels.ts`                                        | `SEVERITY_KEYS`                       |
| `src/components/board/*.tsx`, `moves.ts`                                   | the catalog; `TYPE_KEYS`              |
| `src/components/board/board.test.tsx`, `task-card.test.tsx`                | tests 1 and 2                         |
| `src/components/backlog/backlog.tsx`, `backlog-row.tsx`, `backlog-sync.ts` | the catalog                           |
| `src/components/backlog/backlog.test.tsx`                                  | test 4                                |
| `src/components/live-sync/live-sync.ts`, `use-live-sync.ts`                | `t` on the page                       |
| `src/components/board/board-sync.test.ts`                                  | test 5                                |
| `tests/e2e/board-language.spec.ts`                                         | create (test 7)                       |
| `CHANGELOG.md`                                                             | one line                              |

## Data model changes

None.

## API contract

None.

## Seams

WT-22's three, plus the component seam WS-179 used.

1. **Catalog**: WS-179's tests already cover the resolve and the formatters. This item adds
   sentences only; the key comparison is WI-190's.
2. **The caller's account**: untouched.
3. **The browser**: one journey with two people on one board, one in Português. Catches the
   category label changing while the stored column name, the card titles and the order do
   not; the backlog the same. Misses sentence by sentence.
4. **The components**, rendered with `InterfaceLanguageProvider` and the fake `fetch`, as
   the board's and the backlog's tests already do. Catches each piece of fixed copy, the
   plurals, the due date's words and day, overdue on the browser's day, the announcements
   and the field error. Misses whether the server hands the provider the right language
   (WS-179's layout test).

## Test plan (written first, in this order)

| #   | Level     | Test                                                                                                                                                                                                                                                        | Covers criterion |
| --- | --------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------- |
| 1   | component | The board in `pt-PT`: column "To do" stays, its badge reads "Por fazer"; counts, "Add task", "No tasks", the filter's count, the loading and error copy, a menu move's announcement and the menu's items in Portuguese; column and card order as in English | 1, 2, 3, 5       |
| 2   | component | A card in `pt-PT`: type, priority, severity, reports, story points, sub-task readings; title, key, assignee and team as stored; the due date written with `formatCalendarDate("pt-PT", …)`, and overdue from the browser's today                            | 1, 3, 4          |
| 3   | component | `DueDateText` and `PriorityIcon` in `pt-PT`; English unchanged                                                                                                                                                                                              | 1, 4             |
| 4   | component | The backlog in `pt-PT`: heading, count, empty state, "Move to board" and its announcement with the stored column name, "Add task" dialog for the backlog; a wire field error shows the catalog sentence, in both languages                                  | 1, 3, 5          |
| 5   | unit      | The board's live sync with a Portuguese `t`: a failed move says so in Portuguese; without `t` it is English                                                                                                                                                 | 1                |
| 6   | e2e       | Two Members on one board, one switched to Português: same column names, card titles and order; the category badge and "Add task" differ; the backlog the same                                                                                               | 1, 2, 3, 5       |

## Risks and open questions

None for the owner. The Portuguese wording follows WS-179's register (formal "você"
implied, imperative "Tente novamente"). "Backlog" stays "Backlog" in Portuguese, the word
Portuguese teams use; "board" is "quadro"; a bug is "Erro", a story "História".

Risks:

- `DueDateText` and `PriorityIcon` change on screens other items own. Those items find
  them already done; WI-181 was told so while it runs in parallel.
- Parallel items add their areas to `messages/index.ts`; a conflict there is a list of
  spread lines, resolved by keeping both.

## Deviations

1. **The due date's words are WI-181's `dueDate.*`.** WI-181, built in parallel, changed
   `DueDateText` first (its home shows due dates) with `messages/due-date.ts`
   (`dueDate.due`, `dueDate.overdue`). This branch carries that file byte for byte and the
   same `DueDateText` lines, so the two branches merge as one; `taskMeta.*` has no due
   keys. The `messages/index.ts` lists and `task-meta.tsx`'s import line still conflict,
   resolved by keeping both sides and one `dueDate` line.
2. **The backlog reuses the board's shared sentences** (`board.retry`, `board.live`,
   `board.livePaused`, `board.column.*`, `board.drag.*`, `board.wasUnarchived`,
   `board.projectArchived`, `board.match`, `board.newTask.*`) rather than repeating them
   under `backlog.*`; `messages/backlog.ts` says so.
3. **The filter's count is a plural on the total** (`count`), with `{shown}` beside it:
   "1 of 1 task matches.", "3 of 5 tasks match.".
4. **`menuMoves` takes `t`, English by default**, so its pure tests keep their English.

### Review (`/code-review` against `origin/main`, 2026-12-06)

Standards: no breach of a documented rule beyond the then-missing changelog line, added.
Fixed: `taskMeta.priority` and `taskMeta.severity`, which were also key prefixes, are
`taskMeta.priorityLabel` and `taskMeta.severityLabel`; the core's English fallback is one
`pageT()`. Answered, not changed:

- The `*_LABELS` maps and their `*_KEYS` twins: WS-182 keeps the English maps for screens
  later items move (follow-up below).
- The backlog's use of `board.*` sentences: deviation 2. A neutral prefix would rename keys
  other items may already reuse; the comment in `backlog.ts` names the coupling.
- `formatPoints` still has callers (task list, task page, activity), so it stays.

Spec: every criterion and the test plan are present. Fixed: the filter's count was not a
plural (deviation 3); the changelog line; Portuguese wording: "{key} selecionada.",
"Mover para o fim", "A restabelecer a ligação…", "(conta inativa)" (neutral for any
person). Answered: "pontos de história" stays, the plain Portuguese for story points beside
"Tarefa" and "História"; WI-190's parity pass may revisit the whole catalogue's wording.

## Implementation record

- **Reproduced first:** nothing was broken; the item adds behaviour.
- **Red:** `7d901a1`, 17 tests failing (board 5, card 2, `task-meta` 2, backlog 4, board
  sync 4). The e2e journey (test 6) was not run red; its first run failed on its own data (above).
- **Existing tests changed:** `board.test.tsx` "shows the API's field errors at the field"
  became "shows the page's sentence for the API's field error, not the wire's message":
  it expects "Use at most 200 characters." instead of the wire's "Too long." (WT-22
  decision 7). The board's and backlog's render helpers take a `language`.
- **Quality gate**, 2026-12-06 (`main` at `3ba9c1d`, nothing to take in):
  - On `dd2c28d`: `pnpm check` passed. `pnpm test` failed 83 tests, all outside this
    item: it shared `opanel_test` with another worktree's run (deadlocks, timeouts; retro 1).
  - On `0d86426`, with `DATABASE_URL` on `opanel_wi182_test`: `pnpm check` passed;
    `pnpm test` 3797 passed, 2 failed on 5 s timeouts (`setup-form.test.tsx`, the move
    route's integration test), both passing alone (15 tests).
  - `pnpm test:e2e` on `0d86426`: 170 passed, 1 failed: this item's journey, whose data
    created the backlog's tasks without `columnId: null`, so they went to the board. Fixed
    in the test; the journey then passed alone (with the setup projects, 3 passed).

## Follow-ups

- Delete `TYPE_LABELS`, `PRIORITY_LABELS`, `SEVERITY_LABELS` and `CATEGORY_LABELS` once the
  filters (WI-183), the task page (WI-184), the activity (WI-185) and the settings
  (WI-186) use the `*_KEYS` maps. WI-190 checks none is left. Only read.
- A status message already shown stays in the language it was written in until the next
  one replaces it (Approach). Only read.

### From `/retro` (2026-12-06)

In order of severity. Each is a proposal for the coordinator's index, not done here.

1. **Automated checks: parallel worktrees share one test database.** Bootstrap writes the
   same `opanel_test` into every worktree's `.env.test.local`. While another worktree ran
   `pnpm test`, this item's first full run failed 83 tests (deadlocks while cleaning
   `columns` and `projects`, and timeouts) in code it never touched; a database of its own
   (`opanel_wi182_test`) brought it to 2 load timeouts. Bootstrap could name the database
   after the worktree.
2. **Navigation: shared vocabulary across parallel items.** `DueDateText`, the priority,
   type, severity and category words sit on screens of several WT-22 items at once; WI-181
   and this item both changed `DueDateText` the same day and settled it by message. A
   track that splits screens across parallel items could name, in the track, which item
   owns each shared component, as WS-182's "What the card borrows" now does for these.
3. **Tool economy:** `pnpm lint` took 8 to 15 minutes while other worktrees were testing;
   start the gate in the background at once (as WS-179's retro said).
