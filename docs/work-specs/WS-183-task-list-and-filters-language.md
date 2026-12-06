# WS-183 — The task list and the filters follow the interface language

- Status: Done (approved within WT-22 by the implementing session on 2026-12-06; done on
  2026-12-06)
- Work-item: [WI-183](../work-items/WI-183-task-list-and-filters-language.md)
- Canonical docs: [0010 interface language](../canonical/0010-interface-language.md),
  [0003 task management](../canonical/0003-task-management.md) (column names and categories)

## Approach

WT-22's decisions stand. This item applies decision 7 to the list view and to the filter
bar, with the mechanism WI-179 built and WI-182 used (WS-179 "What later items reuse",
WS-182): `useInterfaceLanguage()` in the client components, `getTranslator()` in
`generateMetadata`, new area files under `src/lib/i18n/messages/`, `formatCalendarDate`,
`formatTimestamp` and `formatRelativeTime` for dates. Nothing new is invented.

**What this item owns.** Every fixed sentence written in `src/components/task-list/` (the
list view and its table) and in `src/components/filters/` (the filter bar, its menus and
chips, shared by the board, the backlog and the list), and the list page's title.

**What it borrows.** The type, priority and severity words are WI-182's `taskMeta.*`
through `TYPE_KEYS`, `PRIORITY_KEYS` and `SEVERITY_KEYS`; a category's words are
`category.*` through `CATEGORY_KEYS`. The list's due date is `DueDateText` (WI-181,
unchanged). The English `*_LABELS` maps stay for the screens that still use them; the
filters stop importing them, and `task-filter.ts` loses its own `CATEGORY_LABELS`.

**The chips.** `chipsOf(filter, names, language)` takes the interface language, English by
default, so its pure tests keep their English and the filter bar passes the page's language
(deviation 1). Each chip is one sentence with its value in a named place
(`filters.chip.type` = "Type: {value}"), so the Portuguese places the value itself. A
category chip reads the category's words (`category.*`): "Categoria da coluna: Por
fazer". A column chip reads the column's stored name, or "Backlog" from the catalog for
`columnId=backlog`. The due chips write the date with `formatCalendarDate` in the page's
language.

