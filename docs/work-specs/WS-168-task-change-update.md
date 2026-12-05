# WS-168 — Task updates decided by the task-change module

- Status: Done (approved within WT-20; done on 2026-12-05)
- Work-item: [WI-168](../work-items/WI-168-task-change-update.md)
- Canonical docs: [0003 task management](../canonical/0003-task-management.md) section 9,
  [0004 API conventions](../canonical/0004-api-conventions.md) section 8

## Approach

WT-20 decisions 6 and 8 apply as written. This spec settles what the track leaves to this
item.

**What the code does today** (`updateTask`, `tasks.ts` 1128-1300 on `main` bdcd034). After
the locks and the read of the locked task, it refuses, in this order:

1. a stale `version` (`409 version_conflict`, with the task as it is);
2. a parent the input names, unless it is the task's parent already (`checkedParent`): no
   live task by that ref, the task itself, another project's task, a sub-task, a task
   that has sub-tasks becoming a sub-task (all `400` on `parentId`), a parent with 100
   live sub-tasks (`409 too_many_subtasks`);
3. an `epicId` other than the parent's on a sub-task (`400` on `epicId`);
4. a new parent in a completed sprint (`409 sprint_completed`);
5. with `sprintId`, inside `placeFor` before any read: without sprints, a sprint
   (`409 sprints_disabled`) or a sub-task's sprint other than its parent's (`400` on
   `sprintId`); with sprints, leaving a completed sprint (`409 sprint_completed`) or a
   sub-task's sprint other than its parent's (`400`);
6. inside `placeFor`, after reading the sprint: not the project's, or completed (`400` on
   `sprintId`);
7. a severity on a task that is not a bug after the write (`400` on `severity`);
8. a new team that does not exist (`400` on `assigneeTeamId`);
9. a new person who is not a person (`400` on `assigneeAccountId`) or is disabled
   (`409 account_inactive`);
10. a new epic, on a task with no parent, of another project (`400` on `epicId`);
11. a label not of the project (`400` on `labelIds`).

Rule 6 belongs to sprint placement (WT-10), which moving, restoring and the sprint paths
share; the track leaves those paths out of scope and lists "the sprint placement" among
the facts the service reads, so rule 6 stays in `placeFor`. Every other rule moves.

**The module** is `src/server/services/task-change.ts`, pure like `sprint-activation.ts`:
no database client, no reads; it imports only types, the shared schemas, the problem
builders of `http/errors.ts` and `task-events.ts`'s pure helper (below). Because the
placement the service reads depends on the parent the rules decide, and rule 6 sits
between rules 5 and 7, an update asks the module twice:

