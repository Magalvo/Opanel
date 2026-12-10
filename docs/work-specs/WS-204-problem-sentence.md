# WS-204 — A problem reads the same on every page

- Status: Done
- Work-item: WI-204
- Canonical docs: [0010 interface language](../canonical/0010-interface-language.md)
  (decisions 3, 6, 11 and 19), [0004 API conventions](../canonical/0004-api-conventions.md)
  (section 4, problem codes)

## Approach

Doc 0010 decision 11 says a failure on the page uses the catalog sentence for the problem
code. Today each page builds that map itself, as `Record<string, MessageKey>` or an `if`
chain: 41 `code === "…"` lines in `src/components`, read on `main` on 2026-12-10. The same
problem gets several keys (`board.projectArchived`, `epics.problem.projectArchived`,
`projects.archivedProblem`, `taskPage.problem.projectArchived`, all "The project is
archived."), and a code a page did not list silently falls back to its generic sentence.

This item adds one deep module, the **Problem sentence** (`GLOSSARY.md`), decided with the
owner on 2026-12-10:

1. **Sentence only.** The module turns a failure into the sentence to show. What a page
   does about it (close a dialog, call `onArchived`, re-read the project, put the error on
   a field) stays on the page.
2. **Every code has a default.** A new catalog area `problems.*` holds one sentence per
   Problem code, keyed `Record<ProblemCode, MessageKey>`, so a code added to
   `PROBLEM_CATALOGUE` fails typecheck until it has a sentence. It includes the codes a
   page rarely meets (`setup_token_not_configured`, `rate_limited`, `internal_error`).
   Two codes are not chosen by default: `internal_error` and `invalid_request` read the
   page's fallback (decision 5, Deviations); their sentences stay in the area.
3. **Per-call overrides.** A page passes a partial map of codes to its own keys where its
   wording differs, such as starting vs. deleting a sprint.
4. **One key per problem.** The duplicate keys are replaced by `problems.<code>` and
   deleted; the four `sprintRules.*` sentences become `problems.no_active_sprint`,
   `problems.subtask_follows_parent`, `problems.sprint_completed` and
   `problems.sprints_disabled`, and `sprint-rules.ts` is removed. Sprint sentences for
   states the client finds itself (`SUBTASK_STAYS`, `sprintManagementUnavailable`) stay.
5. **The page supplies the fallback.** With no problem code (the network failed, or the
   answer had no body), or with `internal_error` or `invalid_request` that the page names
   no sentence for, the page's own fallback sentence is shown: it names what the person
   was doing, which the module cannot know, and those two codes add nothing to it.
6. **No values in defaults.** A default sentence is complete on its own. A page that needs
   a value (live sync's conflict sentence with `{key}`, a sprint's `{name}`) overrides that
   code and passes the values.
7. **Out of scope:** field-level validation messages (`FIELD_ERROR_KEYS` in
   `task/details-section.tsx`), the sign-in notices (`sign-in-notice.ts`) and filter words:
   none of them is a Problem code's page sentence.
8. **Both languages in this item,** reusing today's European Portuguese wording where a
   sentence exists, so the catalog comparison (`translator.test.ts`) stays green.

The interface, roughly: `problemSentence(failure, t, { fallback, overrides?, values? })`
returning a string. The exact shape is settled test-first at the seam below.

## Files

| Path                                                                                                                                                                                           | Change                                     |
| ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------ |
| `src/lib/i18n/problem-sentence.ts`                                                                                                                                                             | create                                     |
| `src/lib/i18n/problem-sentence.test.ts`                                                                                                                                                        | create                                     |
| `src/lib/i18n/messages/problems.ts`                                                                                                                                                            | create (`problems.*`, en and pt-PT)        |
| `src/lib/i18n/messages/index.ts`, `src/lib/i18n/index.ts`                                                                                                                                      | modify (register the area, export)         |
| `src/lib/i18n/messages/sprint-rules.ts`                                                                                                                                                        | delete                                     |
| `src/lib/i18n/messages/board.ts`, `epics.ts`, `projects.ts`, `task-page.ts`, and each other area a page's problem key lived in                                                                 | modify (delete keys `problems.*` replaces) |
| `src/components/sprints/messages.ts`                                                                                                                                                           | modify (remove `sprintRuleSentence`)       |
| `src/components/sprints/sprint-backlog.tsx`, `sprint-dialog.tsx`, `complete-sprint-dialog.tsx`                                                                                                 | modify                                     |
| `src/components/projects/columns-section.tsx`, `labels-section.tsx`, `sprints-section.tsx`, `details-section.tsx`, `deleted-tasks-section.tsx`, `triage-section.tsx`, `new-project-dialog.tsx` | modify                                     |
| `src/components/task/task-detail.tsx`, `links-section.tsx`, `details-section.tsx` (conflict only)                                                                                              | modify                                     |
| `src/components/live-sync/live-sync.ts`                                                                                                                                                        | modify (`moveFailure`)                     |
| `src/components/agents/labels.ts`, `token-dialog.tsx`, `agent-form.tsx`                                                                                                                        | modify (remove `tokenFailureKey`)          |
| `src/components/board/new-task-dialog.tsx`, `epics/epics-page.tsx`, `epics/new-epic-dialog.tsx`, `labels/label-picker.tsx`, `people/people-page.tsx`, `teams/*.tsx`, `setup-form.tsx`          | modify                                     |
| `GLOSSARY.md`                                                                                                                                                                                  | modify (**Problem sentence**)              |
| `CHANGELOG.md`                                                                                                                                                                                 | modify (one line under Unreleased)         |

Which per-area keys are deleted is settled while moving each page: a key is deleted only
when it was a sentence for a Problem code and the default now says the same.

## Data model changes

None.

## API contract

None. The problem body is unchanged: `detail` stays English (doc 0010 decision 3).

## Seams

- **`problemSentence`** (in-process). The table test goes through it: every code resolves
  in both catalogs, an override wins, values reach an override, a non-problem failure and
  a `null` code give the fallback. Catches a missing or untranslated code. Misses whether
  a page calls it at all.
- **The pages' existing tests** (rendered with Testing Library). They assert visible text,
  so they stay; they change only where a sentence's wording changed. They catch a page
  that no longer shows a sentence or no longer reacts (closes, marks archived).
- **Typecheck.** `Record<ProblemCode, MessageKey>` and `MessageKey` catch a missing code
  and a deleted key still in use.

## Test plan (written first, in this order)

| #   | Level | Test                                                                                                                                       | Covers criterion |
| --- | ----- | ------------------------------------------------------------------------------------------------------------------------------------------ | ---------------- |
| 1   | unit  | `problem-sentence.test.ts`: every Problem code resolves to a non-key sentence in en and pt-PT                                              | 1                |
| 2   | unit  | same file: an override wins; values reach it; no code or a non-API failure gives the fallback                                              | 2                |
| 3   | unit  | page tests for board, epics, task page and project settings: an archived project reads `problems.project_archived`'s sentence              | 3                |
| 4   | unit  | `sprint-backlog`, `sprint-dialog` and `labels-section` tests: a code the page used to omit now shows its default, not the generic fallback | 2, 4             |
| 5   | unit  | existing page tests for dialogs closing and `onArchived` stay green unchanged                                                              | 5                |
| 6   | gate  | `pnpm check`, `pnpm test`, `pnpm test:e2e`                                                                                                 | 6                |

## Risks and open questions

- **Wording changes for some readers.** Where a page used a generic fallback for a code it
  did not list, it now shows that code's own sentence. This is the intent; e2e specs that
  assert the old generic text, if any, change with it and are listed under "Existing tests
  changed".
- **`version_conflict` has no good default.** What conflicted depends on the page. The
  default is general ("Someone changed this meanwhile. Reload to see their change."), and
  pages that name the thing (live sync, columns, labels, sprints) override it.
- **New Portuguese sentences** for the codes no page translated yet (about 20) are drafted
  here for the owner's reading in the pull request.

## Deviations

- **`internal_error` and `invalid_request` read the page's fallback** (owner, 2026-12-10,
  option A, asked before it was made). Built as written, their defaults replaced the
  pages' sentences in 7 existing tests: a failed board move said "Something went wrong on
  the server. Try again." instead of "Could not move OPA-2. The board was refreshed.", and
  a refused drop said "Check the fields" where there are none. Now `problemSentenceKey`
  gives the fallback for these two unless the page overrides them (the task page and the
  complete-sprint dialog do, for `invalid_request`). Their `problems.*` sentences stay, so
  the area is still exhaustive. Decisions 2 and 5 above are corrected.
