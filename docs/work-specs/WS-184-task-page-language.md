# WS-184 — The task page follows the interface language

- Status: Done (approved within WT-22 by the implementing session on 2026-12-06; done on
  2026-12-06)
- Work-item: [WI-184](../work-items/WI-184-task-page-language.md)
- Canonical docs: [0010 interface language](../canonical/0010-interface-language.md)

## Approach

WT-22's decisions stand. This item applies decision 7 to the task page and its dialog,
using the mechanism WI-179 built (WS-179, "What later items reuse"):
`useInterfaceLanguage()` in the client components, `getTranslator()` in
`generateMetadata`, one new area file, and `formatCalendarDate` / `formatTimestamp`. It
does not invent a new mechanism.

**What this item owns.** Every fixed sentence written in `src/components/task/`, apart
from the activity (`activity-section.tsx`, `activity-text.tsx`: WI-185):

- the page and the dialog (`task-detail.tsx`, `task-dialog.tsx`, the route's title);
- the fields (`details-section.tsx`), the parent (`parent-field.tsx`), the person
  (`person-field.tsx`), the sub-tasks, the links (`link-readings.ts` too), the bug section
  and its reports (`bug-labels.ts`);
- the labels picker (`labels/label-picker.tsx`), which only the task page renders.

**What the page borrows.** Priority, type and severity come from WI-182's `PRIORITY_KEYS`,
`TYPE_KEYS` and `SEVERITY_KEYS` (`taskMeta.*`). The due date uses `DueDateText`
(`dueDate.*`), which is already translated on main. This item changes neither. The English
`*_LABELS` maps stay for the screens that have not moved yet, and WI-190 deletes them.
`LAYER_LABELS` and `OUTCOME_LABELS` have no other caller, so they become `LAYER_KEYS` and
`OUTCOME_KEYS`.

**Stored text stays stored** (decision 2). The title, the description, the key, a column's,
team's, epic's, sprint's or label's name, a person's name, a report's title and evidence:
each is inserted as a value and never looked up. The column select lists the stored column
names, after "Backlog".

**The catalog.** One area file, `messages/task-page.ts` (`taskPage.*`), complete in both
languages, and its line in each list of `messages/index.ts`.

**Problem codes** (decision 7). `failed()` already maps each code to a sentence. Each of
those sentences becomes a catalog key: `project_archived`, `account_inactive`,
`has_subtasks`, `too_many_subtasks`, and a `400` without a code of its own. The "Add link"
dialog maps `link_exists`, `too_many_links` and a `403` the same way. The sprint rules'
sentences are `sprintRuleSentence` in `sprints/messages.ts`, which is WI-188's file (see
Risks).

**Field errors** (decision 7). A field error from the wire shows the catalog sentence for
its field, never the wire's `message`:

- In the form: `title` is the length sentence, and an empty title is caught before the
  request. Each of `description`, `severity`, `priority`, `dueDate`, `storyPoints` and
  `labelIds` has its own sentence. The story points sentence takes `{max}` and `{step}`,
  formatted with `Intl.NumberFormat` in the page's language ("999,5"). Any other path is
  "Check this field."
- `parentId` in "Set parent" is one sentence. The dialog only offers live tasks of the
  project that are not sub-tasks and not the task itself, so a refusal means the task
  changed meanwhile.
- `taskId` in "Add link" is one sentence, for the same reason.

**Dates.** The due date is `DueDateText`. Created, Updated, the time of a report and
"Reported … on {time}" use `formatTimestamp(language, at)` in place of
`toLocaleString()`. Overdue and "today" still come from `useToday()` and `isOverdue`, on
the browser's zone.

**The title.** The route's static `metadata` becomes `generateMetadata` with
`taskPage.title` ("Task" / "Tarefa"). The dialog's hidden title is `taskPage.dialogTitle`.

**What a switch does to a message already shown.** As in WS-182, a status message set
before the switch stays in the language it was written in until the next message
replaces it. Everything rendered from state follows at once.

**Order.** Nothing that orders the columns, sub-tasks, links or labels reads the language.
The label picker keeps its `localeCompare` without a locale argument.

## Shared components this item owns

The coordinator agreed on 2026-12-06 that this item translates the shared pieces the task
page renders (deviation 1). Each piece keeps one interface for every caller: English is the
default, call sites do not change, and pure tests keep their English, as `menuMoves` does in
WS-182. Each piece has its own catalogue area, apart from `taskPage`. WI-185, WI-187 and
WI-188 reuse these keys and do not translate the pieces again.

