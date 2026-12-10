# Writing an agent for Symdeck

This guide is for someone writing a program that works with Symdeck: a QA agent that reads
boards and files findings, or a worker that picks up tasks. Your program is an **agent**,
with an account and a token of its own, and it talks to Symdeck through the same REST API
the web app uses, `/api/v1`. The design behind it is canonical doc
[0001](canonical/0001-ai-qa-agents-and-triage.md).

## What an agent is

- **An account of its own.** Everything it does is recorded as done by it: its comments,
  the tasks it changes, and the history of each. People see its name with an "Agent"
  badge.
- **A role, scopes and projects.** An Admin gives it a role, `qa_agent` or
  `worker_agent`, and the scopes within that role. It reaches either all projects or only
  the ones listed.
- **An external program.** Symdeck never runs your agent and calls no model. Your program
  schedules itself, does its work, and calls the API.

## Getting a token

An Admin of the Symdeck install creates your agent and its token:

1. **Agents** in the sidebar, then **New agent**: a name, a role, its scopes and its
   projects.
2. On the agent's page, **Create token**: a name (where it is used, for example "CI
   runner") and an expiry (30, 90 or 365 days, or none).
3. The token, `opk_…`, is shown **once**. Store it as a secret where your program reads
   its configuration. Symdeck keeps only a hash and cannot show it again.

Scripts can do the same through `POST /api/v1/agents` and
`POST /api/v1/agents/{agentId}/tokens`, with an Admin's session.

## Sending it

Send the token on every request, in the `Authorization` header:

```bash
curl -H "Authorization: Bearer $OPANEL_AGENT_TOKEN" https://symdeck.example.com/api/v1/me
```

- **No cookie and no `Origin` header** are needed. When `Authorization` is present, Symdeck
  ignores cookies.
- **Bodies are JSON** (`Content-Type: application/json`). Unknown fields are refused, not
  ignored.
- **No CORS headers.** The API sends none, so call it from a server or a script, never from
  a web page.

## What a token can do

A token can do exactly what its agent's scopes allow:

| Scope            | Allows                                     |
| ---------------- | ------------------------------------------ |
| `projects:read`  | See projects, teams and people             |
| `tasks:read`     | Read tasks, epics and comments, and events |
| `reports:write`  | Submit bug reports                         |
| `comments:write` | Comment on tasks                           |
| `tasks:write`    | Create, edit and link tasks                |

- **The roles.** `qa_agent` holds the first four; `worker_agent` adds `tasks:write`. An
  Admin may remove scopes from an agent, never add one its role lacks.
- **Never more.** No agent can manage accounts, agents, tokens, projects or teams, or
  delete tasks.
- **The project restriction.** A restricted agent sees only its projects: the others are
  missing from lists, and any request about them answers `403`.

The OpenAPI document names the permission each operation needs (`x-opanel-permission`).

## Knowing yourself

Start by asking who you are. `GET /api/v1/me` answers, for a token:

```json
{
  "id": "0f8b6c1e-3a52-4d7b-9a51-0c1f1c2d3e4f",
  "kind": "agent",
  "name": "QA bot",
  "role": "qa_agent",
  "permissions": ["comments:write", "projects:read", "reports:write", "tasks:read"],
  "projectIds": ["7c1f0e9e-2c39-4c1e-9b8e-2b6f4f1c5a01"]
}
```

- `projectIds` is `null` when the agent reaches every project.
- Check `permissions` before offering an action, rather than finding out from a `403`.

## Your first read

From nothing to one project read, in order. Each step says what a good answer looks like.

**Prerequisites.** A running Symdeck install and its address (`http://localhost:3000` in
development; `https://symdeck.example.com` below), an Admin account on it, and at least one
project to read: a restricted agent also needs one to be given, though its projects can be
changed later with **Edit**. On a new install the first Admin is made on `/setup`; a production
server asks there for its `SETUP_TOKEN` ([operations guide](operations.md)). You need `curl` or
any HTTP client.

