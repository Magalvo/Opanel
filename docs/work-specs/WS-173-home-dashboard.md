# WS-173 — Home page as a personal dashboard

- Status: Done
- Work-item: [WI-173](../work-items/WI-173-home-dashboard.md)
- Canonical docs: [0003 task management](../canonical/0003-task-management.md) section 8

## Approach

The home page reads the lists that already exist. It does not add an endpoint, a filter, or
a column. `GET /api/v1/tasks` takes every filter below (WS-116, WS-118), and
`GET /api/v1/projects` returns each project's `createdAt`. The page is a client of those
two contracts through `everyPage`, the same way the list view reads tasks.

Four sections, in this order. Each task section's heading is the link to the list view
with the same filter, written by `writeFilter` and `writeSort`, so the link is a filter
the list already understands. The projects heading links to `/projects`.

1. **Open tasks.** `assigneeAccountId=me` and `done=false`, ordered by `-updated` (the
   list's default, so the link leaves `sort` out). `done=false` is every task that is not
   in a `done` column, the backlog included, which is what that filter means. Sub-tasks
   are included: one assigned to you is your work. The list already leaves out deleted
   tasks and tasks in archived projects.
2. **Overdue.** The open filter, plus `dueTo` set to the calendar day before the viewer's
   today, ordered by `dueDate` (earliest first). A task is overdue when its due date is
   before today in the viewer's browser and it is not done (WT-07 decision 7, `isOverdue`).
   The server stores no time zone. `dueTo` includes its own day, so the day before today
   is "before today". Due today is not overdue. Nothing is asked until the browser's today
   is known, and until then the section says it is loading, not that it is empty. The
   heading is plain text until then too: the overdue link cannot be written without the
   day. The day before is `dayBefore` in `due-date.ts`.
3. **Unpicked bugs.** `type=bug`, `reporterKind=agent`, `assigneeAccountId=none` and
   `done=false`, newest `created` first. "Nobody has picked it up" means no person is the
   assignee. An agent cannot be an assignee (WS-074). Triage assigns a bug to a team, and
   that bug is still waiting for a person, so a team assignment is not "picked up".
   `assigneeTeamId` is not filtered.
4. **Recent projects.** Active projects (the list's default; archived ones stay out),
   newest `createdAt` first, then by key. The project list is ordered by name and has no
   recency parameter. `updatedAt` moves when the project record is edited, not when a task
   changes, so it is not activity. `createdAt` is the time the existing read actually
   carries. Five are shown. Each name links to that project's board.

Each task section shows the count of every matching task, and the first five. The count is
the only text of its own element. The words beside it ("1 open task", "2 overdue tasks",
"0 unpicked bugs") stay outside that element, so WI-170 can wrap the number and leave the
words. A count of 0 is shown once the read has finished. There is no `data-home-count` and
no `HomeCount`: those belong to WI-170. Recent projects are not a count.

Where a row names a person or an agent, it shows `AccountAvatar` and writes the name beside
it (WS-171). On a task that person or agent is the reporter. A team is not an account and
has no avatar. A task row also shows its due date, the same text the board uses, so an
overdue row says why it is there.

An empty read shows a dashed box and one sentence, the shape the Agents page uses. The
shared empty-state component is item F, so this page does not add one. A failed read shows
that it failed and a Retry button, and does not show the empty sentence. Loading does not
show the empty sentence either.

The page stays inside the signed-in shell. The shell already requires an account. The
heading is "Home". The document title is "Home".

## Files

| Path                                          | Change                                             |
| --------------------------------------------- | -------------------------------------------------- |
| `src/components/task/due-date.ts`             | `dayBefore`                                        |
| `src/components/task/due-date.test.ts`        | Test 1                                             |
| `src/components/home/home-dashboard.tsx`      | The four sections                                  |
| `src/components/home/home-dashboard.test.tsx` | Tests 2 to 6                                       |
| `src/app/(app)/page.tsx`                      | Renders the dashboard; title "Home"                |
| `src/app/(app)/page.test.tsx`                 | The heading is "Home"                              |
| `tests/e2e/home.spec.ts`                      | Tests 7 and 8                                      |
| `tests/e2e/shell.spec.ts`                     | The phone-width check looks for the "Home" heading |
| `tests/e2e/accessibility.spec.ts`             | Test 9                                             |

## Data model changes

None.

## API contract

None. The page calls `listAllTasksContract` and `listProjectsContract`.

## Seams

- `dayBefore`. A unit test catches a day that is off by one, including a month boundary
  and a leap day. It misses the viewer's time zone, which `localDate` already owns.
- The home page, rendered with the fake API. A test catches a wrong filter, a count that
  is only the preview, a missing link, a missing avatar, an empty state shown for a
  failure, and a project list left in name order. It misses axe and the real database.
- `tests/e2e/home.spec.ts`. It catches the same four sections through the API for one
  signed-in person, and the empty page. It misses a second page of tasks and every role.
- `tests/e2e/accessibility.spec.ts`, one test per theme, on the signed-in home page. It
  catches a contrast failure where an avatar and the four sections are on screen. It
  misses the sign-in redirect, which the file's existing home test already loads.

## Test plan (written first, in this order)

| #   | Level | Test                                                                                                                                                                                                                                                                                                                          | Covers criterion                                |
| --- | ----- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------- |
| 1   | unit  | `dayBefore("2026-12-05")` is `2026-12-04`, `dayBefore("2026-03-01")` is `2026-02-28`, and `dayBefore("2024-03-01")` is `2024-02-29`. The expected days are literals                                                                                                                                                           | Overdue is the day before the viewer's today    |
| 2   | unit  | Today is 2026-12-05. The open read is `assigneeAccountId=me`, `done=false`, sort `-updated`. Six tasks come back: five are listed, the count is "6 open tasks", the heading links to `/tasks?done=false&assigneeAccountId=me`, and the reporter's avatar and name are shown. None back: the empty sentence and "0 open tasks" | Open tasks, preview, count, link, avatar, empty |
| 3   | unit  | The overdue read adds `dueTo=2026-12-04` and sort `dueDate`. The heading links to `/tasks?done=false&assigneeAccountId=me&dueTo=2026-12-04&sort=dueDate`. None back: "Nothing assigned to you is overdue." and "0 overdue tasks"                                                                                              | Overdue, its empty state                        |
| 4   | unit  | The unpicked read is `type=bug`, `reporterKind=agent`, `assigneeAccountId=none`, `done=false`, sort `-created`. The agent's avatar and name are shown. The heading links to `/tasks?type=bug&done=false&assigneeAccountId=none&reporterKind=agent&sort=-created`. None back: the empty sentence and "0 unpicked bugs"         | Unpicked bugs                                   |
| 5   | unit  | Of two projects, the newer `createdAt` is listed first and links to `/projects/WEB`. A sixth, oldest, project is not listed. The heading links to `/projects`. None back: "No projects yet."                                                                                                                                  | Recent projects                                 |
| 6   | unit  | A failed open-tasks read says it could not be loaded and shows Retry, not the empty sentence. Retry reads again and then shows the task                                                                                                                                                                                       | A failure is not an empty state                 |
| 7   | e2e   | A signed-in person sees their open task and their overdue task, not a done task and not someone else's; an agent's bug with that agent's avatar and name; a project just created links to its board; each heading's link; the three counts. Newest first is test 5                                                            | The four sections through the API               |
| 8   | e2e   | A signed-in person with no tasks sees the open and overdue empty sentences and the counts 0 and 0. The other two sections are on the page. Their empty sentences are test 4 and test 5: those lists are the whole install, and a parallel run adds to them                                                                    | Empty states                                    |
| 9   | e2e   | In light and in dark: the signed-in home page shows an avatar beside a name, and axe reports no violations                                                                                                                                                                                                                    | Axe in both themes                              |

The request URLs in tests 2 to 4 are literals: `limit=100` (the largest page `everyPage`
asks for), then `sort`, then the filter in `FILTER_KEYS` order.

## Risks and open questions

The overdue section cannot know the day until the browser does, so its first HTML says
it is loading. That is the same rule as the board: a server render marks nothing overdue.

A person with more than a hundred matching tasks costs another page of the same read.
The count is still every task. No total is added to the API.

"Recent" is newest created, not last touched. A project created last year and used today
is listed after one created yesterday. Raising a project sort would be a new API
parameter, which this item does not add.

The end-to-end run shares one install. Open and overdue belong to the signed-in person.
Unpicked bugs and projects do not, so test 7 counts at least the bug it files and reads
that bug's own avatar, and test 8 leaves the two shared empty sentences to tests 4 and 5.

## Deviations

None.

## Code review (against `main`)

Standards found one hard breach and three judgement calls. Spec found one wrong link and one
extra on a row.

- **No changelog line** (standards, hard). Fixed: `CHANGELOG.md` under Unreleased / Added.
- **End-to-end cases landed in the green commit** (standards). Answered: tests 1 to 6 went
  red in 67fc86a, before any dashboard code, which is the seam this spec runs first. Tests
  7 to 9 need the built app and the database, so they were written with the page and then
  run. The implementation did not land before a failing test.
- **`useTasks` and `useProjects` share a shape, and the projects section repeats the
  loading and error chrome** (standards, judgement). Answered: the task hook waits on a
  filter that can be null and on a sort; the project hook does not. One loader would
  re-fetch on every render unless its function stayed stable. The projects section has no
  count and no task rows, and the spec says it is not a count, so it does not use
  `TaskSection`.
- **`created` does not say it sends the request** (standards, judgement). Fixed: it is
  `expectCreated`.
- **Until today is known, Overdue linked to the open-tasks list** (spec). Fixed: the
  heading is plain text until `dayBefore` can be written. The server markup test covers it.
- **A task row shows its due date** (spec). Answered: the spec requires the reporter and
  does not forbid the date. The overdue section is about that date, and the row uses the
  board's `DueDateText`.

## Implementation record

- **Red.** Commit 67fc86a. `dayBefore` was not a function, and the home page still rendered
  the old heading, so the nine new assertions failed and the six old ones passed.
- **Green.** `dayBefore`, then `HomeDashboard`. The count's number and its words are
  separate elements, so the unit tests read the number element and its parent's text.
  A failed read's Retry sets the loading state in the click handler. The effect does not.
- **Existing tests.** `page.test.tsx` expects the heading "Home" and stubs `fetch`, because
  the page now reads. `tests/e2e/shell.spec.ts` expects that same heading at phone width.
  `tests/e2e/home.spec.ts` replaces the old heading check with the dashboard.
- **Gate.** `pnpm check` passed on 759c03a. `pnpm test` 3619 passed (284 files) on that
  commit. `pnpm test:e2e` 168 passed on 587e420, and the home specs passed again after the
  overdue-heading fix. Two later full runs each lost one click in `search-flow.spec.ts`
  (the sort param was `priority`, then absent) while that test passed alone and in the
  168 run. The row order it polls is also the default `-updated` order, so the poll does
  not wait for the click. That file is not part of this item.

## Follow-ups

WI-170's `Depends on:` line still says "WT-16 item A" and should name WI-173. That edit
is WI-170's doc. This branch does not make it, and does not edit `docs/README.md`.

`tests/e2e/prepare.ts` replaces every connection failure with "Start PostgreSQL with
docker compose up -d". On this machine Postgres was healthy on port 5433 and the client
default is 5432. The message should include the error it caught.

A change under `src/` that adds no `CHANGELOG.md` line is a user-facing change with no
line for the person who uses Opanel. A check could require the line, with the exceptions
CONTRIBUTING.md already names (docs-only, index commits, test fixes).

`tests/e2e/search-flow.spec.ts` clicks "Sort by Priority" twice and then reads the URL.
Under a parallel run the click can be lost. The rows it waits for are already in that
order on the default sort, so the wait does not prove the click. It passed alone.