- `checkUpdate(task, input, facts)` decides rules 1 to 5 and answers the parent after the
  write and what to ask `placeFor` (`Wanted`, or none when the place is kept), or a
  refusal. Its facts: whether the project uses sprints, the parent after the write as read
  (the named task's row, or the task's own parent's when `parentId` is not sent), and,
  when the input names a parent, the live sub-task counts of the task and of that parent.
- `decideUpdate(task, input, facts)` decides rules 7 to 11 and answers the new values
  (`Record<TaskFieldName, …>`, as WI-167 typed them), the labels when they change, and the
  history entries, or a refusal. Its facts: the actor, the parent from `checkUpdate`, the
  placement, and, for each named thing the input sends, what the service read: whether the
  team exists, the person (active or not; `null` when no person has that id), whether the
  epic is the project's, and the project's labels among `labelIds`.

A refusal is `{ kind: "refused", problem }` with the same `ApiError` thrown today, or
`{ kind: "stale" }` for rule 1, whose problem carries the task as it is, which the service
reads (`withLinks`) only then. The module's `task` is the locked task read by its column
names (`title`, `due_date`, `sprint_state`, `labels`, …), so the service passes its row as
it is and the catalogue's `column` reads the old value, as in WI-167.

**History entries.** `decideUpdate` answers them in WI-167's order: the changed recorded
fields in catalogue order (not `sprintId`), `labels`, then the place change: "moved", then
`sprintId`. The place change's two entries are built by a new pure
`placeChangeEvents(actor, taskId, before, after)` in `task-events.ts`, which
`recordPlaceChanges` (sprint placement) now uses too, so their shape is written once. The
service records them with one `recordTaskEvents` call instead of two inserts; the rows,
their order and their identity values are the same.

**The service keeps** the lock order, the reads, the label write, the `update` statement
(its set list from the catalogue), recording the entries, the sub-task cascades (epic and
sprint), the events and the parent announcements, unchanged. Its reads of the facts are
plain reads that do not throw. They are taken when the input names the thing, before
`decideUpdate`, where today some are taken only once an earlier rule has passed: an
update refused by an earlier rule may now read a team, person, epic or labels it then does
not use. No lock is added or moved.

**Creation is untouched** (WI-169). It keeps `checkedParent`, `assertTeam`,
`assertAssignablePerson`, `assertEpic`, `projectLabels`, its sub-task epic and completed
sprint checks, and `placeFor`'s rule-5 checks, which an update no longer reaches. The
message constants the two share (`SUBTASK_EPIC`, `MAX_SUBTASKS`) move to the module and
creation imports them, so no message is written twice. WI-169 removes creation's copies of
the rules.

## Files

| Path                                                     | Change                                                                         |
| -------------------------------------------------------- | ------------------------------------------------------------------------------ |
| `src/server/services/task-change.ts`                     | create: the module                                                             |
| `src/server/services/task-change.test.ts`                | create: the rules at the module's interface                                    |
| `src/server/services/task-events.ts`                     | modify: `placeChangeEvents`                                                    |
| `src/server/services/task-events.test.ts`                | modify: `placeChangeEvents`                                                    |
| `src/server/services/sprint-placement.ts`                | modify: `recordPlaceChanges` uses the helper, `SUBTASK_SPRINT` from the module |
| `src/server/services/tasks.ts`                           | modify: `updateTask` reads facts, asks the module                              |
| `src/server/services/project-access.integration.test.ts` | modify: classify the new exports, as WS-167                                    |
| `CHANGELOG.md`                                           | modify                                                                         |

## Data model changes

None.

## API contract

None. Every update is accepted or refused as today, with the same problem.

## Seams

- **The task-change module, at its interface** (unit): plain task, input and facts in, the
  answer out. Catches every rule above but 6, the new values and the history entries with
  their order. Misses the locks, the reads and the writes.
- **The task service, against PostgreSQL** (integration, existing, unchanged): the 129
  `updateTask` calls across 20 files. Catch the locks, the transaction, the reads feeding
  the module, history, events and cascades.
- **`placeChangeEvents`** (unit): the place change's entries, which the existing
  integration tests of moving, restoring and the sprint paths also cover.

## Test plan (written first, in this order)

All in `task-change.test.ts` unless named; each rule test checks the refusal's code and,
for a `400`, its path and message.

| #   | Level       | Test                                                                                                       | Covers criterion |
| --- | ----------- | ---------------------------------------------------------------------------------------------------------- | ---------------- |
| 1   | unit        | "refuses a stale version before any other rule"                                                            | 1, 2             |
| 2   | unit        | "refuses a parent that is missing, the task itself, of another project, a sub-task, or too full" (each)    | 1, 2             |
| 3   | unit        | "refuses making a task with sub-tasks a sub-task"                                                          | 1, 2             |
| 4   | unit        | "keeps the parent it has without checking it again"                                                        | 1, 2             |
| 5   | unit        | "refuses a sub-task's epic other than its parent's, kept or new"                                           | 1, 2             |
| 6   | unit        | "refuses a new parent in a completed sprint"                                                               | 1, 2             |
| 7   | unit        | "refuses a sprint without sprints, leaving a completed sprint, and a sub-task's other sprint"              | 1, 2             |
| 8   | unit        | "asks for the sprint sent, or a new parent's to follow, or nothing"                                        | 1, 2             |
| 9   | unit        | "refuses a severity on a task that is not a bug, and clears it when a bug stops being one"                 | 1, 2             |
| 10  | unit        | "refuses a new team that does not exist; does not check a kept one"                                        | 1, 2             |
| 11  | unit        | "refuses a new assignee who is not a person or is disabled; does not check a kept one"                     | 1, 2             |
| 12  | unit        | "refuses a new epic of another project; a sub-task's epic is its parent's"                                 | 1, 2             |
| 13  | unit        | "refuses a label not of the project; answers the labels only when they change"                             | 1, 2             |
| 14  | unit        | "answers every field's new value, kept when not sent"                                                      | 1, 2             |
| 15  | unit        | "records changed fields in catalogue order, then labels, moved and the sprint"                             | 3                |
| 16  | unit        | "compares story points as numbers and due dates as days"                                                   | 3                |
| 17  | unit        | `task-events.test.ts` "builds a place change's moved entry, then its sprint entry, each only when changed" | 3                |
| 18  | integration | every existing integration test, unchanged                                                                 | 4, 5             |

Criterion 5 (lock order, writes, no rule left in the service) is checked by test 18 and by
review of `updateTask`.

## Risks and open questions

None for the owner: the track decided every choice above.

- Calling the module twice is this spec's reading of decision 6, forced by placement
  depending on the parent; one call would need the placement before the parent rules, or
  `placeFor` split into its pure and its reading halves, which the track leaves out.
- Until WI-169, the rules exist twice: in the module for updates and in `createTask` and
  `placeFor` for creations. WI-169 removes the second copy.
- The unit tests cannot see a fact the service forgets to read; a missing fact refuses (a
  team not read counts as missing), so such a bug fails an integration test.

## Deviations

- **`SUBTASK_SPRINT` moved too.** Approach names `SUBTASK_EPIC` and `MAX_SUBTASKS`; the
  sub-task's sprint message is shared the same way (the module's `sprintRule` and
  `placeFor`, which creation still reaches), so it moved to the module and
  `sprint-placement.ts` imports it. `task-change.ts` imports only the type `Wanted` from
  `sprint-placement.ts`, so there is no cycle at run time.