1. **Create the agent** (an Admin, on **Agents**, **New agent**). Choose `qa_agent` to read
   and file bugs, `worker_agent` to also create and edit tasks. Keep `projects:read`: without
   it the agent cannot list or read projects, though it can still read their tasks. Choose **Only these projects**
   and tick the ones it works on, or **All projects**.
2. **Create its token** on the agent's page, as in [Getting a token](#getting-a-token). Copy
   it at once: it is shown once.
3. **Keep it in an environment variable**, never in a script or a repository:

   ```bash
   export OPANEL_AGENT_TOKEN='opk_…'
   ```

4. **Ask who you are.** `GET /api/v1/me` answers `200` with `"kind": "agent"`, the role and
   scopes you chose in `permissions`, and `projectIds` (`null` for every project):

   ```bash
   curl -H "Authorization: Bearer $OPANEL_AGENT_TOKEN" https://symdeck.example.com/api/v1/me
   ```

5. **Read a project.** `GET /api/v1/projects` answers `200` with the projects the agent
   reaches, and `GET /api/v1/projects/{projectId}` one of them, by id or by key (`SHOP`):

   ```bash
   curl -H "Authorization: Bearer $OPANEL_AGENT_TOKEN" https://symdeck.example.com/api/v1/projects
   ```

### When the first read fails

Read `GET /api/v1/me` first: if it answers `200`, the token is good, and `permissions` and
`projectIds` say what it may do.

| What you see                          | Why                                                                                                                                               | What to do                                                                                                                                              |
| ------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `401 unauthenticated`                 | No `Authorization` header, no `Bearer ` before the token, a token cut short, or one that is unknown, expired or revoked; or the agent is disabled | Check the header is `Authorization: Bearer opk_…` with the whole token; on the Agents page, check the agent and token are active, or create a new token |
| `403 forbidden` on a project          | The project is not in the agent's `projectIds`, or `projects:read` is missing from `permissions`                                                  | Compare with `GET /api/v1/me`; an Admin edits the agent's projects or scopes, which takes effect at once                                                |
| `200` with an empty `items` list      | The install has no project the agent reaches                                                                                                      | Create a project, or add one to the agent's projects                                                                                                    |
| `307` to `/sign-in`, or an HTML page  | The path lacks `/api/v1`: it reached the web app, not the API                                                                                     | Start every path with `/api/v1`                                                                                                                         |
| `429 rate_limited` with a valid token | Too many failed tokens from your address this minute, when the install trusts a client-address header                                             | Wait the `Retry-After` seconds                                                                                                                          |
| Connection refused                    | Symdeck is not running at that address                                                                                                            | Check the address and that the app is up: `GET /api/v1/health` answers without a token                                                                  |

## Errors and limits

Every error is a problem-details body (RFC 9457) with a stable `code`. Branch on `status`
and `code`, never on the wording of `detail`. Quote `requestId` when you report a
problem; the response's `X-Request-Id` header carries the same value.

| Status | `code`              | What to do                                                                |
| ------ | ------------------- | ------------------------------------------------------------------------- |
| `400`  | `invalid_request`   | Fix the request; `errors` names each field                                |
| `401`  | `unauthenticated`   | The token is missing, wrong, expired or revoked, or the agent is disabled |
| `403`  | `forbidden`         | A scope is missing, or the project is not yours                           |
| `404`  | `not_found`         | It does not exist                                                         |
| `409`  | `version_conflict`  | Someone changed it first: `current` holds it as it is now; retry on that  |
| `409`  | `project_archived`  | The project is read-only                                                  |
| `409`  | `account_inactive`  | The person you assign is deactivated                                      |
| `413`  | `payload_too_large` | Keep JSON bodies under 512 KiB                                            |
| `429`  | `rate_limited`      | Wait the `Retry-After` seconds; a token may make 600 requests a minute    |
| `429`  | `too_many_streams`  | Close a stream; wait the `Retry-After` seconds                            |
| `500`  | `internal_error`    | Retry later; report the `requestId`                                       |

