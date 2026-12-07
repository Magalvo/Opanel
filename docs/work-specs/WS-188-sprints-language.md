# WS-188 — Sprints follow the interface language

- Status: Approved (within WT-22, by the implementing session on 2026-12-07)
- Work-item: [WI-188](../work-items/WI-188-sprints-language.md)
- Canonical docs: [0010 interface language](../canonical/0010-interface-language.md)

## Approach

WT-22's decisions stand. This item applies decision 7 to the sprint screens with the
mechanism WI-179 built (WS-179, "What later items reuse"): `useInterfaceLanguage()` in the
client components, one new area file, and `formatCalendarDate`. It follows WS-182's pattern
for pure helpers: a helper that builds a sentence takes an optional `t` (or language) and
speaks English without one, so the pure tests keep their English.

**What this item owns.** Every fixed sentence written in `src/components/sprints/`:

- the active sprint's header, its goal's "More"/"Less", its dates and days left, "no
  active sprint" and the stale-read notice (`sprint-header.tsx`), and its progress
  (`sprint-progress.tsx`);
- the sprint backlog (`sprint-backlog.tsx`): its sections, counts and points, empty
  states, buttons, a planned sprint's menu, the start and delete outcomes, the drag
  instructions and announcements;
- a row's "Move to" menu (`row-menu.tsx`) and the section names and positions it and the
  announcements use (`sections.ts`);
- the start and delete confirmations (`start-sprint-dialog.tsx`), the create and edit
  dialog (`sprint-dialog.tsx`), the completion dialog and its summary
  (`complete-sprint-dialog.tsx`), and the completed sprints (`completed-sprints.tsx`);
- the rest of `sprints/messages.ts`: `SPRINT_ACTIVE`, `SPRINT_NOT_PLANNED`,
  `SPRINT_NOT_ACTIVE`, `sprintManagementUnavailable` and `SUBTASK_STAYS`.
  `sprintRuleSentence` is WI-184's and does not change.

**`messages.ts` holds keys.** The four constants become catalog keys (`MessageKey`), which
their callers resolve with their own `t`: the backlog, the board (`board.tsx`, two lines)
and the project settings (`projects/sprints-section.tsx`, two lines), where "Complete the
active sprint first." and "You can no longer manage sprints." still show in English today.
`sprintManagementUnavailable(archived, t?)` and `dropRefusal(…, t?)` return the sentence in
`t`'s language, English without one, so their pure tests keep their English.

