# WS-160 — The rest of the web UI on the contract client

- Status: Approved (within WT-17)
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

| Module               | Stays (and why)                                                                     |
| -------------------- | ----------------------------------------------------------------------------------- |
| `agents/api.ts`      | `listAllProjects`: two lists, active then archived, each marked                     |
| `board/api.ts`       | `listAllTasks`, `listColumnTasks` (WS-159: every page, duplicates removed)          |
| `sprints/api.ts`     | `boardHasTasks`: one task's page read as a yes or no                                |
| `task/api.ts`        | `searchParents`, `searchTasks`: the search's size, order and parent rule (WS-135/6) |
| `labels/api.ts`      | `COLOUR_NAMES` only (no call)                                                       |
| `projects/api.ts`    | `CATEGORY_LABELS`, `PAGE_SIZE` only (no call)                                       |
| every other function | deleted: `list*`, `get*`, `create*`, `update*`, `delete*` and the every-page loads  |

A page size a module exported (`PAGE_SIZE`, `EPIC_PAGE_SIZE`, `LIST_PAGE_SIZE`,
`ACTIVITY_PAGE_SIZE`, `SEARCH_LIMIT`, `TASK_SEARCH_SIZE`) stays where it is, so every screen
asks the pages it asked before. The every-page loads (`listAllBacklog`,
`listCompletedSprints`, `listAllSprints`, `listOpenSprints`, `listSprints`, `listOpenEpics`,
`listAllTeams`, `listOpenProjects` and the task module's own `everyPage`) become `everyPage`
with the contract and its query. A module left with no call and no constant is deleted
(`backlog/api.ts`, `epics/api.ts`, `people/api.ts`, `task-list/api.ts`, `teams/api.ts`
keep only what they still export; a file with nothing left goes).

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
`filterParams(filter)`: the filter as a query object, its keys in `FILTER_KEYS` order, each
a list, which the client sends as repeated parameters (decision 6). The board's and the
backlog's filtered loads (`use-task-filter.ts`) and the list across projects use it.
`writeFilter`, the page's own URL, is unchanged.

**Version conflicts.** The three hand-written parsers (`currentOf` of the task page and of
the epic dialog, and the project details' inline parse) are deleted. Each conflict reads
`conflictCurrent(contract, failure)` with the contract it called: the task page with
`updateTaskContract` or `moveTaskContract`, the parent field with `updateTaskContract`,
the epic dialog with `updateEpicContract`, the project details with
`updateProjectContract`. The other screens that show a conflict's `current` (columns,
labels, sprints, triage) already reload on a conflict and keep doing so.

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
| the components and hooks that called them                               | modify                                 |
| `src/components/{accept,setup,sign-in}-form.tsx`                        | modify                                 |
| `src/components/profile/profile-page.tsx`, `app-shell/account-menu.tsx` | modify                                 |
| `src/components/filters/task-filter.ts`, `use-task-filter.ts`           | modify: `filterParams`                 |
| `src/hooks/use-project-events.ts`                                       | modify: `pathOf`                       |
| component tests                                                         | modify only where a key's text changes |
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
| 4   | ui    | task page, epic dialog, project details: a conflict shows the `current` it carried    | 3                |
| 5   | ui    | every existing component test, unchanged but for `+` keys, on the contract client     | 2, 4, 5          |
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

## Implementation record

## Follow-ups
