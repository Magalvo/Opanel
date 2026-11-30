# WS-145 — Task families stay in one sprint

- Status: Done (approved by the owner on 2026-11-29, questions 1 to 4 as recommended; done on
  2026-11-30)
- Work-item: [WI-145](../work-items/WI-145-sprint-families.md)
- Canonical docs: [0003](../canonical/0003-task-management.md) sections 6 and 7;
  [0002](../canonical/0002-realtime-sync.md) section 3;
  [WT-10](../work-tracks/WT-10-sprints-and-story-points.md) decisions 5, 6, 8 and 9 and
  proposal P2; [WS-141](WS-141-tasks-in-sprints.md) sections 3, 7 and 8 and deviations 2, 4
  and 7; [WS-142](WS-142-sprint-start-complete.md) section 6

## Approach

### 1. Starting point, checked against `main` (`c0607a6`)

A **family** is a live task with no parent (its **head**) and its live sub-tasks; a task
with neither is a family of one. "Read" below means seen in the code and not yet run.

- `startFirstSprint` (`sprint-placement.ts`) selects, one by one, the live tasks that have a
  column and no active or completed sprint. A parent on the board with a sub-task in the
  backlog, or the reverse, ends in two sprints (audit finding 1; reproduced on 2026-11-29 by
  the session that checked the audit). WS-142 section 6 did not consider families.
- `restoreTask` (`tasks.ts`) calls `placeFor` with `kind: "stay"` and without the parent, so
  a sub-task whose parent changed sprint meanwhile comes back in another one (reproduced
  likewise). WS-141 section 8 did not consider it.
- Once a family is split, moving the parent makes `syncSubtaskSprints` take a done sub-task
  out of a completed sprint's record (reproduced likewise). It starts from a split, so
  preventing splits prevents it.
- With sprints off, `placeWithoutSprints` lets a move to the backlog keep a completed
  sprint. Turning sprints on again leaves that task with the sprint and no column, which
  breaks decision 5 (read).
- With sprints off, a column clears a task's planned sprint, so a sub-task put on the board
  alone leaves its parent's planned sprint (read).
- Creating a sub-task under, or attaching one to, a parent in a completed sprint is already
  `409 sprint_completed`, with sprints on or off.
- `updateProject` holds the project's row, so no task write of the project runs during the
  activation. `restoreTask` takes the project exclusively.

### 2. Turning sprints on

`startFirstSprint` locks the first column, then reads every live task of the project
`for update` (the order of WS-141: project, columns, sprints, tasks). A pure function,
`activationPlan`, decides each family:

| The family                                                         | Where it goes                                                       |
| ------------------------------------------------------------------ | ------------------------------------------------------------------- |
| every member has a column and the same completed sprint            | stays: it is that sprint's record                                   |
| otherwise, at least one member has a column                        | all in "Sprint 1"; columns are kept; the others go to the first one |
| no member has a column, and the head's sprint is planned           | all in that planned sprint; backlog ranks are kept                  |
| no member has a column, and the head's sprint is completed or none | all unscheduled; backlog ranks are kept                             |

- The members with no column go to the bottom of the first column, families by their head's
  place (board order, then backlog order), the head before its sub-tasks.
- "Sprint 1" is created only when a family is in the second row. The last two rows are
  applied either way.
- Only tasks whose sprint, column or position changes are written, through `applyPlaces`: a
  new version, the `moved` and `field_changed` entries, and `task.moved` or `task.updated`.
  A head with a sub-task that changed column also gets `task.updated`, as `announceParents`
  sends.
- `sprint.created` and `sprint.started` are written as today; the latter's `tasks` counts
  every task in "Sprint 1".

The second row takes a partly recorded family out of its completed sprint (question 2). The
sprint's frozen progress is not touched.

### 3. Restoring a sub-task

In a project with sprints, `restoreTask` also locks the first column, before the sprint, and
the live parent's row with the task's, in id order. `placeFor` gets the parent, and its
`stay` branch follows it:

