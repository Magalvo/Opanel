# WS-172 — Sprint placement without the task-change module's copies

- Status: Done (approved by the owner on 2026-12-05, by merging PR #182; done on 2026-12-05)
- Work-item: [WI-172](../work-items/WI-172-placement-without-follow.md)
- Canonical docs: [0003 task management](../canonical/0003-task-management.md) section 9;
  the placement rule is WT-10 decision 5 and WS-141 section 3

## Approach

WT-20 moved the rules of a task write into the task-change module
(`src/server/services/task-change.ts`): WI-168 for updates, WI-169 for creation. Its
`sprintRule` refuses, before placement runs, a sprint on a project without sprints
(`sprintsDisabled`), a task leaving a completed sprint (`sprintCompleted`), and a sub-task
whose sprint is not its parent's (`SUBTASK_SPRINT` on `sprintId`).

`placeFor` (`src/server/services/sprint-placement.ts`) still runs the same three checks in
its `sprint` case, under `wanted.follow !== true`:

| Where                 | Check                                                  |
| --------------------- | ------------------------------------------------------ |
| `placeWithoutSprints` | a sprint other than `null`: `sprintsDisabled`          |
| `placeWithoutSprints` | a sub-task's sprint not its parent's: `SUBTASK_SPRINT` |
| `placeWithSprints`    | leaving a completed sprint: `sprintCompleted`          |
| `placeWithSprints`    | a sub-task's sprint not its parent's: `SUBTASK_SPRINT` |

Every caller of `placeFor` with `kind: "sprint"` is one of two kinds:

- **Without `follow`:** only the task-change module, for an update
  (`checkUpdate`, after `sprintRule`) and for a creation (the creation's `wanted`, after
  `sprintRule`). The checks repeat what `sprintRule` already refused.
- **With `follow: true`:** a new parent's sprint for a sub-task (task-change, update and
  creation), a restored sub-task following its parent, and the sub-tasks of a family moved
  to a sprint (`tasks.ts` and `sprint-placement.ts`). The checks are skipped.

So the checks never refuse anything. This item:

1. **Proves it first.** Before any change, confirm that the API refuses each of the three
   cases above, for both a creation and an update, with its status, problem code and field.
   Where an existing test already covers a case, name it in the implementation record;
   where none does, add one. These tests must pass on the old code and stay unchanged.
2. **Removes the checks** in both `sprint` cases, and the `follow` field from `Wanted`.
   Every `follow: true` goes from its callers. The `sprint` case then only decides the place:
   the sprint's state, the board or the backlog, the position.
3. **Drops the imports** that only those checks used: today that is `sprintCompleted`.
   `sprintsDisabled`, `SUBTASK_SPRINT` and `sprintError` stay, because the `backlog` case
   still uses them (a planned sprint asked on a project without sprints, and a sub-task's
   backlog sprint). Those `backlog` checks are out of scope: the task-change module does
   not ask for the backlog with a sprint of its own choosing.
4. **Changes WS-168's test** "asks for the sprint sent, or a new parent's to follow, or
   nothing" in `task-change.test.ts`: it keeps its three cases (the sprint sent, a new
   parent's sprint, nothing) and drops the `follow` assertions. The test may be renamed
   "asks for the sprint sent, or a new parent's, or nothing".

If step 1 finds a case that the API does not refuse, or refuses differently, stop and raise
it with the owner: the premise of this item would be wrong.

## Files

| Path                                                  | Change                                                                                                |
| ----------------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| `src/server/services/sprint-placement.ts`             | modify: remove the checks and `follow`, and its own two `follow: true` callers (restore, family move) |
| `src/server/services/task-change.ts`                  | modify: the `wanted` values lose `follow: true`                                                       |
| `src/server/services/tasks.ts`                        | modify: the sub-tasks following their parent lose `follow: true`                                      |
| `src/server/services/task-change.test.ts`             | modify: WS-168's test, as in step 4                                                                   |
| an API route test of task creation and of task update | modify, only where step 1 finds a case not yet covered                                                |
| `CHANGELOG.md`                                        | modify: one line under "Unreleased"                                                                   |