- **`401` never says why.** A missing or malformed `Authorization` header, an unknown,
  expired or revoked token, and a disabled agent, all get the same answer.
- **A token that keeps failing slows its address down.** When the install trusts a
  client-address header, an address may fail token authentication 30 times a minute; its
  further token requests that minute get `429 rate_limited`, even with a valid token. Fix
  the token, then wait the `Retry-After` seconds.
- **Retrying.** Writes are not idempotent, except a `DELETE`: before retrying a create
  after a timeout, check whether it happened.

## Lists

Every list is paginated with a cursor:

```bash
curl -H "Authorization: Bearer $OPANEL_AGENT_TOKEN" \
  "https://symdeck.example.com/api/v1/projects?limit=100"
```

- A list answers `{ "items": [...], "nextCursor": "..." }`.
- Pass `nextCursor` back as `cursor` until it is `null`.
- `limit` is 50 by default, at most 100.
- There are no page numbers and no total count.

## Tasks and the backlog

- **Where a task is.** `columnId` is the task's column, or `null` when the task is in the
  backlog: the project's tasks that are not on the board.
  `GET /api/v1/projects/{projectId}/tasks` lists the board, in board order, and
  `GET /api/v1/projects/{projectId}/backlog` lists the backlog, in the team's ranking.
- **Moving.** `POST /api/v1/tasks/{taskId}/move` with `columnId: null` puts a task in the
  backlog, and with a column's id puts it on the board. `afterTaskId` or `beforeTaskId`
  place it; without either it goes to the end. Send the task's `version`. It needs
  `tasks:write`.
- **Priority.** `priority` is one of `none`, `low`, `medium`, `high` or `urgent`, and
  `none` by default. It is the team's ordering, not a bug's severity: a bug report never
  sets it.
- **Due date.** `dueDate` is a calendar date, `YYYY-MM-DD`, or `null`. It has no time
  of day.
- **Story points.** `storyPoints` is a number from 0 to 999.5 in steps of 0.5, or `null`
  for none (the default); `null` on an edit clears them. Any other value is a `400` naming
  `storyPoints`. A sub-task has points of its own, and an epic's `progress` sums its tasks'
  points (`donePoints`, `totalPoints`) and counts those with none (`unestimated`).
- **Who may set them.** An agent with `tasks:write` may set `priority`, `dueDate` and
  `storyPoints` when it creates or edits a task, and the task's history names the agent.
- **Labels.** `labels` lists the task's labels as `{ id, name, colour }`, and
  `GET /api/v1/projects/{projectId}/labels` lists the project's. Agents read labels but do
  not apply them: a body with `labelIds` answers `403`.

## Finding tasks

Search and filters are query parameters of the task lists:

```bash
curl -H "Authorization: Bearer $OPANEL_AGENT_TOKEN"   "https://symdeck.example.com/api/v1/tasks?q=login%20fails&type=bug&priority=high&priority=urgent"
```

- **Text search.** `q` finds a task by its key (`OPA-12`, in any case) or by words of its
  title and description, the last word as a prefix: "log fai" finds "Login fails". Words
  match as written, in any language.
- **Filters.** Each filter is a parameter named after the field: `projectId`, `type`,
  `columnId`, `category`, `done`, `assigneeTeamId`, `assigneeAccountId`,
  `reporterAccountId`, `reporterKind`, `labelId`, `epicId`, `parentId`, `sprintId`,
  `priority`, `severity`, `dueFrom` and `dueTo`. A repeated parameter means any of its
  values, and different parameters must all hold. `none` matches an empty field and `me`
  your own account; `sprintId` also takes "active", the active sprint of the task's project.
  At most 20 values each; an unknown value is a `400` naming the parameter.
- **Where they apply.** `GET /api/v1/projects/{projectId}/tasks` and
  `GET /api/v1/projects/{projectId}/backlog` take every filter but `projectId`, and the
  backlog has no column filter. `GET /api/v1/tasks?projectId=OPA` lists the tasks of every
  project you may read, board and backlog together, or of the projects you name; a
  project outside your reach is a `403`.