| The parent's sprint | The restored sub-task                                                                           |
| ------------------- | ----------------------------------------------------------------------------------------------- |
| active              | that sprint; its column if it has one, else the bottom of the first column                      |
| planned, or none    | that sprint, or unscheduled; no column; its backlog rank if it has one, else the backlog's end  |
| completed           | stays if it has a column and that same sprint; else it comes back as a normal task (question 3) |

In the last case the parent is cleared, with its `field_changed` entry, as when the parent
is deleted (WT-09 decision 5), and the task is placed by today's `stay` rule. A task with no
parent, a sub-task of a deleted parent, and every task of a project without sprints are
restored exactly as today.

In a project with sprints, a sub-task whose live parent has itself become a sub-task
meanwhile comes back as a normal task (deviation 1): the parent is cleared, with its
`field_changed` entry, and the task is placed as one with no parent.

### 4. What people and docs read

- The settings' notice becomes: "Tasks on the board become 'Sprint 1', with their parents
  and sub-tasks, active from today for 14 days. You can rename it and change its dates in
  the backlog."
- WT-10 decision 6 ("so the board looks the same") gains a dated amendment: the board may
  gain cards, the family members that were in the backlog, and a partly recorded family
  leaves its record. Proposal P2, which item G applies, says "with their parents and
  sub-tasks". WS-142 section 6 and WS-141 section 8 get a line pointing here.

### 5. Guarding the rules

A test helper, `expectSprintRules(projectId)`, reads the database and fails on any live task
that breaks one of WI-145's two rules. Tests 2 to 9 call it after every step that leaves
sprints on.

## Files

| Path                                                               | Change                             |
| ------------------------------------------------------------------ | ---------------------------------- |
| `src/server/services/sprint-activation.ts`                         | create: `activationPlan`, pure     |
| `src/server/services/sprint-activation.test.ts`                    | create: test 1                     |
| `src/server/services/sprint-placement.ts`                          | modify: `startFirstSprint`, `stay` |
| `src/server/services/tasks.ts`                                     | modify: `restoreTask`              |
| `src/server/services/sprint-families.integration.test.ts`          | create: tests 2 to 9, the helper   |
| `src/components/projects/sprints-section.tsx` and its test         | modify: test 10                    |
| `tests/e2e/sprints-ui.spec.ts`                                     | modify if it reads the notice      |
| `docs/work-tracks/WT-10-…`, `docs/work-specs/WS-141-…`, `WS-142-…` | modify: section 4                  |

## Data model changes

None. No stored data is repaired (question 4).

## API contract

No shape, code or permission changes. `PATCH /api/v1/projects/{projectId}` with
`sprintsEnabled: true` may move family members onto the board, and
`POST /api/v1/tasks/{taskId}/restore` may answer a sub-task in another sprint or column, or
with no parent.

## Test plan (written first, in this order)

| #   | Level       | Test                                                                                                                                                     | Covers criterion |
| --- | ----------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------- |
| 1   | unit        | `activationPlan`: every combination of head and sub-task over a column or none, and no, planned, same completed or other completed sprint                | 1, 2, 3          |
| 2   | integration | activation: parent on the board with a sub-task in the backlog, and the reverse; order in the first column; entries, versions, events, the audit's count | 1, 6             |
| 3   | integration | activation: a family in the backlog keeps the head's planned sprint or is unscheduled; with only such families, no "Sprint 1"                            | 1, 4             |
| 4   | integration | activation: a wholly recorded family is not written; a partly recorded one joins "Sprint 1"; the completed sprint's frozen progress is unchanged         | 2, 6             |
| 5   | integration | sprints off, a recorded task moved to the backlog, sprints on: it is unscheduled, alone and in a family                                                  | 3                |
| 6   | integration | restore: each row of section 3, with and without a column, the parent having moved, started or completed meanwhile; entries, version, events             | 5, 6             |
| 7   | integration | restore: a sub-task deleted before sprints were turned on; a head, a sub-task of a deleted parent and a project without sprints, as today                | 5, 8             |
| 8   | integration | both rules after every write path: create, attach, detach, edit, move, delete, restore, start, complete, delete sprint, off and on, with sub-tasks       | 7                |
| 9   | integration | an activation and a restore, each run beside a move of the parent: no deadlock, and both rules hold                                                      | 7                |
| 10  | unit        | the settings' notice                                                                                                                                     | 9                |

