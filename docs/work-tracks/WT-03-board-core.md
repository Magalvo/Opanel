# WT-03 — Board core: projects, teams, columns, epics, tasks, comments, assignment

- Status: Done (approved by the owner on 2026-11-13; closed on 2026-11-16 by WI-039)
- Canonical docs: [0003](../canonical/0003-task-management.md) (sections 2 to 5, 9),
  [0002](../canonical/0002-realtime-sync.md) (section 4, consistency rules),
  [0004](../canonical/0004-api-conventions.md),
  [0001](../canonical/0001-ai-qa-agents-and-triage.md) (section 7, data model sketch)

## Goal

People can work a project on a kanban board: a Manager creates projects, teams, columns and
epics; a Member creates tasks, edits them, moves them between columns, assigns them to a
team or a person, and comments on them; a Viewer sees everything and changes nothing. Every
task change is recorded as a history event in the same transaction, and every write follows
the concurrency rules of doc 0002, so WT-04 only adds the live push.

## In scope

- Teams and team membership (API and an admin page).
- Projects: create, edit, archive, unarchive; immutable project key; three default columns.
- Columns per project: create, rename, change category, reorder, delete when empty, with at
  least one `done` column always kept.
- Epics: create, edit, close and reopen; a task's epic; progress as done tasks over total.
- Tasks: create, read by id or key, list in board order, edit, move, assign, soft delete
  and restore. Fields of this track: key, type, title, description, column, position,
  assignee team, assignee person, reporter, epic, `version`.
- Comments on tasks: create and list.
- Task history events (doc 0003 section 9), written from the first version of the task
  service. No timeline UI yet.
- Optimistic concurrency (`version`, `409 version_conflict`) and fractional positions
  (doc 0002 section 4).
- UI: navigation to projects, projects list, project settings (details, columns, deleted
  tasks), board with drag and drop, task detail with Markdown description and comments,
  epics page, teams page.

## Out of scope

- Live sync, `NOTIFY` and the events endpoint (WT-04). This track leaves one place in each
  service where WT-04 adds the notification.
- Agent accounts and tokens (WT-05). Services take an `Actor` as today; agents simply do not
  exist yet.
- The project's fallback triage team and routing rules (WT-06).
- Backlog, priority, due dates, labels (WT-07). In this track every task is in a column.
- Search, filters (including filtering the board by epic), list view, activity timeline
  (WT-08).
- Sub-tasks and links (WT-09); sprints and story points (WT-10).
- Severity, fingerprint, occurrences (WT-06).
- Editing or deleting comments (see question 2).

## Design decisions

Choices the canonical docs leave open. Each is detailed in the work-spec of the item that
implements it. The owner approved all of them as proposed on 2026-11-13.

1. **Checks move into the `route()` wrapper** (WS-023, question 1). A handler is declared as
   `route({ auth: "permission", permission: "tasks:write" }, handler)`, or
   `{ auth: "account" }` for the authentication-only list, or `{ auth: "public" }`. The
   wrapper authenticates, checks the permission, checks the origin on state-changing
   methods, and passes the `Actor` to the handler. The guard-rail test then checks the
   declaration against the contract instead of searching handler text. Reason: this track
   adds about 30 endpoints; a handler that cannot exist without declaring its checks is
   stronger than a text search. The existing endpoints (twelve handlers, plus health and
   the OpenAPI document) are converted first (WI-025), with no behaviour change. Object-level rules (a Member deleting only their own task)
   stay in the services.
2. **Project keys** are 2 to 10 characters, uppercase letters and digits, starting with a
   letter, unique, and **cannot be changed** after creation, because task keys never change
   (doc 0003 section 2). The name and description can change.
3. **Task numbers** come from a counter on the project row (`next_task_number`), taken with
   `UPDATE ... RETURNING` inside the creating transaction. The row lock serialises
   concurrent creations in one project; numbers are never reused, including after a delete.
4. **Archived projects** are read-only: every write to the project or anything in it returns
   `409` with code `project_archived`. They are hidden from the projects list unless
   `archived=true` is asked for. Projects are never deleted in v1.