| Piece                                        | Area file                     | Keys                                                                  |
| -------------------------------------------- | ----------------------------- | --------------------------------------------------------------------- |
| `FieldHelp` and `field-help/texts.ts`        | `messages/field-help.ts`      | `fieldHelp.about`; `fieldHelp.<field>.name`, `fieldHelp.<field>.text` |
| `MarkdownEditor`                             | `messages/markdown-editor.ts` | `markdownEditor.write`, `.preview`, `.nothingToPreview`               |
| `AccountName`'s badge                        | `messages/account-name.ts`    | `accountName.agent`                                                   |
| `LabelChips`' list name                      | `messages/label-chips.ts`     | `labelChips.list`                                                     |
| `sprintRuleSentence` (`sprints/messages.ts`) | `messages/sprint-rules.ts`    | `sprintRules.<code>`, one per problem code of the sprint rules        |

- **`FieldHelp`.** `fieldHelpText(language, field)` resolves a field's name and text. The
  numbers in a rule are values taken from the constants the validation uses, and they are
  written in that language's number format. `FIELD_HELP` stays as the English source, so
  WS-151's tests keep their English. In Portuguese the token's expiry list is written into
  the sentence, because the agents' expiry labels are WI-189's.
- **`sprintRuleSentence(failure, t?)`** takes an optional translator and is English without
  one. Nothing else in `sprints/messages.ts` changes; the rest of that file is WI-188's. The
  task page passes its `t`, and the board's and backlog's live sync passes the page's `t`,
  so a refused move also reads in Portuguese there.

**Side effects on other screens.** Every help box becomes Portuguese for a reader in
Português: setup and the invitation (password), agents (role, scopes, projects, token name,
expiry), people (role), projects (key, category, use sprints, the triage and layer teams),
sprints (goal, dates, unfinished work), and the board's "Add task" dialog (type). This also
settles WS-180's follow-up on the password's help box, which said one item should move all
field help to the catalogue at once. The "Agent" badge follows the language on the agent's
page and in the activity, `LabelChips` on the board's cards, and `MarkdownEditor` in the
comments and the epics.

## Files

| Path                                                                                                                | Change                              |
| ------------------------------------------------------------------------------------------------------------------- | ----------------------------------- |
| `src/lib/i18n/messages/task-page.ts`, `messages/index.ts`                                                           | create; the area                    |
| `src/components/task/task-detail.tsx`, `task-dialog.tsx`                                                            | the catalog                         |
| `src/components/task/details-section.tsx`                                                                           | the catalog; `*_KEYS`; times        |
| `src/components/task/parent-field.tsx`, `person-field.tsx`                                                          | the catalog                         |
| `src/components/task/subtasks-section.tsx`, `links-section.tsx`                                                     | the catalog                         |
| `src/components/task/link-readings.ts`                                                                              | keys in place of labels             |
| `src/components/task/bug-labels.ts`, `bug-section.tsx`, `reports-section.tsx`                                       | keys; language in the helpers       |
| `src/components/labels/label-picker.tsx`                                                                            | the catalog                         |
| `src/components/field-help/field-help.tsx`, `texts.ts`, their tests                                                 | the catalog (test 9)                |
| `src/components/markdown-editor.tsx`, `account-name.tsx`, `labels/label-chip.tsx`, tests                            | the catalog (test 9)                |
| `src/components/sprints/messages.ts`, `messages.test.ts`; `live-sync/live-sync.ts`                                  | `sprintRuleSentence`'s `t` (test 9) |
| `src/lib/i18n/messages/field-help.ts`, `markdown-editor.ts`, `account-name.ts`, `label-chips.ts`, `sprint-rules.ts` | create                              |
| `src/app/(app)/projects/[projectKey]/tasks/[taskKey]/page.tsx`                                                      | `generateMetadata`                  |
| `src/components/task/task-detail.test.tsx`, `bug-labels.test.ts`                                                    | tests 1 to 6                        |
| `src/app/(app)/projects/[projectKey]/tasks/[taskKey]/page.integration.test.ts`                                      | test 7                              |
| `tests/e2e/task-page-language.spec.ts`                                                                              | create (test 8)                     |
| `CHANGELOG.md`                                                                                                      | one line                            |

## Data model changes

None.

## API contract

None.

## Seams

WT-22's three seams, plus the component seam that WS-179 and WS-182 used.

1. **Catalog**: WS-179's tests cover the resolve and the formatters. This item adds
   sentences only.
2. **The caller's account**: untouched. The title's integration test reads a stored
   `pt-PT` through `getTranslator()`.
3. **The browser**: one journey where a person in Português opens a task. It catches the
   Portuguese chrome beside the stored title, description and column name, and the
   document language. It does not check sentence by sentence.
4. **The components**, rendered with `InterfaceLanguageProvider` and the fake `fetch`, as
   the task page's tests already do. They catch each piece of fixed copy, the day and the
   words of the due date, the timestamps, the problem-code sentences and the field errors.
   They do not check whether the server hands the provider the right language (WS-179's
   layout test).