The cases of tests 2 to 6 that section 1 calls broken must fail on today's code first; one
that passes is raised with the owner, because section 1 is then wrong. Existing tests change
only where they state the old rule, and the implementation record lists each.

## Risks and open questions

Questions for the owner, each with a recommendation:

1. **A family only partly on the board when sprints are turned on.** **Recommend: all of it
   joins "Sprint 1" (section 2).** Nothing disappears and decision 9 holds, but the board
   may gain cards. The alternatives are refusing with a `409` that lists the families, which
   leaves the Manager to fix each by hand, or sending the family to the backlog, which hides
   cards.
2. **A family only partly in a completed sprint.** **Recommend: it leaves the record and
   joins "Sprint 1"**, as moving any recorded task takes it out (WT-10 decision 8); the
   frozen progress stays. A done card may come back to the board. The alternative is adding
   the rest to the record, which WS-141 deviation 2 refuses everywhere else.
3. **Restoring a sub-task whose parent is in a completed sprint it is not recorded in.**
   **Recommend: restore it as a normal task**, as with a deleted parent. The alternative is
   `409 sprint_completed`, which keeps the task deleted until the parent is reopened.
4. **Families already split.** There is no tagged release, and the web app can turn sprints
   on only since WI-144. **Recommend: no data migration.** Moving the parent to another
   sprint takes its sub-tasks along. The alternative is a migration that repairs them.

Risks:

- **The activation reads every live task of the project**, where it read the board only,
  and writes only what changes. The implementation record gives the time for 5 000 tasks.
- **More rows per activation** may reach the parameter limit of audit finding 4 sooner (the
  check saw 10 900 tasks pass and 11 000 fail); batching is that finding's own work-item.
- **A path not listed in WS-141 section 1** could still break a rule; test 8 guards the
  listed ones only.

## Implementation record

- Red (980ab82): tests 1 to 10. 35 tests failed, and test 1's file on its missing module. Every
  case section 1 calls broken failed on a rule of WI-145, as `expectSprintRules` reported it;
  the cases that passed are the ones that must not change, plus a restore of a sub-task
  deleted on the board whose parent is in the backlog, where today's rule already agreed.
  9135a59 gives test 8's walks a 30-second timeout (the longest took 4.8 s before any fix,
  against a default of 5) and fixes lint.
- Both cases that section 1 only deduced from the code are reached through the services:
  - _A parent in a completed sprint's record with a sub-task on the board in no sprint_:
    sprints on; a parent and its sub-task planned in "Old"; start it, move both to Done,
    complete it; sprints off; move the sub-task to the backlog with `sprintId: null`, then to
    a column. Turning sprints on put the sub-task in "Sprint 1" and left its parent in "Old".
  - _A recorded task moved to the backlog_: the same up to sprints off; move the task to the
    backlog, where it keeps "Old". Turning sprints on left it there, with no column.
- Green (877b3b5): `activationPlan` in `src/server/services/sprint-activation.ts`;
  `startFirstSprint`, and the restore's branch `stayWithParent`, in `sprint-placement.ts`;
  `restoreTask`; the settings' notice. The entries of an activation are `moved`, then
  `field_changed`, as at a start or completion; only a task that changes column has both.
- Deviation 1: red ff9401b (6 tests failed), green fc3f2b8, which detached in every project;
  then red e70e900 and green dcb044a, which keep it to projects with sprints. In that red run
  a second test timed out after 5 s, while the end-to-end run of a stopped gate was still going;
  it passed in the next run, unchanged.
- Existing tests changed, each only where it states the old rule: the notice's sentence in
  `sprints-section.test.tsx` (test 10), and one line in `project-access.integration.test.ts`,
  which requires every exported service function to be classified (`activationPlan`).
  `tests/e2e/sprints-ui.spec.ts` reads only the notice's first words, so it did not change.
- 5 000 tasks, three runs of the activation, measured in a test that was not committed: all
  on the board, 1.2 s (1.2 s before this change too); 1 000 parents on the board and their
  4 000 sub-tasks in the backlog, 1.9 s; 5 000 tasks of which 2 500 join, 1.0 s.
