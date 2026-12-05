# WS-169 — Task creation decided by the task-change module

- Status: Done (approved within WT-20; done on 2026-12-05)
- Work-item: [WI-169](../work-items/WI-169-task-change-create.md)
- Canonical docs: [0003 task management](../canonical/0003-task-management.md) section 9,
  [0004 API conventions](../canonical/0004-api-conventions.md) section 8

## Approach

WT-20 decisions 6 to 8 apply as written, on the module WS-168 built. This spec settles what
the track leaves to this item.

**What the code does today** (`createTask`, `tasks.ts` 999-1129 on `main` 102e63b). After
the permissions and the project's lock (`claimTaskNumber`), it refuses, in this order:

1. a sprint in a project without sprints (`409 sprints_disabled`);
2. a column the input names, or without sprints the first column, that is not the
   project's (`400` on `columnId`);
3. a team that does not exist (`400` on `assigneeTeamId`);
4. an account that is not a person (`400` on `assigneeAccountId`) or is disabled
   (`409 account_inactive`);
5. a parent that is missing, of another project, a sub-task (all `400` on `parentId`), or
   has 100 live sub-tasks (`409 too_many_subtasks`);
6. a sub-task's `epicId` other than the parent's (`400` on `epicId`);
7. a parent in a completed sprint (`409 sprint_completed`);
8. with no parent, an epic not of the project (`400` on `epicId`);
9. a label not of the project (`400` on `labelIds`);
10. in `createWanted`, a sprint other than the active one with a column, or the active
    sprint with `columnId: null` (`400` on `sprintId`);
11. inside `placeFor`, before any read, a sub-task's sprint other than its parent's (`400`
    on `sprintId`); `placeFor`'s other checks before its reads (sprints disabled, leaving
    a completed sprint) cannot fail here, rules 1 and 7 having passed;
12. inside `placeFor`, after its reads: a sprint not of the project or completed (`400`),
    a column with no active sprint (`409 no_active_sprint`), a sub-task's column off its
    parent's sprint (`409 subtask_follows_parent`).

"Only bugs have a severity" is refused by the request schema before the service runs; it
stays there (decision 7).

Rule 12 belongs to sprint placement, which the track leaves where it is, as WS-168 did
with its rule 6. Rules 1 to 11 and the severity rule move to the module.

**The module** gains two functions, the update's pair for a creation, because placement
sits between the rules and the values here too:

- `checkCreate(input, facts)` decides rules 1 to 11 in today's order and answers the
  parent, what to ask `placeFor` and the labels by name, or a refusal. Its facts: the project, whether it uses
  sprints and its active sprint, the column as read (rule 2), and for each named thing the
  input sends what the service read: whether the team exists, the person, the parent and
  its live sub-task count, whether the epic is the project's, the project's labels among
  `labelIds`. `createWanted` moves into it, with its message.