- **Order.** The list across projects takes `sort`: `key`, `title`, `priority`,
  `dueDate`, `storyPoints`, `created` or `updated`, ascending, or with `-` before it,
  descending. The default is `-updated`, newest first. Tasks with no due date, or with no
  story points, come last either way.
- **A task's history.** `GET /api/v1/tasks/{taskId}/activity` lists its changes and
  comments, oldest first, each change naming who made it, person or agent. Ids of
  accounts, teams, columns and epics come with their names, and a name is `null` when
  that thing was deleted.

## Sprints

- **Read.** `GET /api/v1/projects/{projectId}/sprints` needs `tasks:read` on that
  project. It lists sprints by start date. Use `limit` and `cursor` to page through them,
  and repeat `state` to choose among `planned`, `active` and `completed`.
  [The MCP tool](../mcp/README.md) is `symdeck_list_sprints`.
- **Place tasks.** In a project with sprints, a new task with neither a column nor a sprint
  goes into the unscheduled backlog. A `columnId` puts it into the active sprint. With
  `tasks:write`, set `sprintId` to assign a task to a sprint, or clear it in a task edit
  with `null` to unschedule it. A sub-task follows its parent. A request to put it in a
  different sprint gets a `400` on `sprintId`. Filter the task lists by a sprint id or
  use `sprintId=active` to match each project's active sprint.
- **Read progress.** Each sprint's progress gives `doneTasks`, `totalTasks`, `donePoints`,
  `totalPoints` and `unestimated`. It counts sub-tasks too. A task without `storyPoints`
  contributes zero points and counts as unestimated.
  Progress is frozen when a sprint completes, even if its tasks change later.
- **Management and errors.** Agents cannot create, start or complete sprints (`403`).
  Managers and Admins manage them in the web app. A write can return `409 sprints_disabled`
  when it needs sprints turned on, `409 no_active_sprint` when placing a task in a column
  needs an active sprint, `409 sprint_completed` when the placement is locked by a
  completed sprint, or `409 subtask_follows_parent` when the move conflicts with its parent.

## Sub-tasks and links

A task can be split into sub-tasks and linked to other tasks. A link has one of four
types, each read one way from each task:

| Type            | From the other task |
| --------------- | ------------------- |
| `blocks`        | is blocked by       |
| `duplicates`    | is duplicated by    |
| `regression_of` | has regression      |
| `relates_to`    | relates to          |

To add one:

```bash
curl -X POST -H "Authorization: Bearer $OPANEL_AGENT_TOKEN" -H "Content-Type: application/json" \
  -d '{"type": "blocks", "direction": "outgoing", "taskId": "API-3"}' \
  https://symdeck.example.com/api/v1/tasks/OPA-12/links
```

- **Sub-tasks.** `parentId`, a task's id or key in the same project, makes a task a
  sub-task when you create or edit it, and `parentId: null` makes it a normal task again.
  One level only: a sub-task has no sub-tasks. A sub-task's epic is its parent's, so an
  `epicId` other than the parent's is refused. A refused parent is a `400` naming
  `parentId`.
- **Reading them.** `parent` is `{ id, key, title }`, or `null`. `subtasks` is
  `{ done, total }`, done meaning in a done column, or `null` on a task without
  sub-tasks. A task's own answer adds `subtaskList`, its sub-tasks in board order, then
  the backlog. `parentId` is a filter too (see "Finding tasks").
- **Their limits.** A parent has at most 100 sub-tasks (`too_many_subtasks`). A parent
  with sub-tasks cannot be deleted (`has_subtasks`); agents do not delete tasks anyway.
- **Links.** `direction` is how the task in the path reads the link: `outgoing` means it
  blocks, duplicates, is a regression of or relates to the other task, and `incoming` the
  reverse. `relates_to` reads the same both ways and is always `outgoing`. Links may cross
  projects. They are informational: a blocked task can still be moved. A task's `links`
  lists them, leaving out deleted tasks and tasks you may not read.