- **The shape at the seam.** Two functions: `problemSentence(failure, t, options)` gives
  the string, and `problemSentenceKey(failure, options)` the catalog key, for pages that
  keep a key in state so an error already shown follows a switch of language (the sprint
  dialogs, agent and team forms, label picker). The defaults are `problems.${code}`, typed
  `MessageKey`; the area is `satisfies Record<\`problems.${ProblemCode}\`, string>` in both
  languages, which gives the typecheck guarantee of decision 2.
- **Not exported from `@/lib/i18n`.** Pages import `@/lib/i18n/problem-sentence`: the
  module needs `ApiFailure` from the browser's API client, and server code imports
  `@/lib/i18n`, which should not pull the client in. `src/lib/i18n/index.ts` is unchanged.
- **Status checks became codes.** Where a page tested `status === 404` for a sentence it
  now overrides `not_found` (live sync, the sprint backlog and dialog). Likewise the
  complete-sprint dialog overrides `invalid_request` and the task page `invalid_request`
  where both tested `status === 400`. A 404 or 400 with no problem body now reads the
  page's fallback; the API always sends one, so only a broken answer meets this. The
  complete-sprint dialog still re-reads its sprints on any 400 (a reaction, unchanged). The
  link dialog keeps its status check: any 403 stays in the dialog as "You cannot link to
  that task."
