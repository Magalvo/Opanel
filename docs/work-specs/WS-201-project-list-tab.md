# WS-201 — The project's list stays inside the project

- Status: Approved (approved by the owner on 2026-12-09, with WI-201 and questions 1 and 2 as recommended: no project filter, tasks open as a dialog)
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

## Implementation record

## Follow-ups