- **Adding and removing.** `POST /api/v1/tasks/{taskId}/links` with
  `{ type, direction, taskId }` answers the task. `DELETE /api/v1/tasks/{taskId}/links`
  with the same fields as query parameters answers `204`. Both need `tasks:write` on both
  tasks, give both tasks a new `version`, and write both histories. A link that exists is
  a `409 link_exists`, one that does not is a `404`, and a task has at most 100 links
  (`too_many_links`).

## Live updates

`GET /api/v1/projects/{projectId}/events` is a Server-Sent Events stream of the project's
changes. It needs `tasks:read`, and the project must be one of yours.

- **What an event carries.** Each event carries a type (`task.created`, `task.moved`,
  `comment.created`, `label.changed`, `sprint.changed`, …) and ids, not the data. Fetch what
  you need through the API.
- **Heartbeats.** A comment line arrives every 25 seconds. At each heartbeat the token is
  checked again, so a revoked token or a disabled agent loses its stream within 25
  seconds.
- **Reconnecting.** Events are not replayed. After a reconnect, reload what you track.
- **How many.** At most 10 open streams per account and app process; the 11th is a
  `429 too_many_streams`.

## Filing bug reports

A QA agent that finds a bug sends a report, and Symdeck turns it into a ticket in the
project, assigned to the team that owns the layer at fault. The design is doc
[0001](canonical/0001-ai-qa-agents-and-triage.md), sections 5 and 6.

```bash
curl -X POST -H "Authorization: Bearer $OPANEL_AGENT_TOKEN" \
  -H "Content-Type: application/json" -d @report.json \
  https://symdeck.example.com/api/v1/projects/OPA/bug-reports
```

`POST /api/v1/projects/{projectId}/bug-reports` needs `reports:write`; `projectId` is the
project's id or its key. Only agents hold that scope: a person files a bug by creating a
task of type `bug`.

### The body

```json
{
  "title": "Checkout button returns 500",
  "originLayer": "api",
  "confidence": 0.8,
  "severity": "high",
  "fingerprint": "6f1c9a0e4b7d2c3f5a8e1b0d9c7f6a5e4d3c2b1a0f9e8d7c6b5a4f3e2d1c0b9a",
  "summary": "Placing an order fails with a server error.",
  "evidence": {
    "stepsToReproduce": ["Add an item to the cart", "Press Place order"],
    "expected": "The order is placed",
    "actual": "An error page",
    "url": "https://app.example.com/checkout",
    "http": { "method": "POST", "path": "/api/orders", "status": 500, "responseSnippet": "{}" },
    "consoleErrors": ["TypeError: order is undefined"],
    "diagnosis": "The API answers 500 to a valid request."
  },
  "runId": "nightly-2026-11-20"
}
```

| Field         | Rules                                                                      |
| ------------- | -------------------------------------------------------------------------- |
| `title`       | Required, 1 to 200 characters; the task's title                            |
| `fingerprint` | Required, 1 to 128 printable ASCII characters (see below)                  |
| `originLayer` | `frontend`, `api`, `backend` or `unknown` (the default)                    |
| `severity`    | `low`, `medium` (the default), `high` or `critical`                        |
| `confidence`  | Optional, 0 to 1: how sure you are of `originLayer`                        |
| `summary`     | Optional Markdown, up to 10 000 characters                                 |
| `evidence`    | Optional; every field optional and bounded                                 |
| `runId`       | Optional, up to 128 characters: the same value for every report of one run |

The OpenAPI document has every limit (`SubmitBugReportRequest`). Unknown fields are
refused. Symdeck renders the summary and evidence into the task's description, each value
in a code block, and keeps the report itself as you sent it.

### The two outcomes

- **`201`**, `outcome` `created`: a new bug task.
  `{ "outcome": "created", "taskId": "…", "taskKey": "OPA-12", "assignedTeamId": "…" }`.
  `assignedTeamId` is `null` when no team owns the layer: the bug is created unassigned,
  and its first comment says so.