- `decideCreate(input, facts)` decides the severity rule and answers the new task's
  values (`TaskValues`, as for an update: a sub-task's epic is its parent's, the sprint is
  the placement's). Its facts: the parent and the placement.

The column is a fact so that rule 1, which the module decides, still comes before it.
The service reads the column as today (with its lock) but no longer throws; a column it
did not find is refused by the module in rule 2's place. `NOT_A_COLUMN` is exported so
`moveTask` uses the same message.

**Written once.** The rules both writes share become helpers both use: the parent's
checks (`parentRule`, given no task id and no sub-tasks for a creation), the sub-task's
epic, the parent in a completed sprint, the sprint rule (`sprintRule`, given the task's
sprint before the write: none for a creation), severity, and the team, person, epic and
label checks. `decideUpdate` and `checkUpdate` call the same helpers, deciding the same
rules in the same order as now.

**The service keeps** the permissions, the lock order (project, column, first column,
active sprint, parent), the reads, `placeFor`, the insert, the labels, the "created"
history entry (its fields are out of scope), the events and the parent announcement. Its
reads of the facts are plain reads that do not throw, taken before the module is asked:
a creation refused by an earlier rule may read a team, person, parent, epic or labels it
then does not use, and, with a column not found, takes the active sprint's and the
parent's locks before it is refused. No lock is added or moved.

**Removed from the service**: `checkedParent`, `assertTeam`, `assertAssignablePerson`,
`assertEpic`, `projectLabels`, `createWanted` (with its message), and the sub-task epic,
completed sprint and sprints-disabled checks of `createTask`. `placeFor`'s checks of a
`sprint` asked without `follow` stay, and can no longer fail: see Deviations.

## Files

| Path                                                     | Change                                                                |
| -------------------------------------------------------- | --------------------------------------------------------------------- |
| `src/server/services/task-change.ts`                     | modify: `checkCreate`, `decideCreate`, the shared rule helpers        |
| `src/server/services/task-change.test.ts`                | modify: the create rules at the module's interface                    |
| `src/server/services/tasks.ts`                           | modify: `createTask` reads facts, asks the module; the copies removed |
| `src/server/services/project-access.integration.test.ts` | modify: classify the new exports, as WS-168                           |
| `CHANGELOG.md`                                           | modify                                                                |

## Data model changes

None.

## API contract

None. Every creation is accepted or refused as today, with the same problem.

## Seams

- **The task-change module, at its interface** (unit): plain input and facts in, the
  answer out. Catches rules 1 to 11, the severity rule, the order of the rules, the
  placement asked and the new values. Misses the locks, the reads and the writes.
- **The task service, against PostgreSQL** (integration, existing, unchanged): every
  `createTask` call and the creation route's tests. Catch the locks, the reads feeding the
  module, rule 12, history, events and the parent announcement.

## Test plan (written first, in this order)

All in `task-change.test.ts`; each rule test checks the refusal's code and, for a `400`,
its path and message.

| #   | Level       | Test                                                                                             | Covers criterion |
| --- | ----------- | ------------------------------------------------------------------------------------------------ | ---------------- |
| 1   | unit        | "refuses a sprint without sprints, before the column"                                            | 1, 3             |
| 2   | unit        | "refuses a column it did not find, before the team"                                              | 1, 3             |
| 3   | unit        | "refuses a team that does not exist, and a person who is not one or is disabled"                 | 1, 3             |
| 4   | unit        | "refuses a parent that is missing, of another project, a sub-task, or too full"                  | 1, 3             |
| 5   | unit        | "refuses a sub-task's epic other than its parent's, and a parent in a completed sprint"          | 1, 3             |
| 6   | unit        | "refuses an epic of another project, and a label not of the project"                             | 1, 3             |
| 7   | unit        | "refuses a column with a sprint other than the active one, and the active sprint in the backlog" | 1, 3             |
| 8   | unit        | "refuses a sub-task's sprint other than its parent's"                                            | 1, 3             |
| 9   | unit        | "asks for the column, the sprint sent, the backlog, or the parent's sprint to follow"            | 1, 3             |
| 10  | unit        | "refuses a severity on a task that is not a bug"                                                 | 1, 3             |
| 11  | unit        | "answers the new task's values: defaults, the parent's epic and the placement's sprint"          | 1, 3             |
| 12  | integration | every existing integration test, unchanged                                                       | 4                |

Criterion 2 (no copy left in the service) is checked by review of `createTask`; the existing update tests of the module (WS-168) keep passing on the shared
helpers.

## Risks and open questions

None for the owner: the track decided every choice above.

- Rule 2 is a fact the track's list of facts does not name; it is the read the service
  already makes, passed on so that rule 1 keeps its place. The alternative, the service
  refusing the column itself, would refuse a request with both a sprint in a project
  without sprints and a wrong column on the column, not on the sprint.
- The unit tests cannot see a fact the service forgets to read; a missing fact refuses,
  so such a bug fails an integration test.

## Deviations

- **`placeFor`'s copies of the sprint rule stay.** The approach first removed `placeFor`'s
  checks of a `sprint` asked without `follow` (sprints disabled, leaving a completed
  sprint, a sub-task's sprint other than its parent's), and `follow` with them, since the
  module now decides them for both writes before `placeFor` runs. Dropping `follow` breaks
  WS-168's unit test "asks for the sprint sent, or a new parent's to follow, or nothing",
  which pins it; changing an existing test is the owner's decision (template), and sprint
  placement is outside the service the work-item names. So `sprint-placement.ts` is not
  touched: its checks still run and cannot fail. Follow-up 1.

## Implementation record

- **Reproduced first:** nothing is broken; this is a refactor. The baseline is the
  existing integration suite on `main` 102e63b, all green.
- **Red:** 94738f5. `task-change.test.ts`: the 11 new tests failed
  (`checkCreate is not a function`); the 16 of WS-168 passed.
- **Green:** cbf7d3a. Review fixes on top (one comment), with the changelog and this record.
- **Existing tests changed:** none, but two classification lines in
  `project-access.integration.test.ts` (`checkCreate`, `decideCreate` internal and pure, as
  WS-168 did). A first Green that dropped `follow` failed WS-168's test "asks for the
  sprint sent, or a new parent's to follow, or nothing"; it was reverted, not the test
  (first deviation).
- **Quality gate** (Docker PostgreSQL on 5433, `DATABASE_URL` set to it):
  - A first `pnpm test` failed on every integration file with `28P01` (the committed
    `.env.test` points at 5432, where a native PostgreSQL refuses `opanel`); rerun with
    `DATABASE_URL` on 5433.
  - cbf7d3a: `pnpm check` passed; `pnpm test` 3603 passed (282 files); `pnpm test:e2e`
    163 passed, alone (the shared `E2E-LOCK.md` held).
  - 1110fd2 (a comment, docs and the changelog on top): `pnpm check` passed; `pnpm test`
    3603 passed.
  - 84d99b9 (rebased on `origin/main` 43f108d, which added WI-171's avatars): `pnpm check`
    passed; `pnpm test` 3608 passed (283 files); `pnpm test:e2e`, alone, failed once on
    `live-board.spec.ts` "a card moved in one browser moves in the other" (2 s poll), then
    on `search-flow.spec.ts` (sort) and `security-headers.spec.ts` (nonce report), each
    passing when run alone; a third full run passed, 165. No other Playwright ran then.
- **Review** (`/code-review` against `main` 102e63b): no hard violation; the spec review
  found no creation accepted or refused differently, in the same order, and no change to
  updates. Answered:
  - `createTask`'s `parent` re-derived from `parentRow`: a comment now says the module
    accepts the parent and the service keeps its full row for placement and the insert.
  - `labelsRule` answers `Refused | NamedLabel[]`, told apart by `Array.isArray`: kept; the
    labels are what the rule hands back, and a wrapper kind for one rule adds a type for
    two call sites.
  - `placeFor` still checks what `createWanted` now checks: the first deviation and
    follow-up 1.
  - `decideCreate` and `decideUpdate` both list every field: kept, each with
    `satisfies Record<TaskFieldName, unknown>` so a new catalogue field fails to compile
    in both; their defaults differ.
  - The insert copies `values` field by field: kept; the insert also takes columns the
    catalogue does not hold (project, number, position, reporter).
  - The four `x === undefined ? undefined : await read(…)` facts, read before any rule:
    kept, as WS-168's answer; the spec accepts the extra reads on refused creations.
  - `feat:` on a behaviour-preserving change: kept, as WI-167 and WI-168's commits.

## Follow-ups

1. **Remove `placeFor`'s copies of the sprint rule, and `follow`** (read, not run): the
   three checks under `wanted.follow !== true` in `placeWithoutSprints` and
   `placeWithSprints` can no longer fail, the module deciding them for creating and
   updating a task, the only writes that ask a sprint without `follow`. Removing them
   drops `follow` from `Wanted` and changes WS-168's test "asks for the sprint sent, or a
   new parent's to follow, or nothing": the owner's call.

From `/retro`, followed by hand (it is user-invoked); proposals for the coordinator, none
run:

2. **Name the test database URL in the brief** (navigation). The committed `.env.test`
   points at 5432; on this machine the Docker PostgreSQL is on 5433, so the first
   `pnpm test` failed on `28P01` until `DATABASE_URL` was set. The memory note says so, the
   brief did not; `vitest.integration.global.ts` could also name the variable when
   authentication fails.
3. **Ask before a cleanup that touches a test of the item before** (process). Removing
   `follow` looked mechanical but pinned a WS-168 test; reading the previous item's tests
   for the names a spec plans to remove, while writing the spec, would have raised it with
   the owner then rather than as a follow-up.