- **`sprint_completed` on a sprint** (review): its default speaks of a task (the sprint
  rule's sentence, decision 4), so starting and deleting a sprint override it with
  `sprints.failed.completed`, as the sprint dialog does.
- **Kept page keys** whose wording is not the default's (so not duplicates):
  `taskPage.problem.hasSubtasks`, `projects.settings.columns.notEmpty`,
  `projects.settings.columns.conflict`, `sprints.failed.completed`,
  `sprints.failed.startConflict`, `teams.add.inactive`, `signedOut.setup.tokenWrong` (a
  field validation sentence, decision 7).
- **Also moved:** `board.tsx` and `backlog.tsx` (their archived sentence and
  `SPRINT_NOT_ACTIVE` now read `problems.*`), and the `onFailure` props of the task page's
  sections and the epic dialogs take a fallback key instead of a sentence.

## Implementation record

- **Red:** `6a3d634` holds the module with its test (the test file failed to import before
  the module existed). The three WS-204 test 4 cases (sprint backlog start/delete, sprint
  edit, label addition with `forbidden`) failed on the old code before the move (3 failed);
  option A's two cases failed before `e93a93b` (2 failed).
- **Keys deleted (23):** `board.projectArchived`, `epics.problem.projectArchived`,
  `projects.archivedProblem`, `taskPage.problem.{projectArchived, accountInactive,
tooManySubtasks, linkExists, tooManyLinks}`, `taskPage.labels.tooMany`,
  `projects.settings.columns.lastDone`, `projects.settings.labels.{nameTaken, tooMany}`,
  `projects.new.keyTaken`, `agents.field.nameTaken`, `agents.token.{tooMany, disabled}`,
  `people.lastAdmin`, `teams.field.nameTaken`, `teams.page.inUse`,
  `sprints.{activeSprint, notPlanned, notActive}`, `signedOut.setup.busy`; and the four
  `sprintRules.*` with `sprint-rules.ts`.
- **Existing tests changed:**
  - `src/components/sprints/messages.test.ts`: the `sprintRuleSentence` cases now go
    through `problemSentence`, with the same sentences in both languages; "has nothing to
    say about any other failure" became "leaves any other failure to its own sentence".
  - `src/components/setup-form.test.tsx` "on any other 403, keeps the generic message"
    became "on any other 403, says its Problem sentence under the form": a `forbidden`
    reads "You are not allowed to do this." (risk 1, the intended change).
  - `src/components/projects/project-settings.test.tsx` "explains a refused addition"
    gained a `forbidden` case (test 4).
- **Test plan 3** needed no new test: the board, backlog, epics, task page and project
  settings tests already asserted "The project is archived." / "O projeto está
  arquivado.", the exact wording of `problems.project_archived`, and stay green unchanged
  after their keys were deleted, so they now check the one key.
- **Code review** (`/code-review` against `origin/main`): fixed `sprint_completed` on
  sprint start and delete (a task's sentence), restored the link dialog's 403 reaction,
  renamed `PAGE_FALLBACK_CODES`; recorded the 400 narrowing above. Answered, not changed:
  the two settings sections and two pages with the same `problemSentence` call or project
  re-read share a shape, not a rule, and stay inline; `problemSentence` is kept beside
  `problemSentenceKey` (Deviations).
- **Quality gate:** `fb88a37`: `pnpm check` and `pnpm test` passed; `test:e2e` was stopped
  to take in the review fixes and `main`. `c317754` (`main` taken in): `pnpm check` passed,
  `pnpm test` 4339/4339, `pnpm test:e2e` 189/190: `live-board.spec.ts` "a card moved in
  one browser moves in the other" missed its 2 s poll after a successful move (no refusal
  on that path); alone with `--repeat-each 3` the file passed 26/26.

## Follow-ups

- Pages outside this item's file list still show only their own sentence for any failure
  (`accept-form.tsx`, `people/invite-dialog.tsx`, `profile/profile-page.tsx`,
  `agents/agent-detail.tsx`, `task-list/task-list.tsx`, `projects/project-frame.tsx`,
  `sign-in-form.tsx`): moving them to
  `problemSentence` would show e.g. `forbidden` or `rate_limited` in words. Read, not run.
- Retro: a spec that changes which sentence a page shows should list, before approval,
  the existing tests whose sentence changes (a dry run of the defaults against the page
  tests). Here 8 surfaced only at the gate, and one needed an owner decision mid-build.
  Proposed for the work-spec template's Risks section. Not run.
- Retro: `live-board.spec.ts` "a card moved in one browser…" waits 2 s for the other
  browser's event; under a full gate run it missed once. A longer poll, or WI-199's gate
  lock, would make it reliable. Run: failed once in the gate, passed 3/3 alone.
