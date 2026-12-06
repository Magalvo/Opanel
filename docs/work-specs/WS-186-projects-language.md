# WS-186 — Projects follow the interface language

- Status: Done (approved within WT-22 by the implementing session on 2026-12-06; done on
  2026-12-06)
- Work-item: [WI-186](../work-items/WI-186-projects-language.md)
- Canonical docs: [0010 interface language](../canonical/0010-interface-language.md),
  [0003 task management](../canonical/0003-task-management.md) (column names and categories)

## Approach

WT-22's decisions stand. This item applies decision 7 to the projects list and a project's
settings, with the mechanism WI-179 built (WS-179, "What later items reuse") and the
patterns of WS-182: `useInterfaceLanguage()` in the client components, `getTranslator()`
in `generateMetadata`, one new area file, and `formatTimestamp` for a timestamp. Nothing
new is invented.

**What this item owns.** Every fixed sentence written in `src/components/projects/`:

- the projects list and its "New project" dialog;
- the project frame: "All projects", its loading, missing and error copy, the "Archived"
  badge, and the tabs (Board, Backlog, List, Epics, Settings), which WS-182 left to this
  item;
- the settings page and its sections: details (with archive and unarchive), columns and
  the column dialog, sprints (the switch and its confirmation), labels and the label
  dialog, triage, deleted tasks;
- the page titles "Projects" and "Project settings" (`generateMetadata`).