5. **Positions** are fractional-index strings (base-62 keys that sort as plain text, with a
   key always available between two others), implemented in
   `src/lib/position.ts` with no dependency. Used for columns and for tasks within a column.
   Clients send neighbours (`afterId` / `beforeId`), never position values; the server
   computes the key. Alternative considered: a `double precision` column, rejected because
   precision runs out after about 50 moves between the same two cards.
   **Byte-order collation (amendment A2):** PostgreSQL sorts `text` by the database's
   collation, which on most installs is a language collation (under `en_US.UTF-8`, `"a"`
   sorts before `"B"`; the keys need the reverse). Every position column is therefore
   declared `COLLATE "C"`, and no query orders it with another collation. WI-027 states in
   `src/lib/position.ts` that keys compare by code unit and tests them with `<`, never
   `localeCompare`; WI-028, which creates the first position column, tests on the real
   database that keys differing only by case come back from `ORDER BY position` in the
   library's order.
6. **Moving is its own endpoint**, `POST /api/v1/tasks/{idOrKey}/move` with
   `{ columnId, afterTaskId?, beforeTaskId?, version }`, so WT-04 can emit `task.moved`
   separately from `task.updated`. It checks `version` like any update.
7. **`version`** exists on tasks, columns, epics and projects. Every `PATCH` and move must
   send it; a mismatch returns `409 version_conflict` with the current entity as `current`
   (doc 0004 section 4). Teams have no `version`: their edits are rename and membership,
   and the last write wins.
8. **Assignment**: a task may have a team, a person, both or neither, and the person need
   not belong to the team (doc 0003: "any team or person"). Only active human accounts can
   be newly assigned; a task keeps showing a person who was later deactivated. People are
   picked from the people directory (decision 17).
9. **Teams** have a unique name. A team that any task is assigned to cannot be deleted
   (`409 team_in_use`); it can be renamed. Members are human accounts.
10. **Columns**: a project starts with "To do" (`todo`), "In progress" (`in_progress`) and
    "Done" (`done`). Deleting a non-empty column, or deleting or recategorising the last
    `done` column, returns `409`. A project's columns are returned whole
    (`nextCursor: null`, doc 0004 section 5).
11. **Board listing**: `GET /api/v1/projects/{id}/tasks` returns tasks ordered by column
    position, then task position, with a keyset cursor on those two values and the id.
    ~~The board loads every page.~~ (changed 2026-12-09 by WS-200) The board loads every
    page of its columns that are not Done, and the last 50 tasks of each Done column, more
    on request (WS-200); with sprints on, every page, as the active sprint bounds the board
    (owner, 2026-12-09). `order=reverse` reads the same order from its end. Soft-deleted tasks are excluded, except with
    `deleted=true`, which needs `tasks:delete_any`.
12. **Soft delete**: `deleted_at` and `deleted_by`. Members (`tasks:delete_own`) may delete
    tasks they reported; Managers and Admins (`tasks:delete_any`) any task, and they restore
    with `POST /api/v1/tasks/{idOrKey}/restore`. A deleted task returns `404` to everyone
    except through that list and the restore endpoint.
13. **History events** go in a `task_events` table: task id, actor account, time, event type,
    field, old value, new value (JSON). Created, field changed, moved, deleted, restored,
    commented. Append-only: no API writes or deletes them. Comments are stored separately;
    a `commented` event only points at the comment.
14. **Markdown** (task descriptions, epic descriptions, comments) is stored as text and
    rendered in the browser with `react-markdown`, with raw HTML disabled and links
    restricted to `http`, `https` and `mailto`. Its exact version is pinned by the
    work-spec that adds it.
15. **Drag and drop** uses `@dnd-kit` (core and sortable), which supports keyboard moves.
    Every move is also possible without dragging, from the task detail (column select).
    Versions pinned by the work-spec.
16. **Audit log versus history** (see question 1): configuration changes (teams, membership,
    projects, columns, epics) are written to the audit log; task and comment changes are
    written to `task_events`, which record the actor as hard rule 8 requires.
17. **A people directory every signed-in person can read (amendment A1).** Assigning a task
    to a person and choosing team members need a list of accounts, and
    `GET /api/v1/accounts` is Admin-only. `GET /api/v1/people`, permission `projects:read`
    (every human role has it), returns human accounts as `{ id, name, active }`, ordered by
    name, paginated, with an optional `q` that matches the start of a name. It never
    returns emails, roles or invitation state, which stay behind `accounts:manage`. Invited
    accounts that never chose a password are left out; deactivated ones are included with
    `active: false`, so a task assigned to someone who left still shows their name. Agents
    with `projects:read` therefore see names, which they need to read who a task is
    assigned to (doc 0001 section 3 updated). Built in WI-026, which needs it first.
    Alternative not taken: a separate `people:read` permission.