## Data model changes

None.

## API contract

None. Every request keeps its status, problem code and field; the OpenAPI document does
not change.

## Seams

- **The API route handlers** for creating and updating a task (integration, real
  PostgreSQL): the refusals clients see. They catch a rule that only placement enforced.
  They miss nothing this item changes, since no other caller asks for a sprint of its own
  choosing.
- **`placeFor`** (`sprint-placement.integration.test.ts`): where a task goes. Its existing
  tests of placement stay green, except any that asserts one of the removed refusals,
  which moves to the API seam above (recorded under existing tests changed).
- **The task-change module** (`task-change.test.ts`, unit): what each write asks placement.

## Test plan (written first, in this order)

| #   | Level       | Test                                                                                                                 | Covers criterion           |
| --- | ----------- | -------------------------------------------------------------------------------------------------------------------- | -------------------------- |
| 1   | integration | create and update with a sprint on a project without sprints: refused `sprintsDisabled` (passes before and after)    | still refused              |
| 2   | integration | create and update of a sub-task with a sprint other than its parent's: refused `SUBTASK_SPRINT` on `sprintId` (both) | still refused              |
| 3   | integration | update of a task of a completed sprint to another sprint: refused `sprintCompleted` (both)                           | still refused              |
| 4   | unit        | WS-168's test without `follow`: the sprint sent, a new parent's, or nothing                                          | test no longer uses follow |
| 5   | typecheck   | `Wanted` has no `follow`: `pnpm typecheck` fails on any caller still passing it                                      | no `follow` field          |
| 6   | integration | the existing placement, restore and family-move tests stay green unchanged                                           | callers place as before    |

Tests 1 to 3 are characterization tests: they pass on the old code, which is the point.
Test 5 is the red step of the refactor: removing `follow` from `Wanted` first makes every
caller fail to compile.

## Risks and open questions

- **A check that runs on a lock-time read.** `placeFor` runs after the locks of a task
  write (its header comment) and the module's facts come from the same transaction. If
  step 1 shows that a fact the module reads could differ from what placement reads (for
  example, a sprint completed between the two reads), the item stops and asks the owner.
  Recommendation: none expected, since both run in one transaction under the same locks.

## Deviations