- Gate on 2026-11-30 (Windows 11, Node 24.18.0, pnpm 10.28.0, Compose PostgreSQL on port 5433).
  Every full run, by commit:

  | Run | Commit  | check | db:generate | openapi:generate | Vitest       | e2e        |
  | --- | ------- | ----- | ----------- | ---------------- | ------------ | ---------- |
  | 1   | 7f6062b | pass  | exit 1      | no diff          | 3108 of 3108 | 150 of 150 |
  | 2   | d39d3bd | pass  | no diff     | no diff          | 3108 of 3108 | 149 of 150 |
  | 3   | ff6cde0 | pass  | no diff     | no diff          | 3107 of 3108 | 149 of 150 |
  | 4   | ff6cde0 | pass  | no diff     | no diff          | 3108 of 3108 | 150 of 150 |

  ff6cde0 holds the code to merge, with `origin/main` (98d17f4) taken in; only docs follow it.
  In run 1 `db:generate` lacked environment variables. Three more runs were stopped before they
  ended: on 332a94e when the owner chose option A, on b5ad79f to keep the trace of run 2, and on
  a17bd82 to take in `main`. The branch was pushed at d39d3bd after run 2 by mistake, and the
  pull request was a draft until run 4. No failed test was changed, and none runs code that this
  branch changes.

- The three failures:
  - **Run 2, `live-board.spec.ts:96`**, a card moved in one browser not seen in the other within
    2 seconds (line 111). Known from the trace: the event arrived, and the other board's two
    reads took 657 ms and 1 457 ms, ending about 0.1 s late. Unknown: why the server was slow
    then. The test alone, 25 times per batch: in round 1, no failure on the branch (a17bd82) or
    on `main` (553c4e2), with 1 worker or 4; in round 2, none with 1 worker, and 5 of 25 with 4
    workers on the branch and 5 of 25 on `main`. Of those, line 111 failed once on the branch and
    three times on `main`; the others were timeouts in the drag or a board that did not load.
    The machine was much slower in round 2 (`main` with 1 worker took 7.7 minutes, 2.7 in round
    1). The PostgreSQL log shows suites on `opanel_audit_*` databases, not this branch's, from
    12:49 to 12:54 UTC, inside that round: the likely cause of its failures.
  - **Run 3, `bug-reports.integration.test.ts:249`**, the most recently updated closed bug. It
    then passed 12 of 12 times alone. Known: the PostgreSQL container's clock steps back about
    0.18 s every 30 s (measured), and the test orders two tasks by `updated_at`. Likely: a step
    fell between the two. It was not caught in that run.
  - **Run 3, `live-board.spec.ts:169`**, `ECONNRESET` on the test's own request. Known from the
    trace: the request reused a connection idle for 6.0 s. Likely: the server closed it at that
    moment (Node's 5 s keep-alive plus a 1 s buffer).

## Deviations

1. **In a project with sprints, a restored sub-task whose live parent has become a sub-task
   comes back as a normal task** (owner's decision on 2026-11-30, option A, given in the
   implementing session; it replaces option B, every project, relayed earlier that day). The
   spec did not settle it: delete a sub-task, make its parent a sub-task of a third task,
   restore the first. It came back two levels deep, against WT-09 decision 1, and moving the
   top task then split it from its parent. Found by a probe through the services. Without
   sprints such a restore still nests, as today (criterion 8), so an activation counts a task
   already nested in its head's family (the whole chain), and keeps its parent. No stored
   data is repaired: in a project with sprints, a nested task is still left behind when the
   top task moves.

## Follow-ups

- Restoring a sub-task rechecks neither the limit of 100 sub-tasks nor the parent's epic
  (WT-09 decisions 3 and 2): read in the code, not reproduced, and not changed here. Recorded
  in `docs/README.md`, with the nesting that a restore still allows without sprints.
- Found while running the gate, not changed here: `live-board.spec.ts` reuses an API connection
  that may have been idle for as long as the server's keep-alive; the PostgreSQL container's
  clock steps back on this machine; and `bug-reports.integration.test.ts` orders by `updated_at`,
  which a step back reverses.
