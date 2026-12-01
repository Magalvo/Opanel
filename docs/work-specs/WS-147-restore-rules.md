# WS-147 — A restored sub-task follows the sub-task rules

- Status: Done (approved by the owner on 2026-11-30, questions 1 to 4 as recommended; done on
  2026-11-30)
- Work-item: [WI-147](../work-items/WI-147-restore-rules.md)
- Canonical docs: [0003](../canonical/0003-task-management.md) section 7 (amended here,
  proposal P1); [0004](../canonical/0004-api-conventions.md) section 8;
  [WT-09](../work-tracks/WT-09-subtasks-and-links.md) decisions 1, 2, 3, 5 and 9;
  [WS-133](WS-133-subtasks-api.md) sections 3 to 5;
  [WS-145](WS-145-sprint-families.md) section 3 and deviation 1

## Approach

### 1. Starting point, checked against `main` (`b11b50e`)

- `restoreTask` (`src/server/services/tasks.ts`) takes the project exclusively, so no other
  task write of the project runs beside it. It clears the parent when it is deleted and, in
  a project with sprints, when the parent is now a sub-task or is in a completed sprint that
  the task is not recorded in (WS-145).
- Without sprints, a parent that became a sub-task meanwhile is kept, so the task comes back
  two levels deep. WI-145 has a test that states this, by the owner's choice.
- It does not count the parent's live sub-tasks, and writes neither `epic_id` nor an entry
  for it (both read in the code, not reproduced).
- `checkedParent` refuses the same cases when a parent is set, with a `400` or
  `409 too_many_subtasks`. `MAX_SUBTASKS` and `liveSubtasks` are there to be used.
- Project settings announce "was restored to its column" from the task **before** the
  restore (`deleted-tasks-section.tsx`), so the sentence is wrong when the sprint rules
  placed it elsewhere (read in the code).
- Deleting a parent is refused while it has live sub-tasks, so a restored task never has any.

### 2. The rule

`restoreTask` decides the parent before the place, in every project. The task comes back
under its parent when all of these hold, and as a normal task otherwise:

1. the parent is live (as today);
2. the parent has no parent of its own (WT-09 decision 1);
3. the parent has fewer than 100 live sub-tasks (WT-09 decision 3);
4. in a project with sprints, the place of WS-145 section 3 does not detach it (as today).

Rules 2 and 3 are read after the locks. The live parent's row is locked with the task's, in
id order, with sprints or without; the order of `sprint-placement.ts` is kept.

Coming back as a normal task is the same for every reason: `parent_task_id` is cleared, one
`field_changed` entry on `parentId` records it, the epic stays as it was, and the task is
placed as a task with no parent.

### 3. The epic

A task that comes back under its parent takes the parent's `epic_id`, in the same update,
with a `field_changed` entry on `epicId` when it changes, after `restored` and before the
place's entries. A closed epic is taken too, as a sub-task's epic always is its parent's.

### 4. What people read

The settings' sentence is made from the answer of the restore: "OPA-12 was restored to the
backlog." or "… to In progress.", and, when the task lost its parent, "It is no longer a
sub-task." The list's item names the parent it had, so nothing else is read for it.

The answer has only the column's id. When it has one, the section reads the project's columns
after the restore and names it; when that read fails, or the column is gone, it says "… was
restored to its column.", which is no error. A restore to the backlog reads nothing (owner's
answer on 2026-11-30).

### 5. Proposal P1 — doc 0003 section 7

Replace "a sub-task restored after its parent was deleted becomes a normal task" with: "A
sub-task restored under its parent takes its epic. It becomes a normal task when its parent
was deleted, became a sub-task, already has 100 sub-tasks, or is in a completed sprint
without it."

## Files

| Path                                                                    | Change                                |
| ----------------------------------------------------------------------- | ------------------------------------- |
| `src/server/services/tasks.ts`                                          | modify: `restoreTask`                 |
| `src/server/services/task-restore.integration.test.ts`                  | create: tests 1 to 7                  |
| `src/server/services/sprint-families.integration.test.ts`               | modify: the test that states option A |
| `src/components/projects/deleted-tasks-section.tsx` and its test        | modify: test 8                        |
| `src/lib/schemas/tasks.ts`, `docs/api/openapi.json`, `document.test.ts` | modify: the description, test 9       |
| `docs/canonical/0003-task-management.md`                                | modify: P1                            |

## Data model changes

None. No stored data is repaired (question 3).

## API contract

`POST /api/v1/tasks/{taskId}/restore`: no shape, code or permission change. It may answer a
task with no parent, or with another epic, in the cases of sections 2 and 3, and its
description says so.

## Test plan (written first, in this order)

Tests 1 to 6 run in a project with sprints and in one without.