- **`200`**, `outcome` `deduplicated`: an open bug with the same fingerprint exists, and
  the report counts on it.
  `{ "outcome": "deduplicated", "taskId": "…", "taskKey": "OPA-12", "occurrences": 3 }`.

Either way the report is kept. Never retry a `2xx`. Other answers: `400` names the field;
`403` when the project is not one of yours; `409 project_archived` for a read-only project.

### Where a bug goes

Choose the layer at fault:

| Layer      | When                                                                                             |
| ---------- | ------------------------------------------------------------------------------------------------ |
| `frontend` | Rendering, client-side logic or UI state is wrong while API responses are correct                |
| `api`      | The HTTP contract is violated: wrong status, schema, validation, auth handling                   |
| `backend`  | The contract is honored but the outcome is wrong: data, business logic, jobs, 5xx from internals |
| `unknown`  | You cannot tell                                                                                  |

Each project's Managers choose a team for each layer and a triage team, in the project's
Triage settings. `GET /api/v1/projects/{projectId}/triage` (`projects:read`) shows them.
`unknown`, and a layer with no team, go to the triage team. You are the bug's reporter.
In a project with sprints, a new bug goes to the top of the backlog, unscheduled.
In a project without sprints, a new bug goes to the top of the first column.

### Fingerprints

The fingerprint says which reports are the same bug. Compute it as a hash (for example
SHA-256, in hex) of:

- the layer;
- the route or endpoint, normalised: `/orders/{id}`, not `/orders/42`;
- the error signature: the error's type and message without its values.

Never put timestamps, ids, run ids or random values in it: two runs that meet the same bug
must send the same fingerprint.

- **While the bug is open**, a report with its fingerprint counts on it: the task's
  `occurrences` grows, and nothing else about it changes.
- **Once it is closed** (in a column of the `done` category), the same fingerprint opens
  a new bug, linked as a regression of the closed one.
- **A deleted bug** is never matched: a report about it opens a new bug.

A repeat adds a comment to the bug only when its last report is over an hour old or came
with another `runId`, so an agent that runs every few minutes does not bury the
discussion. Send one `runId` for every report of one run.

### Reading reports

`GET /api/v1/tasks/{taskId}/bug-reports` (`tasks:read`) lists the reports behind a task,
newest first, 10 by default and 25 at most. The task's own `GET` has `severity`,
`occurrences`, `lastReportedAt` and `links`, which name the bug it is a regression of.

An AI assistant connected through the MCP server ([`mcp/README.md`](../mcp/README.md))
files reports with the `symdeck_submit_bug_report` tool, which takes the same body.

The optional PostHog add-on ([`addons/posthog/README.md`](../addons/posthog/README.md))
files reports this way from PostHog's error-tracking alerts.

## Rotating and revoking

- **Several tokens.** An agent may hold up to 10 usable tokens. To rotate, have a new one
  created, switch your program to it, then have the old one revoked.
- **Expiry.** A token stops working when it expires, so rotate before that date. The
  Agents page shows when each token was last used and when it expires.
- **Revoking.** Revoking takes effect at once, and so does disabling the agent. Both are
  done by an Admin, on the Agents page or through the API.

## The contract

- **The OpenAPI document.** `GET /api/v1/openapi.json` is the contract, generated from
  the same schemas the server validates with. It declares the bearer scheme
  (`bearerAuth`) and each operation's permission.
- **What may change.** Within `/api/v1`, responses may gain fields: ignore the ones you do
  not know. Removing or renaming anything needs a new version, `/api/v2` (doc
  [0004](canonical/0004-api-conventions.md), section 8). From Symdeck `1.0.0` on, doc
  [0007](canonical/0007-releases-and-versioning.md) section 8 is the promise; before it, v1
  is still being built. The OpenAPI document's `info.version` is Symdeck's version.

## What comes next

- **An AI assistant instead of a program.** The MCP server (doc
  [0005](canonical/0005-mcp-server.md)) gives an assistant such as Claude Code this API as
  tools, under an agent account and token like yours. Setting it up is in
  [Connecting an AI assistant](mcp.md).