**What the sprint screens borrow.** Sentences that already exist with the same meaning are
reused, not copied: `board.projectArchived`, `board.retry`, `board.column.tasks` ("{count}
tasks"), `board.column.noMatch`, `board.column.add`, `board.sprint.complete`,
`board.menu.actions`, `.top`, `.bottom`, `.moveTo`, `board.drag.pickedUp`, `.over`,
`.inPlace`, `.moved`, `.cancelled`, `backlog.heading`, `backlog.drag.theTask`, and
`sprintRules.sprints_disabled` for the same problem code. Field help is WI-184's
(`FieldHelp`), already translated.

**Stored text stays stored** (decision 2). A sprint's name and goal, a task's key and
title, a column's name (the first column in "Start {sprint}?"): each is a value in a
sentence and never looked up. A new sprint's default name stays "Sprint N" in both
languages: it becomes stored text once saved, and the Portuguese word is "sprint".

**The catalog.** One area file, `messages/sprints.ts` (`sprints.*`), complete in both
languages, with one alphabetical line in each list of `messages/index.ts`. The Portuguese
follows the words already in the catalog: "sprint" (masculine: "ativo", "concluído",
"planeado"), "subtarefa", "tarefa-mãe", "Concluído", "backlog", "Eliminar", "Guardar",
"Editar", "Cancelar", "objetivo", "data de início", "data de fim", "trabalho por terminar".

**Counts are plurals** (decision 6): tasks, days left, days since the end, the tasks a
confirmation moves, the done, leaving and kept tasks of a completion, and points. A
sentence with a count, a name or a date is one sentence with named places.

**Numbers.** Points are written with `Intl.NumberFormat` in the page's language, as the
task page writes story points (WS-184 deviation 3): "2,5 pontos". `formatPoints` is
unchanged for the screens that are not this item's.

**Dates** (decision 9). `sprintDatesText(start, end, language)` writes both dates with
`formatCalendarDate`, the same day in every zone. `daysLeftText(end, today, t)` counts
calendar days as before; `today` still comes from `useToday()`, on the browser's zone. No
relative time is needed: "9 days left" and "Ended 2 days ago" are counts of calendar days,
not `Intl.RelativeTimeFormat`, so `relativeTime` (WI-185) is not touched.

`formatDueDate` (`task/due-date.ts`) is this item's. The sprint dates stop calling it.
Its one remaining caller is the activity (WI-185), so it becomes a thin English wrapper
over `formatCalendarDate("en", …)` with an optional language, which drops its second
`Intl` formatter. Its tests stay.

**Problem codes and field errors** (decision 7). Each failure the sprint screens map to a
sentence becomes a key. In the create and edit dialog, a `400` at a field shows the
catalog sentence for that field, never the wire's `message`: the name's length ("Use at
most 100 characters."), the goal's length ("2,000"), a date that is not a date, and an end
date before the start date (chosen from the values in the form, both valid dates with the
end first; otherwise "Enter a valid date."). An empty name is still caught before the
request.

**What a switch does to a message already shown.** As in WS-182, an announcement or a
status message written before a switch stays in its language until the next one replaces
it. Everything rendered from state follows at once. The dialogs keep a key in state for
their errors, so an error already shown follows a switch.

**Order.** Nothing that orders the sections, sprints or tasks reads the language.

## Files

| Path                                                                            | Change                           |
| ------------------------------------------------------------------------------- | -------------------------------- |
| `src/lib/i18n/messages/sprints.ts`, `messages/index.ts`                         | create; the area                 |
| `src/components/sprints/messages.ts`                                            | keys in place of sentences       |
| `src/components/sprints/dates.ts`, `dates.test.ts`                              | language and `t`; tests 1        |
| `src/components/sprints/sections.ts`, `sections.test.ts`                        | optional `t`; test 2             |
| `src/components/sprints/sprint-header.tsx`, `sprint-progress.tsx`               | the catalog                      |
| `src/components/sprints/sprint-backlog.tsx`, `row-menu.tsx`                     | the catalog                      |
| `src/components/sprints/start-sprint-dialog.tsx`, `completed-sprints.tsx`       | the catalog                      |
| `src/components/sprints/sprint-dialog.tsx`                                      | the catalog; field errors        |
| `src/components/sprints/complete-sprint-dialog.tsx`                             | the catalog; `completedText`'s t |
| `src/components/sprints/sprint-backlog.test.tsx`, `sprint-board.test.tsx`       | tests 3 to 6                     |
| `src/components/board/board.tsx`, `src/components/projects/sprints-section.tsx` | resolve the keys with `t`        |
| `src/components/projects/sprints-section.test.tsx`                              | test 7                           |
| `src/components/task/due-date.ts`                                               | over `formatCalendarDate`        |
| `tests/e2e/sprints-language.spec.ts`                                            | create (test 8)                  |
| `CHANGELOG.md`                                                                  | one line                         |

## Data model changes

None.

## API contract

None.

## Seams

WT-22's three seams, plus the component seam WS-179, WS-182 and WS-184 used.

1. **Catalog**: WS-179's tests cover the resolve and the formatters. This item adds
   sentences only.
2. **The caller's account**: untouched.
3. **The browser**: one journey where a Manager in Português opens the backlog and the
   board of a project with sprints. It catches the Portuguese chrome beside the stored
   sprint name and column name, and the document language. It does not check sentence by
   sentence.
4. **The components and helpers**, rendered with `InterfaceLanguageProvider` and the fake
   `fetch`, as the sprint tests already do. They catch each piece of fixed copy, the dates,
   the counts, the problem-code sentences and the field errors.

## Test plan (written first, in this order)

| #   | Level     | Test                                                                                                                                                                                                                         | Covers criterion |
| --- | --------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------- |
| 1   | unit      | `sprintDatesText` in `pt-PT` equals `formatCalendarDate("pt-PT", …)` twice, the same day; `daysLeftText` with a Portuguese `t`: "Faltam 9 dias", "Falta 1 dia", "Termina hoje", "Terminou há 5 dias"; English without one    | 3                |
| 2   | unit      | `rowMoves`, `positionText` and `sectionName` with a Portuguese `t`: "Mover para o topo", "Backlog", "Sprint ativo", "Sprint 5, posição 2 de 3"; English without one; the order of the moves the same in both                 | 1, 2, 4          |
| 3   | component | The sprint backlog in `pt-PT`: the active sprint's header ("Sprint ativo: Sprint 4", dates, progress, points), each planned section's counts, points and empty state, "Criar sprint", the stored names and the section order | 1, 2, 3, 4       |
| 4   | component | In `pt-PT`: the create dialog (labels, a `400` at each field shows the catalog sentence, never the wire's message), the start and delete confirmations, a start refused with `sprint_active`, the completed sprints          | 1                |
| 5   | component | The board in `pt-PT` with an active sprint: the header with days left; with none, "Nenhum sprint está ativo." and its link                                                                                                   | 1, 3             |
| 6   | component | The completion dialog in `pt-PT`: the counts, the destinations with the stored sprint names, and the summary once completed                                                                                                  | 1, 2             |
| 7   | component | The project settings in `pt-PT`: turning sprints off while one is active says "Conclua primeiro o sprint ativo."                                                                                                             | 1                |
| 8   | e2e       | A Manager in Português opens the backlog and the board of a project with an active sprint: the Portuguese chrome, the stored sprint and column names, `<html lang="pt-PT">`                                                  | 1, 2             |

Criterion 5, a missing Portuguese sentence showing the English one, is the translator's
(WS-179 test 1). This area has no gaps, so no test here exercises the fallback. The
existing English tests stay on English, the default; the one that asserted the wire's
field-error `message` now asserts the catalog's sentence, which is the same English text.

## Risks and open questions

- `board.tsx` and `projects/sprints-section.tsx` belong to finished items (WI-182, WI-186).
  This item changes only the lines that read `messages.ts`.
- WI-185 runs in parallel and calls `formatDueDate` from the activity. Its signature stays
  compatible (the language is optional), so either merge order works.

## Deviations

1. **"Its 1 task go…" becomes "Its 1 task goes…".** The start confirmation's English had
   one form for every count. As a catalog plural it gets a correct singular; the tests used
   only the plural.

## Implementation record

(Filled in as the work proceeds.)

## Follow-ups

(Filled in at the end.)
