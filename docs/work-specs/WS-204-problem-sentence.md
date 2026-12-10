# WS-204 — A problem reads the same on every page

- Status: Approved (approved by the owner on 2026-12-10)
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
3. **Per-call overrides.** A page passes a partial map of codes to its own keys where its
   wording differs, such as starting vs. deleting a sprint.
4. **One key per problem.** The duplicate keys are replaced by `problems.<code>` and
   deleted; the four `sprintRules.*` sentences become `problems.no_active_sprint`,
   `problems.subtask_follows_parent`, `problems.sprint_completed` and
   `problems.sprints_disabled`, and `sprint-rules.ts` is removed. Sprint sentences for
   states the client finds itself (`SUBTASK_STAYS`, `sprintManagementUnavailable`) stay.
5. **The page supplies the fallback.** With no problem code (the network failed, or the
   answer had no body), the page's own fallback sentence is shown: it names what the
   person was doing, which the module cannot know.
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

## Implementation record

## Follow-ups