## Test plan (written first, in this order)

| #   | Level       | Test                                                                                                                                                                                                                                                                  | Covers criterion |
| --- | ----------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------- |
| 1   | component   | A read-only bug in `pt-PT`: every term and value, "none" in each field, the due date with `formatCalendarDate("pt-PT", …)`, Created and Updated with `formatTimestamp("pt-PT", …)`; the title, description, column, team and label as stored; the delete confirmation | 1, 2, 4          |
| 2   | component   | The form in `pt-PT`: labels, options, the column names as stored after "Backlog", Save; a move says "Movida para {column}" with the stored name                                                                                                                       | 1, 4             |
| 3   | component   | `account_inactive` shows the catalog sentence; a `400` with field errors shows each field's catalog sentence and "Alguns campos…", never the wire's `message`; the English field-error tests move to catalog sentences too                                            | 3                |
| 4   | component   | Sub-tasks, links, "Set parent" and the "Add link" dialog in `pt-PT`; a link refused at `taskId` shows the catalog sentence                                                                                                                                            | 1, 3             |
| 5   | unit, comp. | `reportedText` and `confidenceText` in both languages; a bug's reports in `pt-PT`, with the time from `formatTimestamp`                                                                                                                                               | 1, 2             |
| 6   | component   | Load failure and a missing task in `pt-PT`                                                                                                                                                                                                                            | 1                |
| 7   | integration | The route's title is "Task", then "Tarefa" once the account holds `pt-PT`                                                                                                                                                                                             | 1                |
| 8   | e2e         | A Member in Português opens a task: the Portuguese chrome, the stored title, description and column name, `<html lang="pt-PT">`                                                                                                                                       | 1, 2, 4          |
| 9   | unit, comp. | Each shared piece in `pt-PT`: the help button and box with Portuguese numbers, every field's Portuguese help under WS-151's rules, "Escrever" and "Pré-visualizar", "Agente", the list "Etiquetas", a sprint rule with a Portuguese `t` and in English without one    | 1                |

Criterion 5, a missing Portuguese sentence showing the English one, is the translator's
(WS-179 test 1). This area has no gaps, so no test here exercises the fallback.

## Risks and open questions

- **Shared components on the page.** They change other screens too. The section "Shared
  components this item owns" lists those screens, and deviation 1 records the decision.
- The Portuguese follows WS-179's and WS-182's register. "Tarefa-mãe" is the parent,
  "subtarefa" the sub-task, "ligação" a link, "etiqueta" a label, "relator" the reporter.
  WI-190's parity pass may revisit them.

## Deviations

1. **The shared pieces are this item's.** The approach first left `FieldHelp`,
   `MarkdownEditor`, `AccountName`, `LabelChips` and `sprintRuleSentence` open. The
   coordinator answered on 2026-12-06 that this item translates all of them. They are fixed
   copy the task page renders, so criterion 1 already covers them, and WS-182 had given
   `FieldHelp` to this item. The answer set the conditions in "Shared components this item
   owns". No schema change, no API change and no owner question.
2. **"Reported {count} times" is a plural** (`one`/`other`), as WT-22 decision 6 asks of a
   sentence with a count. "Reported once" stays its own sentence.
3. **The task page writes story points in the reader's number format**, with
   `Intl.NumberFormat`. Its read-only value and its field error then agree ("0,5" beside
   "999,5"). `formatPoints` in `task-meta.tsx` is unchanged, for the task list and the
   activity.
4. **The label picker, the two search dialogs and the person field keep a catalogue key in
   state**, not a sentence, so a failure already shown follows a switch of language. The
   status line keeps WS-182's rule (Approach).

### Review (`/code-review` against `origin/main`, 2026-12-06)

Standards: no breach of a documented rule. Fixed: `fieldErrorText` takes an
`InterfaceLanguage`. Answered, not changed:

- The parent dialog's `MessageKey | "" | null` keeps the shape it had before this item, as a
  sentence, `""` or `null`. Only the sentence became a key.
- The form's errors are keyed by the wire's `path`, a string, because any path may come
  back. An unknown path reads "Check this field.".
- The search dialogs of "Set parent" and "Add link" were already twins before this item.
  Merging them is a refactor outside it (follow-up).
- "Backlog" appears under two keys, as an option and as a sub-task's place. They are
  separate places in the page, and a translation may need them to differ.
- `removeName` falls back to the one `relates_to` reading, because `relates_to` reads the
  same both ways (WS-136).

Spec: every criterion and every test-plan row is present. Fixed: the plural (deviation 2),
the story points' number format (deviation 3), and two wordings ("Não foi possível
procurar", "Sem atribuição"). Answered: the description's limit stays written per language
("50,000", "50 000"), because no constant names it.

