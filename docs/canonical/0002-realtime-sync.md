# 0002 — Real-time board sync

- Status: **Approved** (2026-11-12)
- Date: 2026-11-12
- Supersedes: none
- Amended: 2026-11-16 by WT-04 (decisions 1 and 4), written in by WS-045 on 2026-11-17:
  two more event types, `type` and `projectId` on every event, `taskId` on
  `comment.created`, a `null` version where there is none, and the echo rule of section 4.
  Amended 2026-12-04 by WT-18 (decision 10), written in by WS-162: section 9, the client
  rules of **live sync**.

## 1. Context

The owner requires live sync in v1: several members must be able to use the same board at
the same time and see each other's changes without refreshing. Tickets filed by AI agents
must also appear on open boards as they are created.

Constraints from earlier decisions: a single Next.js monolith, PostgreSQL, self-hosted via
Docker Compose, no extra infrastructure unless it is clearly needed.

## 2. Decision

**Server-Sent Events (SSE) for server-to-client push, PostgreSQL `LISTEN/NOTIFY` as the
event bus, and the existing REST API for all writes.**

```
 Browser A --- PATCH /api/v1/tasks/{id} -> route handler -> service
                                                              | 1. write + bump version
                                                              | 2. NOTIFY in same transaction
                                                              v
                                                         PostgreSQL
                                                              |
                                            LISTEN (one shared connection per app process)
                                                              v
 Browser B <== SSE: GET /api/v1/projects/{id}/events ==== event hub (in-process fan-out)
 Browser A <== (same stream; ignores its own echo)
```

### Why this and not WebSockets

- Board sync is one-directional: clients already write through REST, and only need to be
  told about changes. SSE covers that exactly.
- SSE is plain HTTP: it works in a Next.js route handler, through ordinary reverse
  proxies, with cookie auth and automatic browser reconnection. WebSockets in Next.js need
  a custom server or a second service.
- `LISTEN/NOTIFY` needs no new infrastructure and stays correct if the app is later run as
  several processes, because every process hears every notification.

Rejected: polling (does not meet the requirement), WebSockets (more moving parts for no
v1 benefit), Redis pub/sub (extra service), CRDT/collaborative text editing (out of scope,
see section 6).

## 3. Event contract

`GET /api/v1/projects/{projectId}/events` — `text/event-stream`, authenticated like any
other endpoint (session cookie, or an agent token with `tasks:read`), and limited to
projects the actor may read. The server verifies project access at subscription, before
sending each event and during heartbeat checks. A committed change that removes an
account's last access path publishes an internal notification on the same ordered channel
as project events. This applies when a direct or team grant is revoked, a person leaves a
granted team, or a granted team is deleted. It ends open streams for the affected account
even if access has since been restored. The project page rechecks access when the
connection drops.

Events are small and carry identifiers, not full entities:

```jsonc
// event: task.updated
{
  "id": "0193a1c2-...", // ids are UUIDs (doc 0004)
  "type": "task.updated",
  "projectId": "0193a1a0-...",
  "entity": "task",
  "entityId": "0193a1b7-...",
  "version": 7,
  "actorAccountId": "01939f04-...",
  "at": "2026-11-12T10:00:00.000Z",
}
```

Event types in v1 (amended by WT-04 decision 1, WT-07 decision 12, WS-134 and WT-10 proposal
P3):

| `type`            | `entity`  | `version`                                           | Sent by                                                                           |
| ----------------- | --------- | --------------------------------------------------- | --------------------------------------------------------------------------------- |
| `task.created`    | `task`    | the task's after the write                          | creating a task                                                                   |
| `task.updated`    | `task`    | the task's after the write                          | editing, assigning, its epic, linking (both)                                      |
| `task.moved`      | `task`    | the task's after the write                          | moving, also within one column                                                    |
| `task.deleted`    | `task`    | the task's after the write                          | deleting                                                                          |
| `task.restored`   | `task`    | the task's after the write                          | restoring a deleted task                                                          |
| `comment.created` | `comment` | `null` (comments have none); also carries `taskId`  | commenting                                                                        |
| `column.changed`  | `column`  | the column's after the write; `null` when deleted   | creating, editing, moving, deleting a column                                      |
| `epic.changed`    | `epic`    | the epic's after the write                          | creating, editing, closing, reopening an epic                                     |
| `label.changed`   | `label`   | the label's after the write; `null` when deleted    | creating, editing, deleting a label                                               |
| `sprint.changed`  | `sprint`  | the sprint's after the write; `null` when deleted   | creating, editing, deleting, starting, completing a sprint, or turning sprints on |
| `project.changed` | `project` | the project's after the write; `entityId` is itself | renaming, archiving, unarchiving                                                  |

Every write that bumps a version, or creates a comment, sends exactly one event, from its
service, inside its own transaction, on the PostgreSQL channel `opanel_events`. A call
that writes nothing sends nothing. The hub routes events by `projectId`. The schema is
`src/lib/schemas/events.ts`.

On receiving an event the client refetches the affected entity (or patches its cache when
the payload is enough, such as a delete). Keeping payloads thin means:

- permissions are enforced by the normal read endpoints, not duplicated in the stream;
- `NOTIFY`'s 8 KB payload limit is never a concern;
- there is one serialization path for each entity.

The stream sends a heartbeat comment every 25 seconds so proxies keep it open. Each
heartbeat first checks the caller's credentials, one check at a time, without extending a
session: watching a board is not using the app. A heartbeat counts against the 64 KiB a
reader may leave unread, as events do (WS-124).

## 4. Consistency rules

- **Server is authoritative.** The UI applies changes optimistically, then reconciles with
  the server response and with incoming events.
