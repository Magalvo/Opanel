# WS-187 — Epics follow the interface language

- Status: Done (approved within WT-22 by the implementing session on 2026-12-07; done on 2026-12-07)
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

None.

### Review (`/code-review` against `origin/main`, 2026-12-07)

Standards: no hard violation. Answered, not changed:

- `dateText` in the dialog and `shownDate` on the page are the same two-line rule: an empty date stays "—", otherwise `formatCalendarDate`. The dialog already had its own helper. A shared module for that one expression is more than the duplication.
- The open/closed badge is a ternary of two keys, in the list and in the dialog. Show and the empty states are maps because each has three values. A status map copied into both files would repeat the same two lines.

Spec: no findings.

## Implementation record

- **Red:** the component tests were written first. The list still showed ISO dates (`2026-11-01` against `formatCalendarDate`). Progress still said "No tasks" and "2 of 5 tasks done". The dialog and the new-epic dialog still used English, and a wire field error still showed "Too long.". The route title test failed with `generateMetadata is not a function`. The e2e journey was not run red.
- **Existing tests changed:** the English list and the read-only dialog expect `formatCalendarDate("en", …)`. The English field-error test expects "Use at most 200 characters." The list's loading test holds the request until it has seen "Loading epics…", the same as the Portuguese list test: `findByText` then `toBeInTheDocument` races once the fetch resolves. The epics journey expects the target as `formatCalendarDate("en", "2026-12-24")` and the singular "1 of its tasks is not done yet." The language journey looks up `Mostrar` with `exact: true`, because the sidebar's Portuguese name also contains that word.
- **Green:** `epics-page.test.tsx` 44 passed, `epic-progress.test.tsx` 7 passed, the route integration test 7 passed (title "Epics", then "Épicos"). `docs-index.test.ts` passed alone (13).
- **Load, not this change:** with the integration file in the same run, the English loading test timed out at 5 s and passed alone in 1.7 s. `docs-index.test.ts` timed out at 5 s in that run and passed alone in 0.7 s. The full `pnpm test`, while WI-185 ran end-to-end and WI-188 ran its suite: 72 failed, 3348 passed. The failures were 5 s timeouts, deadlocks deleting rows, workers that never started (including `epics-page.test.tsx`), and setup-form input scrambled by the load. `pnpm check` passed (format 354 s, typecheck 518 s, lint 1103 s).
- **Took in `main`:** rebased onto `b3db98c` (WI-185), then onto `f8402fb` (WI-188). `messages/index.ts` keeps `activity`, `epics` and `sprints`, one spread each, in alphabetical order. The changelog keeps each Unreleased line, this item's first. `pnpm typecheck` passed on the second result, and the epics tests passed again (44 + 7 + 7). `docs-index` reports no problem; its 5 s timeout is the file read under load.
- **Quality gate**, 2026-12-07, databases on port 5433:
  - `pnpm check` passed (format 169 s, typecheck 184 s, lint 276 s).
  - `pnpm test`: 4027 passed, 2 failed, both 5 s timeouts (`docs-index.test.ts`, `agent-skills.test.ts`). The two files again: 27 passed in 3.5 s. Load.
  - `pnpm test:e2e`: 176 passed, 4 failed, none of them this item's screens (links-flow's 30 s budget, three sprint specs). Those files again: the sprint specs passed; links-flow failed once more on that budget and passed alone in 7.4 s. Load. This item's journey and the existing epics journey passed in that full run, after the assertion fixes above.

## Follow-ups

### From `/retro` (2026-12-07)

In order of severity. Each is a proposal for the coordinator's index, not done here.

1. **Automated checks: one quality gate at a time.** WI-186's retro already proposed a database per worktree and a lock that serialises `pnpm test:e2e`. This session's full `pnpm test` ran beside WI-185's end-to-end and WI-188's suite and is the record above: timeouts, deadlocks, and workers that did not start. Ports 20492 and then 20160 stayed taken, so this item's end-to-end waited. The proposal stands.
2. **Information access: Windows paths that contain parentheses.** `corepack.cmd` passes arguments through cmd.exe, and `src/app/(app)/…` is read as a block (`was unexpected at this time`). `pnpm check` is unaffected, because it puts no such path on the command line. Running one file goes through `node ./node_modules/vitest/vitest.mjs` or `node ./node_modules/prettier/bin/prettier.cjs`, with the path in PowerShell single quotes. A line in the contributor environment (canonical doc 0009) would say that before the first failed command.
3. **Navigation: transient loading copy.** A test that does `findByText` of a loading sentence and then `toBeInTheDocument` races once the fetch resolves. Hold the request (`hold` in `src/components/fake-api.ts`) until the assertion. The Portuguese list test failed that way; the English one now holds too. A sentence next to WT-22's testing seams would tell the next screen item.