18. **Epic fields (amendment A3)** are those of doc 0003 section 4: title, description,
    status (`open` or `closed`), and optional start and target dates as calendar dates
    (`YYYY-MM-DD`), the target not before the start when both are set. Progress in this
    track is done tasks over total; story points join it in WT-10.
19. **Comments have a `kind` and a nullable author from the start**, because doc 0001
    section 6 has the triage pipeline add system comments. WT-06 then adds a value, not a
    redesign. Only `user` comments are created in this track.

## Work-items

Each item leaves the repository green and is one branch/PR. API items include their
integration tests and OpenAPI contracts; UI items include their end-to-end tests.

Two hardening items from the audit of 2026-11-13 joined the track (amendment A4): WI-040
(account links) and WI-041 (security headers and Content Security Policy). WI-041 is done
before WI-038, the first item that shows text written by users. Their work-specs are
written; each still needs the owner's approval like any other.

| Item                                                             | Title                                                                                                        | Status | Depends on                     |
| ---------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------ | ------ | ------------------------------ |
| [WI-025](../work-items/WI-025-route-declares-access.md)          | `route()` declares authentication and permission; existing endpoints converted                               | Done   | none                           |
| [WI-026](../work-items/WI-026-teams-and-people.md)               | Teams and membership, people directory: schema, service, API                                                 | Done   | WI-025                         |
| [WI-027](../work-items/WI-027-positions-and-version-conflict.md) | Fractional positions (pure logic) and the `version_conflict` response                                        | Done   | none                           |
| [WI-028](../work-items/WI-028-projects-and-default-columns.md)   | Projects with default columns: schema, service, API (create, edit, archive, list)                            | Done   | WI-025, WI-027                 |
| [WI-029](../work-items/WI-029-columns-api.md)                    | Columns API: create, rename, recategorise, reorder, delete                                                   | Done   | WI-028                         |
| [WI-030](../work-items/WI-030-tasks-core.md)                     | Tasks core: schema, keys, history events; create, get, list, edit, assign; `team_in_use`, `column_not_empty` | Done   | WI-026, WI-029                 |
| [WI-031](../work-items/WI-031-move-task.md)                      | Move a task between and within columns                                                                       | Done   | WI-030                         |
| [WI-032](../work-items/WI-032-delete-and-restore-task.md)        | Delete and restore a task                                                                                    | Done   | WI-030                         |
| [WI-033](../work-items/WI-033-epics.md)                          | Epics: schema, service, API; a task's epic; progress                                                         | Done   | WI-030                         |
| [WI-034](../work-items/WI-034-comments.md)                       | Comments: schema, service, API                                                                               | Done   | WI-030                         |
| [WI-035](../work-items/WI-035-teams-page.md)                     | Teams page                                                                                                   | Done   | WI-026                         |
| [WI-036](../work-items/WI-036-projects-pages.md)                 | Projects list, navigation and project settings (details, columns, deleted tasks)                             | Done   | WI-029, WI-032                 |
| [WI-037](../work-items/WI-037-board-page.md)                     | Board page: columns, cards, create a task, drag and drop                                                     | Done   | WI-031, WI-036                 |
| [WI-038](../work-items/WI-038-task-detail.md)                    | Task detail: fields, Markdown description, assignment, epic, comments, delete                                | Done   | WI-033, WI-034, WI-037, WI-041 |
| [WI-039](../work-items/WI-039-epics-page.md)                     | Epics page: list, create, edit, close, progress                                                              | Done   | WI-033, WI-036, WI-038         |
| [WI-040](../work-items/WI-040-account-link-hardening.md)         | Account link hardening (from the audit of 2026-11-13)                                                        | Done   | none                           |
| [WI-041](../work-items/WI-041-security-headers.md)               | Security headers and Content Security Policy (from the audit of 2026-11-13)                                  | Done   | none; before WI-038            |

As before, each item gets its work-item and work-spec files just before it is started.

## Exit criteria

- [x] A Manager creates a project, finds it with "To do", "In progress" and "Done", renames,
      reorders and adds columns, and cannot delete a non-empty column or the last `done`
      column.
