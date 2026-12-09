# WS-201 — The project's list stays inside the project

- Status: Done (approved by the owner on 2026-12-09, with WI-201 and questions 1 and 2 as recommended: no project filter, tasks open as a dialog)
- Work-item: [WI-201](../work-items/WI-201-project-list-tab.md)
- Canonical docs: [0003](../canonical/0003-task-management.md); work-specs
  [WS-130](WS-130-task-list-view.md) (sections 4 and 5), [WS-038](WS-038-task-detail.md)
  (the task dialog), [WS-109](WS-109-backlog-page.md) (section 1, the list a task belongs to)

## Approach

`ProjectFrame` (`src/components/projects/project-frame.tsx`) links "List" to
`/tasks?projectId=KEY` (WS-130 section 5). That page is outside
`src/app/(app)/projects/[projectKey]/`, so the project's layout, its header and its tabs
are not rendered, and only the browser's Back returns to the board.

### 1. A list page inside the project

A new route, `src/app/(app)/projects/[projectKey]/list/page.tsx`, a server component like
the backlog's: `requireAccount()`, the title "List" (`projects.frame.list`, already in the catalog), and
`<TaskList projectKey={…} />`. The layout has already checked the key and renders the
frame, so the tabs stay. Everyone signed in reads it; `GET /api/v1/tasks` applies
`tasks:read` and the project's restrictions, as today.

### 2. `TaskList` for one project

`TaskList` (`src/components/task-list/task-list.tsx`) takes an optional `projectKey`:

- every read sends `projectId=KEY` whatever the URL holds, so the list is always this
  project's (an archived project is listed too, since `projectId` names it);
- the filter bar hides its Project menu and the project's chip; the other filters, the
  order, "Load more" and "Refresh" work as on `/tasks`, from the same query string
  (`useUrlTaskList`), on the project's own path;
- a `projectId` left in the URL (an old link) is ignored on this page;
- without `projectKey`, `TaskList` is exactly today's `/tasks`.

### 3. The tab

`ProjectFrame` links "List" to `/projects/KEY/list`, current (`aria-current="page"`) on
that path. The comment that says it "never shows as the current tab" goes.

### 4. A task opened from the list

The row's key is a `<Link>` to `/projects/KEY/tasks/KEY-N`. From inside the project, that
navigation is caught by the existing `@modal/(.)tasks/[taskKey]` route, so the task opens
as a dialog over the list, as it does over the board and the backlog; closing it goes
back to the list with its filters. The frame's `lastList` (WS-109 section 1) gains
`"list"`, so while the dialog is open "List" stays the current tab, and a task page
reloaded on its own still belongs to the board, as today.

### 5. `/tasks` stays

The sidebar's "Tasks" and `/tasks` are unchanged: the list across projects, with its
Project menu. `/tasks?projectId=KEY` still works from bookmarks; it is not redirected (a
redirect would take away the only way to see one project's tasks among others' filters).

## Files

| Path                                                   | Change                                                        |
| ------------------------------------------------------ | ------------------------------------------------------------- |
| `src/app/(app)/projects/[projectKey]/list/page.tsx`    | create                                                        |
| `src/components/task-list/task-list.tsx`, its test     | modify: `projectKey`                                          |
| `src/components/filters/task-filter-bar.tsx`, its test | modify: hide the Project menu when the page fixes the project |
| `src/components/projects/project-frame.tsx`, its test  | modify: the tab's link, its current state, `lastList`         |
| `tests/e2e/task-list.spec.ts`                          | modify: from the board to List, a task dialog, back to Board  |

## Data model changes

None.

## API contract

None. The page calls `GET /api/v1/tasks` with `projectId`, as `/tasks?projectId=KEY` does.

## Seams

- **`TaskList` with a fake API** (`task-list.test.tsx`): which query it sends and what it
  shows with `projectKey`. Catches the fixed project and the hidden menu.
- **`ProjectFrame`** (`project-frame.test.tsx`): the tabs and the current one by path.
- **e2e**: the real routes, the intercepted dialog and the way back to the board.