| #   | Level       | Test                                                                                                                          | Covers criterion |
| --- | ----------- | ----------------------------------------------------------------------------------------------------------------------------- | ---------------- |
| 1   | integration | the parent became a sub-task: no parent, the entry, the version, the events; moving the top task leaves it where it is        | 1                |
| 2   | integration | the parent has 100 live sub-tasks: no parent; with 99 it comes back under it; deleted ones do not count                       | 2                |
| 3   | integration | two deleted sub-tasks restored at once, with 99 live: one under the parent, the other a normal task, 100 live                 | 2                |
| 4   | integration | the parent's epic changed, was cleared or was set meanwhile: the task has it, with its entry; the same epic writes none       | 3                |
| 5   | integration | each reason to come back as a normal task keeps the task's own epic, and writes one `parentId` entry                          | 1, 2, 3          |
| 6   | integration | as today: the parent deleted, no parent, a task that is not deleted, an archived project, a Member refused                    | 4                |
| 7   | integration | a restore beside an attach to the same parent, and beside making the parent a sub-task: no deadlock, and the three rules hold | 1, 2             |
| 8   | unit        | the settings' sentence: the column or the backlog of the answer, and "It is no longer a sub-task."                            | 5                |
| 9   | unit        | the OpenAPI document's description                                                                                            | 6                |

Tests 1 (without sprints), 2, 3, 4 and 8 must fail on today's code; one that passes is raised
with the owner, because section 1 is then wrong. The only existing test that may change its
expectation is WI-145's statement of option A.

## Risks and open questions

Questions for the owner, each with a recommendation:

1. **Nesting without sprints.** **Recommend: detach in every project (section 2).** This
   replaces, for new restores, the option A of WI-145, which left it for this item.
2. **A parent that already has 100 sub-tasks.** **Recommend: the task comes back as a normal
   task**, as for every other reason, so a restore always works. The alternative is
   `409 too_many_subtasks`, which keeps the relation but leaves the task deleted until
   someone detaches another.
3. **Tasks already nested, over the limit or with an old epic.** **Recommend: no data
   migration.** There is no release, and it takes an unusual sequence. A person fixes a nested task by
   clearing its parent, and an old epic by detaching the sub-task and attaching it again,
   which copies the parent's. The
   alternative is a migration that detaches nested tasks, with entries that name nobody.
4. **The epic.** **Recommend: the restored task takes the parent's (section 3)**, as WT-09
   decision 2 says, even when the parent's epic is closed.

Risks:

- **A lost relation is easy to miss** after a restore; the settings' sentence and the history
  say it.
- **Counting 100 sub-tasks** adds one indexed read to the restore of a sub-task.
- **Links, labels and comments** are not touched by this item.

## Implementation record

- Red (1c00587): tests 1 to 9. 33 tests failed, on the rule each states: 22 in
  `task-restore.integration.test.ts`, 9 in `project-settings.test.tsx`, one in
  `document.test.ts`, and the statement of option A. Every case section 1 calls broken failed.
  The sub-cases of tests 2, 4 and 8 that passed are controls that must not change: 99 live
  sub-tasks, the same epic, a parent kept. Before the commit, a first run also failed on an
  error of the tests' own helper, which named an invalid position; it was fixed and run again.
- Green (c2eaf2c): `restoreTask`, the settings' sentence, the description and P1. The lock on the
  live parent's row is now taken without sprints too, which a test observes; the order of
  `sprint-placement.ts` is kept.
- Test 8 is in `project-settings.test.tsx`, where the section's tests already were.
- The only existing service test that changed is WI-145's statement of option A. In
  `sprint-families.integration.test.ts`, the test of an already nested task is unchanged but for
  its comment.
- Gate on 2026-11-30 (Windows 11, Compose PostgreSQL on port 5433). Every run, by commit:

  | Run | Commit  | check   | db:generate | openapi:generate | Vitest       | e2e        |
  | --- | ------- | ------- | ----------- | ---------------- | ------------ | ---------- |
  | 1   | 3991b81 | stopped | not run     | not run          | not run      | not run    |
  | 2   | de11412 | pass    | no diff     | no diff          | 3175 of 3175 | 150 of 150 |

  de11412 holds the code to merge, with `origin/main` (f98a87d) taken in; this record
  and a commit that changes only a comment in `sprint-activation.ts` follow it, the latter with
  `pnpm check` run and passing. Run 1 was stopped during `pnpm check`, to take in that `main`. No test failed in
  either run.

## Deviations

1. **Three existing assertions changed their sentence** (owner's answer on 2026-11-30):
   `project-settings.test.tsx`, `tests/e2e/projects.spec.ts` and `tests/e2e/live-board.spec.ts`
   said "was restored to its column." and say "was restored to To do.". No timing, step or other
   assertion changed. The spec did not list the two end-to-end files.