- [x] A Member creates tasks on the board; they get keys `KEY-1`, `KEY-2`, ... with no gap or
      duplicate under concurrent creation; they can be fetched by id or by key.
- [x] A Member moves a card by drag and drop and by keyboard; the order survives a reload.
- [x] A Member assigns a task to a team, a person or both, sets its epic, edits its Markdown
      description (rendered with no raw HTML), comments, and deletes a task they reported
      but not another person's; a Manager restores it.
- [x] A Viewer sees projects, boards, tasks, epics and comments and gets `403` from every
      write endpoint of this track; this is tested for every endpoint.
- [x] An update or move with a stale `version` returns `409 version_conflict` with the
      current entity.
- [x] Every task change produces exactly one history event per changed field in the same
      transaction, and none after a rollback; every configuration change is in the audit
      log with its actor.
- [x] Writes to an archived project return `409 project_archived`.
- [x] Every endpoint declares its authentication and permission through `route()`, checked
      by the guard-rail test.
- [x] The full quality gate passes on `main`, with `pnpm db:generate` and
      `pnpm openapi:generate` leaving no diff.

### Exit check (WS-039 section 6, 2026-11-16)

Each criterion, with the tests that cover it. Only criterion 5 lacked a test, and got one.

1. Projects and columns: `tests/e2e/projects.spec.ts` (create, the three default columns in
   settings, add, rename, move, delete, last Done column refused);
   `src/server/services/columns.integration.test.ts` and the column route tests
   (`column_not_empty`, `last_done_column`).
2. Task keys: `src/server/services/tasks.integration.test.ts` ("twenty concurrent creations
   the keys OPA-1 to OPA-20", "finds a task by id and by key"); creating on the board in
   `tests/e2e/board.spec.ts`.
3. Moving: `tests/e2e/board.spec.ts` (mouse and keyboard, order after a reload).
4. Assignment, epic, Markdown, comments, delete and restore: `tests/e2e/task-detail.spec.ts`
   and `tests/e2e/projects.spec.ts` (restore).
5. Viewer: **new** `src/app/api/v1/viewer-writes.integration.test.ts` calls every write
   endpoint of the track with a Viewer's session and expects `403 forbidden` from each; run
   once with a Member's session it fails, as it should. Reading is covered by the Viewer
   end-to-end tests of the projects, board, task and epics specs.
6. Stale `version`: the `version_conflict` tests of the project, column, task, move and
   epic services and routes.
7. History and audit: "one field_changed event per changed field", "one moved event",
   "one commented event", the "rolls back … when its event cannot be written" tests, and
   the audit tests of projects, columns, epics and teams, each with a failing audit write
   that leaves nothing behind.
8. Archived projects: the `project_archived` tests of the project, column, task, move,
   delete, comment and epic services.
9. Declared access: `src/lib/openapi/routes.test.ts` (every handler built with `route()`
   from its own contract) and `src/server/http/route-access.integration.test.ts`.
10. Quality gate: passes on the WI-039 branch, which holds every item of the track; CI
    confirms it on `main` once merged.

## Risks and open questions

Questions 1 to 4 were resolved by the owner on 2026-11-13, by approving the proposals.

1. **Resolved: hard rule 8 versus doc 0003 section 9.** `task_events` is the record of the
   acting account for task and comment changes; configuration changes go to the audit log
   (decision 16). Hard rule 8 in `AGENTS.md` now reads "in the audit log or, for task and
   comment changes, the task history".
2. **Resolved: comments** are created and read only in this track. Editing and deleting
   them is not planned.
3. **Resolved: the task detail** has its own URL (`/projects/KEY/tasks/KEY-12`) and opens as
   a dialog over the board when reached from it.
4. **Resolved: projects have no default teams.** Teams matter for assignment now and for
   routing in WT-06.
5. **Open risk, large boards:** the board loads every page of tasks. Acceptable until WT-07
   moves unscheduled work to the backlog; measured in WI-037 with 1 000 tasks: the board
   appeared in under 2 s locally (WS-037, implementation record). Done work never leaves
   the board, so on 2026-12-09 WS-200 made each Done column load only its last 50 tasks
   (decision 11); a long To do or In progress column is still loaded whole.
6. **Resolved: the audit of 2026-11-13.** The owner approved amendments A1 to A4 on
   2026-11-13, A1 with `projects:read` as proposed. They are folded into decisions 5, 8, 17,
   18 and 19 and the work-items table.