## Test plan (written first, in this order)

| #   | Level | Test                                                                                                       | Covers criterion |
| --- | ----- | ---------------------------------------------------------------------------------------------------------- | ---------------- |
| 1   | unit  | the frame links "List" to `/projects/KEY/list`, current on that path and over a task opened from it        | 1, 3             |
| 2   | unit  | `TaskList` with `projectKey` sends `projectId=KEY` on every read, even with another `projectId` in the URL | 2                |
| 3   | unit  | `TaskList` with `projectKey` shows no Project menu or project chip; the other filters and the order work   | 2                |
| 4   | unit  | `TaskList` without `projectKey` behaves as before (the existing tests, unchanged)                          | 4                |
| 5   | e2e   | from the board, List shows the project's tasks under the project's tabs; Board returns to the board        | 1                |
| 6   | e2e   | a task's key opens its dialog over the list; closing it returns to the list with its filters               | 3                |

## Risks and open questions

1. **The project filter on the project's list.** Recommend hiding it (section 2): the page
   is one project's. Alternative: keep it, preset to the project, which lets a person add
   other projects but makes the page's name wrong.
2. **The dialog over the list.** Recommend it (section 4), as on the board and the backlog.
   Alternative: a row opens the task's full page, as on `/tasks`; then "List" is not the
   current tab there and Back returns.
3. Risk: the intercepting route catches every `/projects/KEY/tasks/…` link inside the
   project, which is what the board relies on; test 6 checks the list gets the same.

## Deviations

1. **`task-filter-bar.tsx` is unchanged.** It already shows the Project menu only when it
   is given `projects` (WS-130 section 3), so `TaskList` with `projectKey` passes none and
   the menu is gone. Test 3 is in `task-list.test.tsx`, at the `TaskList` seam.
