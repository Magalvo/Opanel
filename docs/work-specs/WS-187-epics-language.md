# WS-187 — Epics follow the interface language

- Status: Approved (within WT-22)
- Work-item: [WI-187](../work-items/WI-187-epics-language.md)
- Canonical docs: [0010 interface language](../canonical/0010-interface-language.md)

## Approach

WT-22's decisions stand. This item applies decision 7 to the epics page, with the mechanism
WI-179 built (WS-179, "What later items reuse") and the patterns of WS-182: `useInterfaceLanguage()`
in the client components, `getTranslator()` in `generateMetadata`, one new area file, and
`formatCalendarDate` for a calendar date. Nothing new is invented.

**What this item owns.** Every fixed sentence written in `src/components/epics/` and the
route title in `src/app/(app)/projects/[projectKey]/epics/page.tsx`: the list (Show, the
table, empty states, loading and its failure, load more), the progress line, the epic
dialog (read and edit, close and reopen, the confirmation), and the "New epic" dialog.

**What it reuses and does not translate again.** `MarkdownEditor` (Write, Preview, the empty
preview) is WI-184's, in `messages/markdown-editor.ts`. This page passes it the description's
label from `epics.*`. `FieldHelp`, `AccountName`, `LabelChips` and `sprintRuleSentence` are
also WI-184's (WS-184, "Shared components this item owns"); the epics page does not render
the last three. `relativeTime` is WI-185's and `formatDueDate` is WI-188's; neither is called
here, and neither file changes. `formatPoints` in `task-meta.tsx` stays as it is. The progress
line formats its own numbers with `Intl.NumberFormat` in the page's language, so a half reads
"2,5" in Portuguese and "2.5" in English, without that shared helper changing.

**Stored text stays stored** (decision 2). An epic's title and its description are values put
into a sentence, or rendered as stored Markdown, never looked up.

**The catalog.** One area file, `messages/epics.ts` (`epics.*`), complete in both languages,
and one spread line in each list of `messages/index.ts`, in alphabetical order (`dueDate`,
then `epics`, then `fieldHelp`).

**Sentences with a value are one sentence.** "{title} was created.", "Close {title}?", and
the progress and confirmation counts each have their key. A count is a plural on `count`,
with the numbers the reader sees already formatted (`{done}`, `{total}`, `{shown}`), the same
shape as WS-182's filter count. "1 of its tasks is not done yet." and "3 of its tasks are not
done yet." are the two forms of one plural.

**Failures by problem code** (decision 7). `project_archived` and `version_conflict` say the
catalog sentence, never the API `detail`. A load, a load-more, a save or a create that has
no sentence of its own says the catalog fallback, also never `detail`. A field error is the
catalog sentence for that field, never the wire's `message`:

- `title` empty, caught before the request, is "Enter a title."; any other `title` error is
  "Use at most 200 characters."
- `description` is "Use at most 50,000 characters." ("50 000" in Portuguese).
- `startDate`, and a `targetDate` that is not the date-order rule, is "Enter a real date."
- `targetDate` when the wire's English message is the date-order rule ("may not be before")
  is "The target date cannot be before the start date." The message chooses the key; it is
  not shown. The client check uses that same sentence before any request.

**Dates** (decision 9). A start or target date shown in the table or the read-only dialog
goes through `formatCalendarDate(language, date)`: medium date, written in UTC, so the
calendar day does not move. An empty date stays "—". The form's date inputs keep
`YYYY-MM-DD`, which a date input requires. This page does not decide which day is today and
has no overdue, so the browser's time zone is untouched.

**The title.** The route's static `metadata` becomes `generateMetadata` with `epics.title`
("Epics" / "Épicos").

**Order.** The list stays the API's order. The Show options stay `open`, `closed`, `all`.

**What a switch does to a message already shown.** As in WS-182: a status message already
announced stays in the language it was written in until the next one replaces it. Field
errors are catalog keys, so an error still on screen follows the language. Labels, counts
and dates follow at once.

## Files