## Implementation record

- **Reproduced first:** nothing was broken; the item adds behaviour.
- **Red:** `ac482ca`, 21 tests failing (task page 16, `bug-labels` 4, the title's
  integration test 1). The shared pieces' tests (test 9) were run against the components of
  `ace7645` before their change and failed there. The output kept was cut at its first 20
  failures, all of them the Portuguese help texts, so the other pieces' red was not read
  one by one. The e2e journey (test 8) was not run red: it passed
  on its first run, after the code.
- **Existing tests changed** (all in `task-detail.test.tsx`, WT-22 decision 7 and testing
  decisions):
  - "explains a deactivated person and shows the page's sentence for a field error" (was
    "…shows field errors at their field"): "Use at most 200 characters." instead of the
    wire's "Too long.".
  - "shows the page's sentence for a due date error…" and "…for a story points error…": the
    catalog's sentences instead of the wire's messages.
  - "shows the page's sentence for the API's refusal in the dialog (test 4, WS-184)" (parent)
    and the `taskId` row of "shows a refusal in the dialog and keeps it open" (links): the
    catalog's sentences.
  - The reports' tests expect `formatTimestamp("en", …)` instead of `toLocaleString()`.
  - `renderTask` takes a `language` and waits for the activity only in English (WI-185 owns
    its name). `bug-labels.test.ts` calls the helpers with a language and reads the layer
    and outcome through `translate`.
- **Quality gate**, 2026-12-06 (`main` at `982d89e`, nothing to take in that touches these
  files):
  - On `4a9adf7`: `pnpm check` passed. `pnpm test` failed 46 tests in 12 files, timeouts
    and two deadlocks, while another worktree's e2e run held the machine. The 12 files rerun
    alone left 11 failures in three server service files this branch does not touch. The
    same file (`sprint-start-complete`) on a checkout of `origin/main` failed 13 of 18 at
    that moment (retro 2).
  - On `a116323`, with the machine quiet and `DATABASE_URL` on `opanel_wi184e_test`:
    `pnpm check` passed; `pnpm test` 3893 passed, 1 failed on a 5 s timeout
    (`scripts/docs-index.test.ts`), which passes alone; `pnpm test:e2e` 176 passed.

## Follow-ups

- The task page no longer reads `TYPE_LABELS`, `PRIORITY_LABELS` or `SEVERITY_LABELS`
  (WS-182's follow-up: WI-190 deletes them once no screen does).
- WI-189, when it translates the agents' expiry labels (`EXPIRY_OPTIONS`), gives the
  Portuguese `fieldHelp.tokenExpiry.text` the same `{expiries}` value the English has, so the
  help box cannot drift from the dialog.
- `formatPoints` is still `String(points)` on the task list and in the activity (WI-183,
  WI-185): "0.5" in Portuguese, where the task page now writes "0,5".
- The description's limit has no named constant (`taskDescriptionSchema` writes `50_000`).
  With one, `taskPage.fieldError.descriptionTooLong` could take it as a value.
- "Set parent" and "Add link" hold the same search dialog twice (search, debounce, results,
  "No task found"). One component would do.

### From `/retro` (2026-12-06)

In order of severity. Each is a proposal for the coordinator's index, not done here.

1. **Automated checks: a stopped test run leaves its databases held.** This item stopped a
   stale `pnpm test` run. Its workers kept their connections, and the next run's setup
   failed on `drop database "opanel_wi184_…_w3_test"` (`55006`, "4 other sessions using the
   database"). Moving to a new database name was the only way round it. The test setup
   could drop with `WITH (FORCE)` (PostgreSQL 13 and later), which ends those connections.
2. **Automated checks: integration tests deadlock after a timeout under load.** While
   another worktree ran its e2e journey, `sprint-start-complete`, `sprint-families` and
   `all-tasks` timed out at 5 s. Their cleanup (`delete from "columns"`, `"projects"`) then
   deadlocked (`40P01`) with the timed-out test's queries, which were still running. They
   pass when the machine is quiet. Parallel worktrees could take turns for `pnpm test` as
   they do for `pnpm test:e2e`: one lock, checked by the gate command.
3. **Tool economy: the gate ran on a tree that was still changing.** The first background
   `pnpm check` read `field-help.tsx` mid-edit and failed on import order, so the run was
   wasted. The gate could print the commit it ran on and refuse a dirty tree.
4. **Navigation: shared pieces across parallel items** (WS-182's retro 2, met again).
   `FieldHelp`, `MarkdownEditor`, `AccountName`, `LabelChips` and `sprintRuleSentence` took
   a round trip to the coordinator. WS-184's "Shared components this item owns" now names
   them. A track that splits screens across parallel items could carry that table from the
   start.