2. **A `projectId` in the URL is reported as ignored.** Section 2 says it is ignored; the
   page reads the filter with `PROJECT_LIST_KEYS` (the list's keys without `projectId`), so
   the bar says "Some filters in this link were not understood and are ignored.", as the
   board does for the same parameter (`BOARD_KEYS`).
3. **No "Tasks" heading inside the project.** The project's name is the page's `h1`, as
   on the board and the backlog, so `TaskList` with `projectKey` shows only Refresh in its
   top row; `/tasks` keeps its heading.
4. **The page checks its key.** Besides the layout, `list/page.tsx` parses `projectKey`
   with `projectKeySchema` (hard rule 4: it passes the key on to `TaskList`, which the
   backlog's page does not), and has its own integration test
   (`list/page.integration.test.ts`), as the backlog's page does.

## Implementation record

- `src/components/projects/project-frame.tsx`: "List" links to `/projects/KEY/list`;
  `lastList`, renamed `lastView`, is `"board" | "backlog" | "list"` (one map of the three
  task views' paths), so the tab of the view a task was opened from stays current.
- `src/components/task-list/task-list.tsx`: optional `projectKey`. Every read (the first,
  a new filter or order, Load more, Refresh) sends `projectId=KEY`; the bar gets the
  project's key (labels, epics and sprints of that project) and no `projects`; the
  projects are not read.
- `src/components/task-list/use-url-task-list.ts`: takes the keys the page reads
  (`LIST_KEYS` by default); `PROJECT_LIST_KEYS` added to `task-filter.ts`.
- `src/app/(app)/projects/[projectKey]/list/page.tsx`: new, titled "List"
  (`projects.frame.list`).
- The existing `@modal/(.)tasks/[taskKey]` route catches a key's link from the list, so the
  task opens as a dialog over it (installed Next.js docs, "Intercepting Routes": a soft
  navigation inside the layout is intercepted; a reload is not), and
  `@modal/[...catchAll]` already renders no dialog on `/list`.
- Tests: `project-frame.test.tsx` (test 1), `task-list.test.tsx` (tests 2 and 3; the
  existing tests unchanged for test 4), `list/page.integration.test.ts`, and
  `tests/e2e/task-list.spec.ts` (tests 5 and 6; the first test now checks
  `/tasks?projectId=KEY` as before, a key opening the full page).
- Gate: `pnpm check` green; `pnpm test` green (files that hit 5 s timeouts under load in
  the full run were rerun alone, all passing); `pnpm test:e2e` 182 of 184 on the full run.
  One of the two failures was mine: the dialog is modal, so the page behind it is hidden
  from the accessibility tree and test 6 could not find the List tab by role. It now
  looks with `includeHidden`. The other was `backlog.spec.ts` failing on `ECONNRESET` under
  load. Both files were rerun alone: 8 of 8 passed.

### Code review (`/code-review` against `origin/main`)

Spec axis: no missing or wrong behaviour. Standards axis: no hard-rule breach. Findings:

1. CHANGELOG line and `Done` statuses missing: fixed in the pull request.
2. Deviation 4 said "like the backlog's page", which does not parse its key: reworded.
3. `PROJECT_LIST_KEYS` built a second time the set `BACKLOG_KEYS` already is: now it is
   `BACKLOG_KEYS`, named for what the list reads.
4. In the frame, `lists`/`List`/`current` overloaded "list": renamed `taskViews`,
   `TaskView`, `isCurrent`, `lastView`.
5. The page's comment said the layout had checked the key, then checked it: reworded.
6. Answered, not changed: `projectKey === undefined` is tested in several places of
   `TaskList` (possible Repeated Switches). Each is one expression on one prop, and a
   "scope" object would be a second way to say the same prop.
7. Answered, not changed: the "is titled List" test signs in because `getTranslator` reads
   the signed-in person's interface language.

## Follow-ups

From `/retro` (2026-12-09), for the environment, most severe first:

1. **Automated checks / information access: load-induced timeouts.** With four worktrees
   building at once, a full `pnpm test` failed 30 to 40 tests in files this item did not
   touch, all on Vitest's 5 s timeout, and every one passed when its file ran alone. Each
   session reruns by hand. Proposal: a `pnpm test:rerun-failed` script that reruns only the
   failed files, one at a time, and reports which failed twice.
2. **Tool economy: `pnpm check` under load.** Lint took about 20 minutes on the shared
   machine. Proposal: a `pnpm lint:changed` (ESLint on the files changed since
   `origin/main`) for the inner loop, with `pnpm check` kept for the final gate.
3. **Navigation: `/code-review` against a stale `main`.** In a worktree, local `main` lags
   `origin/main` by many commits, so `git log main..HEAD` listed unrelated history.
   Proposal: the skill's step 1 fetches and reviews against `origin/<fixed point>` when the
   fixed point is a branch.
4. **Spec accuracy: the filter bar.** The work-spec planned a change to
   `task-filter-bar.tsx` that the bar did not need (deviation 1). No change proposed; the
   bar's `projects` prop comment already says it.

From the second `/retro`, after the e2e run:

5. **Automated checks: the e2e test was never seen red.** Tests 5 and 6 were written with
   the red unit tests but run only in the final full suite, after a wait for the shared
   lock and 10 minutes of other specs. There one failed for a reason the red run would
   have shown at once: the task dialog is modal, so the tabs behind it leave the
   accessibility tree and `getByRole` cannot find them. Proposal: the `implement`
   skill runs the item's own spec file red (`pnpm test:e2e <file>`) before the code, as
   it does for the unit tests. The full suite stays the final gate.
6. **Coding standards: elements behind a modal dialog in e2e.** That gotcha is not
   written anywhere. Proposal: one line under "Tests" in `CODING_STANDARDS.md`: an e2e
   check on the page behind an open modal dialog looks it up with `includeHidden: true`.
7. **Automated checks: e2e flakes under load.** `backlog.spec.ts` failed once on
   `ECONNRESET` while the machine was busy, and passed alone. Local runs have no retries
   (`playwright.config.ts`), so one reset fails the run. To weigh in WI-203: once one
   run holds the machine, check whether these resets stop; if not, allow one local retry
   that is still reported as flaky.