**What it borrows and leaves.** `FieldHelp` (WI-184) and the sprint-rule sentences of
`src/components/sprints/messages.ts` that the sprints section shows ("Complete the active
sprint first.", "You can no longer manage sprints.") keep their English until their items
(WI-184, WI-188). A label chip shows the label's stored name.

**Stored text stays stored** (decision 2). A project's name and key, a column's name, a
label's name, a team's name, a task's key and title are values put into a sentence, never
looked up. The column table's category cell and the column dialog's category options come
from WI-182's `CATEGORY_KEYS`, so a column still called "To do" shows "To do" beside the
category "Por fazer". The "New project" dialog names the three columns a project starts
with by the names they are stored under ("To do", "In progress", "Done"), in both
languages: they are values of the sentence, not words of the catalog.

**Label colours.** The colour names become catalog words: `COLOUR_KEYS` in
`src/components/labels/colours.ts` replaces `COLOUR_NAMES`, whose only caller is the labels
section. The colour stored on a label (`red`) does not change.

**The catalog.** Two area files, each complete in both languages:

- `messages/projects.ts`: `projects.*` — the list (`projects.list.*`), the dialog
  (`projects.new.*`), the frame (`projects.frame.*`) and the settings
  (`projects.settings.*`, one prefix per section: `details`, `columns`, `sprints`,
  `labels`, `triage`, `deleted`).
- `messages/label-colours.ts`: `labelColour.*`, the ten colours.

`messages/index.ts` gains each in its alphabetical place.

**Sentences with a value are one sentence.** "Moved {name} up.", "Delete {name}?",
"{key} was archived.", "Could not restore {key}. Try again." each have their key; a
direction or an outcome is its own sentence, never a word put into another one. The
restore announcement has one sentence per place: the backlog, a named column, or "its
column" when the columns cannot be read; "It is no longer a sub-task." is a sentence of its
own after it.

**Failures by problem code** (decision 7). The columns' and the labels' code-to-sentence
maps hold catalog keys; the details, sprints, triage and deleted-tasks sections already
branch on the code (`project_archived`, `project_key_taken`, `version_conflict`,
`sprint_active`) and say a catalog sentence. A field error is the catalog's sentence for the
failed rule, as today, never the wire's `message` or `detail`. The triage section's
"a team you chose no longer exists" stays the sentence for any `400` with field errors.

**Dates.** A deleted task's time goes through `formatTimestamp(language, deletedAt)`: the
browser's zone, the words of the language. The existing test that built it with
`toLocaleString()` now expects `formatTimestamp("en", …)` (WT-22 testing decisions).

**Order.** Nothing that orders projects, columns, labels, teams or deleted tasks reads the
language.

**What a switch does to a message already shown.** As in WS-182: a status message already
announced stays in the language it was written in until the next one replaces it.

## Files

| Path                                                                | Change                                  |
| ------------------------------------------------------------------- | --------------------------------------- |
| `src/lib/i18n/messages/projects.ts`, `label-colours.ts`             | create                                  |
| `src/lib/i18n/messages/index.ts`                                    | the two areas                           |
| `src/components/labels/colours.ts`                                  | `COLOUR_KEYS` replaces `COLOUR_NAMES`   |
| `src/components/projects/*.tsx`                                     | the catalog                             |
| `src/components/projects/projects-page.test.tsx`                    | test 1                                  |
| `src/components/projects/project-frame.test.tsx`                    | test 2                                  |
| `src/components/projects/project-settings.test.tsx`                 | tests 3 to 6; the timestamp expectation |
| `src/components/projects/sprints-section.test.tsx`                  | test 7                                  |
| `src/app/(app)/projects/page.tsx`, `[projectKey]/settings/page.tsx` | `generateMetadata`                      |
| `src/app/(app)/projects/projects-metadata.test.ts`                  | create (test 8)                         |
| `tests/e2e/projects-language.spec.ts`                               | create (test 9)                         |
| `CHANGELOG.md`                                                      | one line                                |

## Data model changes

None.

## API contract

None.

## Seams

WT-22's three, plus the component seam WS-179 and WS-182 used.

1. **Catalog**: WS-179's tests cover the resolve and the formatters. This item adds
   sentences only; the key comparison is WI-190's.
2. **The caller's account**: untouched.
3. **The browser**: one journey, a Manager reading Português on the projects list and a
   project's settings. Catches the chrome in Portuguese while the project's name, the
   seeded column names and a label's name stay stored. Misses sentence by sentence.
4. **The components**, rendered inside `InterfaceLanguageProvider` with the fake `fetch`, as
   the projects tests already do. Catches each piece of fixed copy, the problem-code
   sentences, the field errors and the timestamp. Misses whether the server hands the
   provider the right language (WS-179's layout test).

## Test plan (written first, in this order)

| #   | Level     | Test                                                                                                                                                                                                                                 | Covers criterion |
| --- | --------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------- |
| 1   | component | The projects list in `pt-PT`: heading, views, table headers, empty states, load failure; project names and keys as stored. The "New project" dialog: its copy with the three stored column names, a field error, `project_key_taken` | 1, 2, 3, 4       |
| 2   | component | The frame in `pt-PT`: "All projects", the tabs, the "Archived" badge, the missing and error copy; the project's name as stored                                                                                                       | 1, 3             |
| 3   | component | Settings details in `pt-PT`: labels, Save, archive confirmation and announcement; `version_conflict` and `project_archived` say the catalog sentence, not the `detail`                                                               | 1, 4             |
| 4   | component | Settings columns in `pt-PT`: headers, a column "To do" with category "Por fazer", the move and edit buttons named with the stored name, the dialog's categories, `last_done_column` in Portuguese                                    | 1, 2, 4          |
| 5   | component | Settings labels in `pt-PT`: headers, colour words, the label name as stored, `label_name_taken` in the dialog in Portuguese                                                                                                          | 1, 3, 4          |
| 6   | component | Settings triage and deleted tasks in `pt-PT`: labels, "No team", the deleted time by `formatTimestamp("pt-PT", …)`, the restore announcement with the stored column name                                                             | 1, 3             |
| 7   | component | The sprints section in `pt-PT`: switch, confirmation and outcome                                                                                                                                                                     | 1                |
| 8   | unit      | The two pages' titles in each language                                                                                                                                                                                               | 1                |
| 9   | e2e       | A Manager in Português: the projects list and a new project's settings in Portuguese; the project's name, its columns "To do", "In progress", "Done" and a label's name as stored; `<html lang="pt-PT">`                             | 1, 2, 3          |

Criterion 5 (a missing Portuguese sentence shows English) is the translator's, covered by
WS-179's tests; this item's areas are complete in both languages.

## Risks and open questions

None for the owner. Wording follows WS-179 and WS-182: "Projetos", "projeto", "coluna",
"etiqueta", "Definições", "arquivado", "Tentar novamente", "Guardar", "triagem", "equipa".
"Backlog", "Sprint", "Frontend", "API" and "Backend" stay as the words Portuguese teams use.

Risks:

- WI-183 and WI-184 add their areas to `messages/index.ts` in parallel; a conflict there is
  a list of spread lines, resolved by keeping both.

## Deviations

1. **Sentences several sections share** sit under `projects.*` once rather than per section:
   `projects.retry`, `projects.loadMore`, `projects.cancel`, `projects.save`,
   `projects.delete`, `projects.actions`, `projects.field.*` (name, description, the name's
   two errors) and `projects.archivedProblem` (the sentence for `project_archived`).
   `projects.settings.conflict` is the details' and the sprints' shared conflict sentence.
2. **The new project's three columns** are put into `projects.new.startsWith` as literal
   values in the dialog: the names are a constant of the server's project service, which a
   client component cannot import. A comment beside them says why they are not catalog words.
3. **The e2e journey** (test 9) checks the page titles too, so test 8 is covered twice.

### Review (`/code-review` against `origin/main`, 2026-12-06)

Standards: no hard violation. Fixed: the views' and the triage fields' `label`, which now
hold catalog keys, are `labelKey`. Answered, not changed:

- `CATEGORY_LABELS` in `projects/categories.ts` has no importer left after this item, but
  the `*_LABELS` maps stay until WI-190 (the coordinator's instruction; a parallel branch may
  still import one). Follow-up below.
- The columns' and labels' problem-code maps, and `project_archived` said by four sections:
  each section owns the codes it meets, as before this item; one shared helper would be a
  refactor of its own.
- The restore announcement joins two whole sentences ("… was restored to To do. It is no
  longer a sub-task."), each a catalog sentence; doc 0010 decision 11 is about a value
  inside one sentence.
- The direction and archive ternaries choose between two keys at two places each; a map
  would not be shorter.

Spec: every criterion and the test plan are present. Fixed: test 3 now also covers
`version_conflict` in Portuguese; "subtarefa(s)", the spelling `board.ts` uses, replaces
"sub-tarefa(s)"; the deleted time's header reads "Eliminada em". Answered: "restaurada no
backlog" stays.

## Implementation record

- **Reproduced first:** nothing was broken; the item adds behaviour.
- **Red:** `3941863`, 14 tests failing for the missing copy (list 3, frame 2, settings 6
  plus the English timestamp test, sprints 1, titles 1). The e2e journey (test 9) was not
  run red.
- **Existing tests changed:** the deleted-tasks test expects `formatTimestamp("en", …)`
  instead of `toLocaleString()` (WT-22 testing decisions); the settings' and sprints'
  render helpers take a `language`.
- **Quality gate**, 2026-12-06, on `fa4941c` (`origin/main` `982d89e` merged in, docs only),
  with `DATABASE_URL` on `opanel_wi186_test`:
  - `pnpm check` passed (lint 535 s under load).
  - `pnpm test`: 3800 passed, 65 failed, all integration tests of server services and API
    routes this item does not touch (no file under `src/server` or `src/app/api` changes),
    on 5 s timeouts, dropped connections and deadlocks in cleanup while other worktrees ran
    their suites. Rerun alone, the 14 files gave 8, then 2 failures, each run different
    tests; `sprint-families.integration.test.ts` alone still timed out and then deadlocked
    in its own cleanup. Load, not this change (retro 3). Every component, unit and the
    titles' test passed.
  - `pnpm test:e2e` on `f65d5e3`: 171 passed, 5 failed: this item's journey, which
    looked for its project on the list's first page, already full of other journeys'
    projects (fixed: the list's chrome is checked there, the stored name in the project's
    header), and four tests of screens this item does not touch (two label-colour and one
    priority accessibility checks, the live board's archive message). The three spec files
    again: the five passed; three others failed (the avatars' two accessibility checks, the
    live board's move); those three alone: passed. Load and a shared e2e database, not this
    change.

## Follow-ups

- `CATEGORY_LABELS` in `src/components/projects/categories.ts` has no importer since this
  item (the filters keep a copy of their own). WI-190 deletes it with the other `*_LABELS`
  maps. Only read.
- The settings' sprints section still shows two sentences of
  `src/components/sprints/messages.ts` in English ("Complete the active sprint first.",
  "You can no longer manage sprints."): WI-188's. `FieldHelp` on these screens is WI-184's.
  Only read.

### From `/retro` (2026-12-06)

In order of severity. Each is a proposal for the coordinator's index, not done here.

1. **Coding standards: a Portuguese term list.** Parallel items choose their own spelling
   for shared words; this item first wrote "sub-tarefa" where `board.ts` has "subtarefa",
   caught only by the spec reviewer. A short pt-PT term list beside doc 0010 (subtarefa,
   etiqueta, equipa, Definições, Tentar novamente, the "Done" category as "Concluído"),
   checked by `/code-review`, would keep WI-183 to WI-189 consistent before WI-190's pass.
2. **Automated checks: unused exports.** ESLint does not report an export nobody imports
   (`CATEGORY_LABELS` here); only the reviewer saw it. A check for unused exports in
   `src/` would catch the `*_LABELS` maps for WI-190 mechanically.
3. **Automated checks: parallel test load.** Even with a database of its own, the full
   `pnpm test` run under parallel worktrees failed on timeouts and deadlocks (see the
   implementation record). WI-182's retro proposal (a database per worktree in
   `.env.test.local`) still stands; a lock that serialises `pnpm test:e2e` across
   worktrees would replace the by-hand port check in the briefs.