- **The `follow: true` callers, named.** The Approach and Files table name the restore and
  the family move as `sprint-placement.ts`'s own two callers. They are in fact
  `unscheduleSprintTasks` (a planned sprint deleted, its tasks unscheduled) and
  `placeStartedSprintTasks` (a started sprint's tasks onto the board); the family move is
  `tasks.ts`'s `syncSubtaskSprints`, and a restore asks `stay`, never `sprint`. Every one of
  them lost `follow: true` as planned; only the names in this spec were wrong.
- **Test 3 for a creation.** A new task has no sprint, so it cannot leave one. The
  characterization test asserts the nearest creation instead: a sub-task under a parent in a
  completed sprint, asking that sprint, is refused `409 sprint_completed` (the module's
  completed-parent rule; placement's copy never fired there, since the sprint asked is the
  task's own).

## Implementation record

- **Step 1, characterization.** Existing coverage through the API, in
  `src/app/api/v1/tasks/[taskId]/route.integration.test.ts`, WS-141 test 22 ("takes sprintId
  on create, edit and move, names it in a 400, and answers the 409 codes"): the update cases
  only (a sub-task's sprint not its parent's, `400` on `sprintId`; leaving a completed sprint
  with `null`, `409 sprint_completed`; a sprint with sprints off, `409 sprints_disabled`).
  No test covered the creation cases. Added to the same file, "the sprint refusals of a task
  write (WS-172)": tests 1 to 3 for creation and update, including leaving a completed sprint
  for another sprint, and both rows of `placeWithoutSprints` (a sprint with sprints off, and
  a sub-task asking `null` while its parent keeps a sprint from before). It passed on the
  old code (commit 167d683) and is unchanged after.
- **Red.** Removing `follow` from `Wanted` made `tsc` fail at all eight places: the three
  checks in `sprint-placement.ts`, its two callers, the two in `task-change.ts` and the one in
  `tasks.ts` (test 5).
- **Green.** The three checks are gone from both `sprint` cases; `sprintCompleted` is no
  longer imported by `sprint-placement.ts`. `sprintsDisabled`, `SUBTASK_SPRINT` and
  `sprintError` stay for the `backlog` case. WS-168's test is renamed "asks for the sprint
  sent, or a new parent's, or nothing" and keeps its three cases; its first one now asserts
  the whole answer with `toEqual` in place of the `not.toMatchObject({ follow })`.
- **Premise.** Both reads happen in one transaction under the same locks, and the update and
  the creation pass placement the same parent row the module checked: no fact could differ.
- **Gate** (on 69dd44d, code unchanged since): `pnpm check` passed; `pnpm test` 3609
  passed (283 files); `pnpm test:e2e` 165 passed on the first run, alone.

### Code review (against `main`)

Standards: no hard violations. Spec: nothing missing, no scope creep, nothing wrong.

- **CHANGELOG line worded for how it is built** (standards). Fixed: it now names the rules
  and stands on its own, without "that module".
- **No failing test before the change** (standards). Answered: this item changes no
  behaviour, so tests 1 to 3 are characterization tests that pass before and after by design.
  The red step is test 5 (the typecheck fails at all eight callers), as the test plan says.
- **Placement trusts its caller for a sprint sent** (standards). Answered: this is the item's
  intent (WT-20: the rules live in the task-change module). Every caller that asks for a
  sprint of its own choosing goes through that module first. The `Wanted` comment says so.
- **The `backlog` case still refuses a sprint** (standards). Answered: out of scope by step 3. The task-change module never asks for the backlog with a sprint of its own choosing.
  Those refusals belong to the move endpoint, and placement is their only place.
- **One long test, a positional `refusal` tuple, setup in raw SQL** (standards). Answered:
  the cases build on one another (a parent and its sub-task, then a completed sprint, then
  sprints off), so they share one scenario. The tuple and the SQL setup follow the WS-141
  test 22 they sit next to (its `code` helper and its `update sprints ... completed`). Each
  `expect` already names its rule in the comment above it.
- **The creation side of test 3 is a substitute** (spec). Answered: a new task has no sprint
  to leave. See the deviation above.

## Follow-ups

From `/retro` on this session, most severe first. None blocks this item.

1. **A bare `docker compose up -d` takes down the shared database** (automated checks). On
   this machine a native PostgreSQL holds 5432. The shared container `opanel-dev-db-1` must be
   published on 5433 (`OPANEL_DB_PORT=5433`). Running the command AGENTS.md section 5 gives,
   without that variable, recreated the container on 5432. It failed to bind, and the
   database was down for every worktree until it was started again with the variable. Proposal:
   a `pnpm db:up` script that reads the port from a gitignored machine-level setting, used
   by AGENTS.md and CONTRIBUTING.md in place of the bare command. Alternatively, have
   `scripts/` refuse to recreate a running container on another port.
2. **A fresh worktree has no `node_modules`** (navigation). The first `pnpm vitest` failed
   with "Command not found". A pointer in CONTRIBUTING's worktree section, "run
   `corepack pnpm install --frozen-lockfile` first", would save the round trip.
3. **Running one integration file by path fails on `[taskId]`** (navigation). Vitest reads
   the brackets as a pattern. `pnpm vitest run --project integration <substring> -t <name>`
   works. That is worth one line in CONTRIBUTING's test section.
4. **The work-spec named callers it had not checked** (coding standards, judgement call).
   WS-172's Files table named the restore and the family move as `sprint-placement.ts`'s
   `follow: true` callers. The real callers were the sprint delete and the sprint start
   (see Deviations). For a work-spec, `/to-spec` or `/implement` could ask that each caller
   be named from a search, not from memory.