**The column chip on the board.** The filter bar today never hands `chipsOf` the column
names, so a board link with `columnId` reads "Column: an unknown column". The criterion
asks for the stored name, so `TaskFilterBar` gains an optional `columns` prop (id and
stored name) and the board passes its columns. That is one line in `board.tsx`
(WI-182's, done); the list and the backlog have no column filter.

**The list.** Its heading, buttons, status sentence (a plural on `count`), the loading,
error, empty and "more" copy, the table's caption, column headings and their "Sort by
{column}" names, "Unassigned", "(inactive)" and the "Backlog" status of a task with no
column come from `messages/task-list.ts`. The type and priority cells use the `*_KEYS`.
The "Updated" cell is `formatRelativeTime(language, updated, now)` with the title
`formatTimestamp(language, updated)`, in place of `relativeTime` and `toLocaleString()`
(`relativeTime` stays for the activity, WI-185). A `400` with refused fields keeps the
field names as the API names them (they are parameter names, not sentences) inside one
catalog sentence.

**Stored text stays stored** (decision 2, 15). Titles, keys, project names and keys, the
column name in the Status cell, sprint, team, label, epic and person names are inserted as
values, never looked up. A sprint's state in the Sprint menu is the app's own word and
comes from the catalog ("{name} (planned)").

**The catalog.** Two area files, both languages complete:

- `messages/filters.ts`: `filters.*` (the bar, its menus, its choices, the chips).
- `messages/task-list.ts`: `taskList.*` (the page title, the list and its table).

`messages/index.ts` gains each area in its alphabetical place in each list.

**Order.** Nothing that orders rows, menus or chips reads the language: the list's order is
the API's, the chips follow `FILTER_KEYS`, and the menus keep their option order.

## Files

| Path                                                            | Change                               |
| --------------------------------------------------------------- | ------------------------------------ |
| `src/lib/i18n/messages/filters.ts`, `task-list.ts`              | create                               |
| `src/lib/i18n/messages/index.ts`                                | the two areas                        |
| `src/components/filters/task-filter.ts`, `task-filter.test.ts`  | `chipsOf` takes the language; test 1 |
| `src/components/filters/task-filter-bar.tsx`, its test          | the catalog; test 2                  |
| `src/components/task-list/task-list.tsx`, `task-list-table.tsx` | the catalog; dates                   |
| `src/components/task-list/task-list.test.tsx`, table test       | tests 3 and 4                        |
| `src/components/board/board.tsx`, `board.test.tsx`              | `columns` to the bar; test 5         |
| `src/app/(app)/tasks/page.tsx`                                  | `generateMetadata`                   |
| `tests/e2e/task-list-language.spec.ts`                          | create (test 6)                      |
| `CHANGELOG.md`                                                  | one line                             |

## Data model changes

None.

## API contract

None.

## Seams

WT-22's three, plus the component seam WS-179 and WS-182 used.

1. **Catalog**: WS-179's tests cover resolve and the formatters. This item adds sentences.
2. **The caller's account**: untouched.
3. **The browser**: one journey, one Member in Português on the list view, filtered by a
   link. Catches the chrome, a category chip and the dates in Portuguese while the titles,
   the stored column name and the order stay as in English. Misses sentence by sentence.
4. **The components and `chipsOf`**, rendered with `InterfaceLanguageProvider` and the fake
   `fetch`, as the list's and the bar's tests already do. Catches each piece of fixed copy,
   the plural, the dates, and the chips. Misses whether the server hands the provider the
   right language (WS-179's layout test).

## Test plan (written first, in this order)

| #   | Level     | Test                                                                                                                                                                                                                                              | Covers criterion |
| --- | --------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------- |
| 1   | unit      | `chipsOf` in `pt-PT`: every chip in Portuguese; a category chip reads "Por fazer" while a column chip reads the stored "To do"; `columnId=backlog` reads "Backlog"; due chips via `formatCalendarDate("pt-PT", …)`; English unchanged without `t` | 2, 3             |
| 2   | component | The filter bar in `pt-PT`: search, menu names and choices (type, priority, severity, sprint states), "Clear filters", the ignored-link alert, chips; stored names as stored; menu option order as in English                                      | 1, 2, 4          |
| 3   | component | The list in `pt-PT`: heading, Refresh, the status plural, empty states, the load failure, "Load more"; row order as in English                                                                                                                    | 1, 4             |
| 4   | component | The table in `pt-PT`: caption, headings and sort names, type, priority, "Backlog" for no column, a stored column name as stored, "Unassigned"; "Updated" via `formatRelativeTime`/`formatTimestamp("pt-PT", …)`; due date words                   | 1, 2, 3          |
| 5   | component | The board with a `columnId` link: the chip names the stored column                                                                                                                                                                                | 2                |
| 6   | e2e       | A Member switched to Português opens the list with a `category` link: chrome and chip in Portuguese, the task titles and their order as for an English Member                                                                                     | 1, 2, 4          |

Criterion 5 (a missing Portuguese sentence shows the English one) is the translator's,
covered by WS-179's tests; this item ships both languages complete.

## Risks and open questions

None for the owner. The Portuguese wording follows WS-179 and WS-182 (formal register,
"Tente novamente", "Backlog" stays "Backlog").

Risks:

- `board.tsx` gains one prop (above). WI-182 is done; no running item touches the board.
- Parallel items add their areas to `messages/index.ts`; a conflict there is a list of
  spread lines, resolved by keeping both.

## Deviations

1. **`chipsOf` takes the language, not a bound `t`.** The due chips write their date with
   `formatCalendarDate(language, …)`, and the bound translator `T` does not carry its
   language. `chipsOf` builds one translator from the language per call.
2. **"Reporter" is "Relator"**, the word WI-184 uses for the task page's field, so the two
   screens agree.

### Review (`/code-review` against `origin/main`, 2026-12-06)

Standards: the one breach was deviation 1 not yet written here; written. Fixed: one
translator per `chipsOf` call instead of one per chip; `word` renamed `catalogWord`; the
list's failure comments sit on the functions they describe. Answered, not changed:

- `taskList.clear`, `taskList.unassigned`, `taskList.backlog` repeat `filters.*` sentences.
  Each area keeps its own screen's words (WS-179's one area per screen), so a later change
  to one screen's wording does not move the other's.
- The `none` / `me` / `active` choices of the menus and the chips' cascade predate this item;
  a table of sentinel words is a refactor of `task-filter.ts`, not this item's.
- `Failure = { fields } | null`: two cases, named by the comments; a tagged union adds
  nothing a reader needs here.

Spec: every criterion and the test plan are present; no scope creep. Fixed: this text
(deviation 1); "Atualizada" became "Última atualização", a noun like the other headings;
"Autor do relato" became "Relator" (deviation 2).

## Implementation record

- **Reproduced first:** nothing was broken; the item adds behaviour. The board's column
  chip read "an unknown column" for a `columnId` link, which test 5 shows failing first.
- **Red:** `72fea5a`, 11 tests failing (`chipsOf` 1, filter bar 2, list 6, table 1, board 1).
  The e2e journey (test 6) was not run red.
- **Existing tests changed:** none. English stays the default; the new tests sit beside the
  English ones.
- **Quality gate** (every run with `DATABASE_URL` on `opanel_wi183_test`):
  - On `0eeda04`: `pnpm check` passed. `pnpm test` failed 72 tests while the review's edits
    landed mid-run and other worktrees were testing; its log was cut to the tail, so it was
    run again rather than read.
  - On `8593fcf` (`main` at `982d89e` taken in): `pnpm check` passed. `pnpm test` 3765
    passed, 98 failed: 59 timeouts and 2 deadlocks in server integration tests and UI forms
    this item does not touch. The 20 failed files rerun alone: 719 passed, 10 failed
    (timeouts); those 6 files rerun alone again: 183 passed.
  - `pnpm test:e2e` on `8593fcf`: 170 passed, 6 failed (5 accessibility tests and the live
    board, 5 s timeouts). This item's journey passed. Rerun: the accessibility file and the
    live board on one worker, 47 and 12 passed.

## Follow-ups

- `relativeTime` (`activity-text.tsx`) and `formatDueDate` still have callers outside this
  item (activity, sprints' dates). WI-185 and WI-188 move them. Only read.
- The `*_LABELS` maps lose the filters as callers; WS-182's follow-up (WI-190 deletes them)
  stands. Only read.

### From `/retro` (2026-12-06)

In order of severity. Each is a proposal for the coordinator's index, not done here.

1. **Automated checks: the full suite under parallel load.** With a database of its own,
   `pnpm test` still failed 98 tests (timeouts) while other worktrees ran, and `pnpm
test:e2e` 6; every one passed rerun alone. Each item now spends a rerun cycle telling
   load from bugs by hand. A script that reruns the failed files once, alone, and reports
   both runs would make that routine and the record exact.
2. **Navigation: one word per field across screens.** "Reporter" got two Portuguese words
   in two parallel items ("Autor do relato" here, "Relator" in WI-184), caught only by
   review. A Portuguese column in `GLOSSARY.md`, or one shared area for task field names,
   would give parallel items one source.
3. **Navigation: what the bound `t` cannot do.** WS-183 first planned `chipsOf(…, t)` as
   `menuMoves` does, but a function that also formats a date needs the language, which `T`
   does not carry. One line in WS-179's "What later items reuse" saying so would save the
   deviation.
4. **Tool economy:** don't edit files while a background `pnpm test` runs, and write its
   whole output to a file rather than its tail: the first run here was spent.