- **The parent's row and the sub-task counts are read before the version check.** Approach
  says the team, person, epic and label reads move earlier; the parent facts do too, since
  `checkUpdate` decides the version and the parent in one call. They are plain reads under
  the locks already held; a stale update reads them and is refused as before.
- **One more existing test file has new lines**: `project-access.integration.test.ts`
  classifies `checkUpdate`, `decideUpdate` and `placeChangeEvents` as internal and pure, as
  WS-167 did for `recordTaskEvents`. No expectation changed.

## Implementation record

- **Reproduced first:** nothing is broken; this is a refactor. The baseline is the
  existing integration suite on `main` bdcd034, all green.
- **Red:** 155ee4b. `task-change.test.ts` could not load the module (16 tests), and
  test 17 failed (`placeChangeEvents is not a function`).
- **Green:** 7a970a2. Review fixes on top (a comment on the missing-fact defaults, a test
  constant renamed), with the changelog and this record.
- **Existing tests changed:** none, but the classification lines of the third deviation.
- **Quality gate** (Docker PostgreSQL on 5433):
  - bcfe82a (7a970a2 after the rebase): `pnpm check` passed; `pnpm test` 3592 passed (282 files); `pnpm test:e2e` 163
    passed, alone. A first `pnpm test` run, before the classification lines, failed only
    `project-access` (the new exports) and a 5 s timeout in `docs-index.test.ts` that
    passed when run again.
  - 7e27650 (review fixes, rebased on `origin/main` 20efe43, which added only WI-171's
    docs): `pnpm check` passed; `pnpm test` 3592 passed (282 files); `pnpm test:e2e` 163
    passed, alone.
- **Review** (`/code-review` against `main` bdcd034): no hard violation but the missing
  `CHANGELOG.md` line, now added; the spec review found no update accepted or refused
  differently, no other problem, and no different history. Answered:
  - `fieldError` and four messages exist in both `tasks.ts` and the module, `parentRule`
    repeats `checkedParent`, and `assertTeam`/`assertEpic`/`assertAssignablePerson`/
    `projectLabels` only wrap the new readers: creation's copies, kept by design until
    WI-169 (Approach, Risks).
  - The four `typeof input.x === "string" ? await read(…) : undefined` facts: kept
    written out, each reader taking different arguments; a helper would hide which input
    each fact answers.
  - `(subtasks?.ofTask ?? 1)` read as magic: the function's comment now says a count not
    read refuses. The test's `UNDER` is now `UNDER_LIMIT`.
  - `oldValue` only indexes the task: kept for its compile-time check of the catalogue's
    columns (its comment says so), as WI-167's `rowValue`.
  - The module's types use the row's snake_case column names: kept, so the service passes
    its row as it is and the catalogue's `column` reads it.
  - `feat:` on a behaviour-preserving change: kept, as WI-167's commit; the work-item adds
    a module.

## Follow-ups

1. **WI-169 removes creation's copies of the rules** (read, not run): `checkedParent`,
   `assertTeam`, `assertEpic`, `assertAssignablePerson`, `projectLabels`' check, creation's
   sub-task epic and completed sprint checks, `fieldError` in `tasks.ts`, and `placeFor`'s
   rule-5 checks once no write reaches them. Already its scope; listed so it is not missed.

From `/retro`, followed by hand (it is user-invoked); proposals for the coordinator, none
run:

2. **Name the e2e lock's folder in the brief** (navigation). This group's notes folder
   was empty while the previous group's held `E2E-LOCK.md`; a session cannot tell which
   lock other worktrees honour. One shared lock path in `local-test-env` memory would
   settle it.
3. **Start Docker before the gate** (automated checks). Docker Desktop was not running and
   PostgreSQL was recovering when the first `pnpm test` ran; `vitest.integration.global.ts`
   could wait on `the database system is starting up` (57P03) instead of failing.
