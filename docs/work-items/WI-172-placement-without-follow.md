# WI-172 — Sprint placement without the task-change module's copies

- Status: Proposed (a small change; the owner approves it with WS-172, recorded on this
  line)
- Work-track: none (a follow-up of WT-20: WS-169 follow-up 1)
- Depends on: [WI-169](WI-169-task-change-create.md)
- Work-spec: [WS-172](../work-specs/WS-172-placement-without-follow.md)

## What to build

Since WI-168 and WI-169, the task-change module decides the sprint rules for every write
that asks for a sprint of its own choosing: creating a task and updating one. `placeFor`
in `src/server/services/sprint-placement.ts` still repeats three of those rules, run only
when the caller does not pass `follow: true`:

- a sprint on a project without sprints is refused;
- a sub-task asking for a sprint other than its parent's is refused;
- a task of a completed sprint asking to leave it is refused.

Those checks can no longer fail. This item removes them, and with them the `follow` flag of
`Wanted`, so placement only decides where a task goes and the rules live in one place. No
behaviour that a client can see changes: every request refused today is still refused with
the same problem, by the task-change module.

## Acceptance criteria

- [ ] `placeFor` no longer refuses a sprint as disabled, as not the parent's, or as leaving
      a completed sprint; `Wanted`'s `sprint` kind has no `follow` field.
- [ ] Every caller that passed `follow: true` asks for the same sprint without it, and
      places its tasks as before.
- [ ] Creating or updating a task with a sprint on a project without sprints, a sub-task
      with a sprint other than its parent's, and a task leaving a completed sprint are each
      still refused with the same status, problem code and field, through the API.
- [ ] WS-168's test "asks for the sprint sent, or a new parent's to follow, or nothing" no
      longer mentions `follow`, and still asks what it asked before.

## Notes

Found by the WI-169 session while reading, not run (WS-169, follow-up 1). The owner chose on
2026-12-05 to do it as its own work-item. It changes a test of WI-168, which is why it was
not done inside WI-169.