| Path                                                                 | Change             |
| -------------------------------------------------------------------- | ------------------ |
| `src/lib/i18n/messages/epics.ts`                                     | create             |
| `src/lib/i18n/messages/index.ts`                                     | the `epics` area   |
| `src/components/epics/epics-page.tsx`, `epic-dialog.tsx`             | the catalog; dates |
| `src/components/epics/epic-fields.tsx`, `new-epic-dialog.tsx`        | the catalog        |
| `src/components/epics/epic-progress.tsx`                             | the catalog        |
| `src/components/epics/epics-page.test.tsx`, `epic-progress.test.tsx` | tests 1 to 4       |
| `src/app/(app)/projects/[projectKey]/epics/page.tsx`                 | `generateMetadata` |
| `src/app/(app)/projects/[projectKey]/epics/page.integration.test.ts` | test 5             |
| `tests/e2e/epics-language.spec.ts`                                   | create (test 6)    |
| `CHANGELOG.md`                                                       | one line           |

## Data model changes

None.

## API contract

None.

## Seams

WT-22's three, plus the component seam WS-179 and WS-182 used. The owner agreed the three
on 2026-12-05; the component seam is the one the later screen items test at.

1. **Catalog**: WS-179's tests cover the resolve and the formatters. This item adds
   sentences only; the key comparison is WI-190's.
2. **The caller's account**: untouched, except the title's integration test reads a stored
   `pt-PT` through `getTranslator()`.
3. **The browser**: one journey, a Manager reading Português on a project's epics page.
   Catches the chrome in Portuguese, the stored title, the date's words, and the document
   language. Misses sentence by sentence.
4. **The components**, rendered inside `InterfaceLanguageProvider` with the fake `fetch`, as
   the epics tests already do. Catches each piece of fixed copy, the plurals, the date's
   words and day, the problem-code sentences and the field errors. Misses whether the server
   hands the provider the right language (WS-179's layout test).

## Test plan (written first, in this order)

| #   | Level       | Test                                                                                                                                                                                                                                                                                     | Covers criterion |
| --- | ----------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------- |
| 1   | component   | The list in `pt-PT`: Show, its options, the headers, the three empty states, loading, the load failure and Retry, load more's failure, the archived note. The title stays stored. The dates are `formatCalendarDate("pt-PT", …)`; the English list expects `formatCalendarDate("en", …)` | 1, 2, 3          |
| 2   | component   | Progress in `pt-PT`: "Sem tarefas", the tasks plural, the points sentence and "2,5 / 10,5 pontos", the unestimated plural. English stays "2 of 5 tasks done", "2.5 of 10.5 story points done", "2 not estimated"                                                                         | 1                |
| 3   | component   | "New epic" in `pt-PT`: the dialog's copy, the client checks, a wire `title` error shows "Use no máximo 200 carateres." and not "Too long." or the `detail`; "{title} foi criado." The English field-error test expects the catalog sentence, not the wire's message                      | 1, 2, 4          |
| 4   | component   | The epic dialog in `pt-PT`: labels, dates, "Escrever", save, the close confirmation with the stored title and the plural, read-only "Sem descrição". `version_conflict` and `project_archived` say the catalog sentence, not the `detail`                                                | 1, 2, 3, 4       |
| 5   | integration | The route's title is "Epics", then "Épicos" once the account holds `pt-PT`                                                                                                                                                                                                               | 1                |
| 6   | e2e         | A Manager in Português opens the epics page: Portuguese chrome, the stored title, the date from `formatCalendarDate("pt-PT", …)`, `<html lang="pt-PT">`                                                                                                                                  | 1, 2, 3          |

Criterion 5 (a missing Portuguese sentence shows English, never a key) is the translator's,
covered by WS-179. This area is complete in both languages, so no test here leaves a gap.

## Risks and open questions

None for the owner. Wording follows WS-179 and WS-182: "épico", "tarefa", "Guardar",
"Tentar novamente", "carateres", "Não foi possível". "Concluída" is the same word as the
category "Concluído", agreeing with "tarefa".

Risks:

- WI-185, WI-188 and WI-189 add their areas to `messages/index.ts` in parallel. A conflict
  there is one spread line per language, resolved by keeping both, in alphabetical order.

## Deviations

Added while implementing, empty until then.

## Implementation record

Added while implementing.

## Follow-ups

Added while implementing, empty until then.
