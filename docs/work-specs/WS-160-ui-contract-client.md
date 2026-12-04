# WS-160 — The rest of the web UI on the contract client

- Status: Done (approved within WT-17; done on 2026-12-04)
- Work-item: [WI-160](../work-items/WI-160-ui-contract-client.md)
- Canonical docs: [0004](../canonical/0004-api-conventions.md) sections 4 to 6

## Approach

WT-17 decisions 1 to 10 apply as written, on the contract client WI-159 built
(`callApi`, `everyPage`, `conflictCurrent` and `pathOf`, WS-159). This spec settles what
the track leaves to this item.

**What a client function is now.** A web UI client function stays only when it adds a rule
the contract does not hold (decision 7): it combines calls, reshapes the answer, or fixes
a query that several callers share. Every other one is deleted and its callers call
`callApi` or `everyPage` with the contract:

| Module           | Stays (and why)                                                                        |
| ---------------- | -------------------------------------------------------------------------------------- |
| `agents/api.ts`  | `listAllProjects`: two lists, active then archived, each marked                        |
| `board/api.ts`   | `listAllTasks`, `listColumnTasks` (WS-159: every page, duplicates removed)             |
| `sprints/api.ts` | `boardHasTasks` (one task's page read as a yes or no); `listOpenSprints` (two callers) |
| `task/api.ts`    | `listActivity` (two callers, one page size); `searchParents`, `searchTasks` (WS-135/6) |
| `teams/api.ts`   | `searchPeople`: the people search's size, for the team and task pages                  |
| every other one  | deleted: `list*`, `get*`, `create*`, `update*`, `delete*` and the every-page loads     |

A paged list that one screen reads a page at a time (agents, people, teams, projects,
epics, deleted tasks, the list across projects) keeps its page size in that screen, with a
local function that calls `callApi` with the contract, so every screen asks the pages it
asked before. The every-page loads (`listAllBacklog`, `listCompletedSprints`,
`listAllSprints`, `listSprints`, `listOpenEpics`, `listAllTeams`, `listOpenProjects` and the
task module's own `everyPage`) become `everyPage` with the contract and its query. The
modules left with no call go: `backlog/api.ts`, `epics/api.ts`, `people/api.ts` and
`task-list/api.ts`; `labels/api.ts` and `projects/api.ts` held constants too, which move to
`labels/colours.ts` (`COLOUR_NAMES`) and `projects/categories.ts` (`CATEGORY_LABELS`).

**The hand-written `fetch` calls.** The sign-in, setup and accept forms, the profile's
two forms and the account menu call `callApi` with `signInContract`, `setupContract`,
`acceptLinkContract`, `updateMeContract`, `changePasswordContract`, `meContract` and
`signOutContract`. They branch on `ApiFailure`'s `status` and `code` as they branched on the
response, and a network error is caught as before. Two of them read the `Retry-After`
header: `ApiFailure` gains `retryAfter` (the header's text, else `null`), read by the
browser adapter from the response. The setup form's `invalid_setup_token` is
`failure.code`, no longer a `problemSchema` parse of its own.

**The project's event stream.** `use-project-events.ts` opens
`pathOf(projectEventsContract, { projectId })`, the one call that cannot use `fetch`
(`EventSource`, WS-159).

**The filter.** `filterQuery(filter)` (a hand-written `&…` string) becomes
`filterParams(filter)`: the filter as a query object, its keys in `FILTER_KEYS` order, one
value as itself and several as a list, which the client sends as repeated parameters
(decision 6). These are the forms `readFilter` already checked with each parameter's own
API schema (WS-120), so the object is typed as the list queries' input (`FilterQuery`). The board's and the
backlog's filtered loads (`use-task-filter.ts`) and the list across projects use it.
`writeFilter`, the page's own URL, is unchanged.

**Version conflicts.** The three hand-written parsers (`currentOf` of the task page and of
the epic dialog, and the project details' inline parse) are deleted. Each conflict reads
`conflictCurrent(contract, failure)` with the contract it called: the task page with
`updateTaskContract` or `moveTaskContract`, the parent field with `updateTaskContract`,
the epic dialog with `updateEpicContract`, the project details with
`updateProjectContract`, the sprints setting with `updateProjectContract`, the triage
settings with `updateTriageContract`, and the sprint dialog with `updateSprintContract`.
The columns and labels settings reload on a conflict and keep doing so.

**The old helpers go** (WI-159 follow-up). With no caller left, `call`, `callNoContent`,
`failureOf` and `jsonBody` are deleted from `src/lib/api-client.ts`, and `ApiFailure`'s
constructor takes one object, `{ status, code?, errors?, body?, current?, contract?,
retryAfter? }`; the properties keep their names and types.

**The guard and the standard.** Every web UI file leaves the guard's allow-list
(`hand-written-paths.test.ts`), which then holds only the MCP files of WI-161.
`CODING_STANDARDS.md`'s "Layering" gains: the web UI and the MCP server call `/api/v1`
only through the contract client (`callApi`, `everyPage`, the MCP adapter), never by a
path of their own; `pathOf` only where `fetch` cannot be used (an `EventSource`).

## Files

| Path                                                                    | Change                                 |
| ----------------------------------------------------------------------- | -------------------------------------- |
| `src/lib/api-client.ts`                                                 | modify: old helpers out, `ApiFailure`  |
| `src/lib/contract-client/browser.test.ts`                               | modify: `retryAfter`, the constructor  |
| `src/lib/contract-client/hand-written-paths.test.ts`                    | modify: the web UI leaves the list     |
| `src/components/*/api.ts`                                               | modify or delete (table above)         |
| `src/components/labels/colours.ts`, `projects/categories.ts`            | create (moved constants)               |
| the components and hooks that called them                               | modify                                 |
| `src/components/{accept,setup,sign-in}-form.tsx`                        | modify                                 |
| `src/components/profile/profile-page.tsx`, `app-shell/account-menu.tsx` | modify                                 |
| `src/components/filters/task-filter.ts`, `use-task-filter.ts`           | modify: `filterParams`                 |
| `src/hooks/use-project-events.ts`                                       | modify: `pathOf`                       |
| component tests                                                         | modify: keys and fixtures (Deviations) |
| `CODING_STANDARDS.md`, `CHANGELOG.md`                                   | modify                                 |

## Data model changes

None.

## API contract

None. No operation, schema or response changes.

## Seams

From the track's testing decisions:

- **The browser adapter, at `fetch`.** `browser.test.ts` with the shared fake: catches
  `retryAfter` and the object constructor.
- **Web UI components, at `fetch`.** The existing component tests already fake `fetch`
  through `fake-api.ts` (no component test mocks a feature client module, so criterion 5
  holds as it stands); they stay unchanged except where a request's text changes on the
  wire without changing its meaning (a space sent as `%20` rather than `+`). Catches each
  screen's behaviour on real answers and failures, conflicts included. Misses whether the
  server agrees, which the end-to-end suite covers.
- **Guard.** The allow-list without the web UI: any `/api/v1` literal left in the web UI
  fails.
- **End to end.** The Playwright suite, unchanged.

## Test plan (written first, in this order)

| #   | Level | Test                                                                                  | Covers criterion |
| --- | ----- | ------------------------------------------------------------------------------------- | ---------------- |
| 1   | unit  | guard: the allow-list holds no web UI file, so every web UI path literal fails        | 1                |
| 2   | unit  | browser: `ApiFailure` takes one object; a failure keeps `Retry-After` as `retryAfter` | 1, 3             |
| 3   | unit  | filter: `filterParams` answers the filter's lists in `FILTER_KEYS` order              | 1                |
| 4   | ui    | the existing conflict tests of the task page, epic dialog and project details         | 3                |
| 5   | ui    | every existing component test on the contract client (changes: Deviations)            | 2, 4, 5          |
| 6   | e2e   | the Playwright suite, unchanged                                                       | 7                |

Criterion 2 (no pass-through function) and criterion 6 (`CODING_STANDARDS.md`) are checked
at review; criterion 4 by `pnpm typecheck`, since `ApiFailure.code` is `ProblemCode | null`.

## Risks and open questions

- **A success whose body does not match its schema** was taken as a success by the
  hand-written forms (they read `response.status` only); it is now an `ApiFailure` with
  code `null`, which each form shows as its general error. The server always answers its
  schema; a component test whose fixture does not match the schema is corrected to it.
- **A query's text changes where the old code used `URLSearchParams`** (the task search,
  removing a link, the filter): a space is `%20`, not `+`. Both mean a space to the server.

## Deviations

- **Four every-page loads ask `limit=100`, not `limit=50`.** `listAllTeams` and
  `listOpenProjects` read every page 50 at a time; as `everyPage` they read 100 at a time,
  the largest page (WT-17 decision 5). The screens show the same lists. Four test keys
  change from `limit=50` to `limit=100`: `TEAMS` in `project-settings.test.tsx` and
  `task-detail.test.tsx`, the team list in `task-filter-bar.test.tsx`, and `PROJECTS` in
  `task-list/test-data.ts`.
- **Success fixtures corrected to their contract.** The hand-written forms took any `2xx`
  as a success; through `callApi` a success must match its schema (WS-159). Five tests
  answered a body the server never sends (`{ id: "x" }`, an empty body, `{}`); they now
  answer one that matches: `CREATED` in `setup-form.test.tsx`, `ACCEPTED` in
  `accept-form.test.tsx`, `SIGNED_IN` in `sign-in-form.test.tsx`, `ME` in
  `profile-page.test.tsx`. What each test checks is unchanged.
- **Two existing tests changed for the new interface.** `sprints/messages.test.ts` builds
  `ApiFailure` from one object; `task-filter.test.ts` checks `filterParams` in place of
  `filterQuery`.
- **No component test mocked a feature client module.** Criterion 5 held before this item:
  every component test already faked `fetch` through `fake-api.ts` or its own `fetch` mock.
- **No `+` key changed.** No component test searches with a space, so the `%20` of the
  contract client changed no key (Risks).
- **The parent field lost its `currentOf` prop**: it reads `conflictCurrent` with
  `updateTaskContract` itself, as the details section does.
- **Six parsers, not three.** The spec named the three parsers the work-item counts, and
  said the sprints setting, the triage settings and the sprint dialog reload on a conflict.
  They did not: each parsed `current` by hand too (found by `/code-review`). They read
  `conflictCurrent` now, and the approach above says so.
- **Only a version conflict carries `current` now.** The task page's hand-written parser
  read `current` from any failure; `conflictCurrent` answers it only for `version_conflict`,
  the one problem that carries it (canonical doc 0004 section 6).

## Implementation record

- **Reproduced first:** nothing was broken. The guard listed the 17 web UI files that still
  held a path.
- **Red:** `fffa638`, 4 failing: the guard (17 web UI files hold `/api/v1`), `retryAfter`,
  the object constructor, and `filterParams`.
- **Green:** `64ae30e`, every screen on the contract client.
- **Existing tests changed:** see Deviations (four keys, four fixtures, two interface
  changes).
- **Code review** (`/code-review` against `origin/main` `93a350f`, fetched). Standards: no
  breach of a documented standard; six judgement calls. Fixed: the triage section read its
  settings and the teams twice the same way (now `readTriageAndTeams`); `linkToken` in the
  accept form explains why it exists. Answered: `waitMessage` repeated in three forms, and
  their shared status cascade, predate this item (follow-up); each screen keeps its own
  `PAGE_SIZE`, the page that screen asked before; the `as FilterQuery` cast stands on
  `readFilter`'s check (approach). Spec: three more hand-written conflict parsers
  (Deviations), and two files with code above an import; both fixed.
- **Quality gate** on `64ae30e`: `pnpm check` passes; `pnpm test` 3527 passed, 3 timed out
  under load (`routes.test.ts`, `docs-index.test.ts`, a profile test), all passing again
  alone.
- **Quality gate** on `a3240c0` (the final code, with these statuses), on top of
  `origin/main` `93a350f`: `pnpm check` passes; `pnpm test` 3529 passed, 1 timed out under
  load (`event-stream.integration.test.ts`, the server's, untouched here), passing alone
  (12 passed); `pnpm test:e2e` 163 passed (7.6 min), run alone.

## Follow-ups

From the work, the review and `/retro`, most severe first:

1. **Retro: a guard against hand-written conflict parsers.** The track counted four parsers
   and the spec three; six existed, and only the spec review found the other three. A check
   in `hand-written-paths.test.ts`'s style could fail on `failure.body` read outside
   `src/lib/api-client.ts` in the web UI, so `conflictCurrent` stays the one way to read a
   conflict's `current`. Mechanical, so a test, not a standard.
2. **Retro: component tests time out under a full `pnpm test`.** Each full run here lost one
   to three tests to the 5 s limit (`routes.test.ts`, `docs-index.test.ts`, a profile test,
   `event-stream.integration.test.ts`), all passing alone. Long `userEvent` typing in the
   `ui` project and the integration project's streams could get a longer `testTimeout`, or
   the runs fewer workers.
3. **Retro: `pnpm lint:fix` before route types exist removes needed casts.** Run on a fresh
   worktree, `eslint --fix` dropped two `as Route` casts as unnecessary, since the route
   types `pnpm typecheck` generates were missing. `lint:fix` could generate them first, as
   `typecheck` does.
4. **The forms share their failure handling by copy.** `waitMessage(retryAfter)` is written
   three times (accept, sign-in, profile), and the four auth forms repeat one status cascade
   (network, `404`, `429`, `400`, `5xx`). One helper beside `ApiFailure` could hold both.
   It predates this item.