- **Optimistic concurrency.** Every task has an integer `version`. Updates send the
  version they were based on; a mismatch returns `409 Conflict` with the current entity,
  and the UI shows the newer state instead of overwriting it. Different fields edited by
  different people are not merged in v1: the second writer gets the `409`.
- **Ordering within a column** uses a fractional `position` value, so moving one card
  writes one row and concurrent moves of different cards do not conflict.
- **Events are emitted in the same transaction as the write** (`NOTIFY` is delivered on
  commit), so a client never hears about a change that was rolled back.
- **Own echo (amended by WT-04 decision 4).** A client ignores an event whose `version`
  is not newer than the one it holds for that entity, and refetches otherwise. It does not
  compare `actorAccountId`, so a change the same person makes in another tab still
  arrives. Events with a `null` version always cause a refetch.
- **Reconnects.** Delivery is at-most-once. After any reconnect the client refetches the
  board rather than replaying missed events. No event log is stored in v1.

## 5. Operational notes

- One dedicated PostgreSQL connection per app process holds the `LISTEN`; it is not taken
  from the query pool and reconnects with backoff.
- The app must run on a long-lived Node.js server (the Docker Compose deployment).
  Serverless/edge hosting is not supported for the events endpoint.
- Reverse proxies must not buffer the stream (`X-Accel-Buffering: no` is sent).
- A per-account cap on concurrent streams protects the server.

## 6. Out of scope (v1)

- Presence ("who is viewing"), live cursors, typing indicators.
- Simultaneous co-editing of the same task description (CRDT/OT).
- Offline editing and replay of missed events.

## 7. Testing approach

- Unit: event hub fan-out, version-conflict logic, fractional position calculation.
- Integration (real PostgreSQL): a service write produces exactly one notification after
  commit and none after rollback; stale-version update returns `409`.
- E2E (Playwright, two browser contexts): a card moved in one context appears moved in the
  other without reload; a ticket created through the API appears on an open board.

## 8. Resolved questions

Decided with the owner on 2026-11-12:

1. **Concurrent edits:** the second writer gets a `409` and is shown the newer version.
   No field-level merging in v1.
2. **Presence:** not in v1.

## 9. Client rules

How an open board, and the backlog, follow the stream (WT-18). The rules both share live
in one core with no React (`src/components/live-sync/live-sync.ts`); the board's module
(`src/components/board/board-sync.ts`) adds its column reads, the backlog's
(`src/components/backlog/backlog-sync.ts`) its placement of rows, and both their open
sprints (rule 10). Each module's tests check the rules at its commands and its API port;
the hooks only wire the stream, the timers and the task page to them (`useLiveSync`).

1. **The first load waits for the stream.** The board loads once the stream is open, or
   after 3 s without it, and loads again when it opens after that fallback load. Every
   reconnect loads the whole board (section 4).
2. **The hold.** While a person drags a card or their move is being saved, events wait in
   a queue and are applied, in order, once it ends. A load that was running when the hold
   began is dropped, and the board loads once after it. A task or column read that
   returns during a hold is not applied: it is read again once the hold ends (WS-123).
3. **The overflow.** Past 200 held events the queue is dropped and the board loads once
   instead; a held `column.changed` also loads the board instead of applying the queue.
4. **One load at a time.** A load asked for while one runs loads once more after it, and
   only the newest result (or error) is applied. Events that arrive during a load wait
   for it and then meet its snapshot through the version rule; a `column.changed` asks
   for one more load.
5. **The version rule** (section 4). An event or a read is taken only when its version is
   newer than the card's. A `task.updated` with the version held reads the task for its
   sub-task progress only (WS-135).
6. **One read per task, one per column.** A task read asked for while one runs reads once
   more after it. A task whose order may have changed, or that changed column, is placed
   by reading its column, one read per column at a time; a column read that a later change
   to that column or a load overtook is read again, so the board never goes back in time
   (WS-113, WS-123). A failed read loads the whole board.
7. **Task-page changes take the same path.** A change saved or deleted on the task page,
   over the board, is held, checked against the version rule and placed exactly as an
   event's read is; a task the board does not show is left to its stream event.
8. **Own moves.** A dropped card shows at once; the move's answer is placed in the column
   it names, even during its own hold. A failed move loads the whole board, then says why.
9. **The backlog follows rules 1 to 5, 7 and 8** from the same core, the board becoming
   the backlog: a task read or a task-page change that returns or arrives during a hold
   waits, and a read is applied only when it is newer than the row, so no slow read puts
   the backlog back in time (WS-163). It places a task its own way instead of rule 6's
   column reads: a task on the board leaves it, a task it holds whose order cannot have
   changed is replaced in its row, and a task that arrived or may have moved within it
   loads the whole backlog, which rules 2 and 4 protect. A `column.changed` reads the
   columns only, and is held like any event.
10. **The open sprints are a part of the view** (WS-148, WS-205). On a project with
    sprints, the board and the backlog each read their active and planned sprints as a
    **part**: a piece of the view's snapshot read on its own
    (`src/components/live-sync/part.ts`, the sprints' rules in `open-sprints.ts`), so a
    failed sprint read never makes the view an error. The part is read at the view's
    open, fallback and reconnect (rule 1), at once on `sprint.changed`, and at most once a
    second after task events and `column.changed`, one read at a time with one more when a
    reason arrived during it. It hears events as they arrive; only its answers wait for the
    view's one hold (rule 2), a drag or a move being saved. An answer never shows an older
    version of a sprint than the one shown, nor undoes a sprint the page created, changed
    or deleted after the read was asked. A read that finds another active sprint, or none,
    loads the whole view. A failed first read is the sprints' error; a failed later one
    keeps them and marks them as possibly old. Turning sprints on or off drops all of it,
    and reads at once if the view has had its first trigger; the board then loads again.
