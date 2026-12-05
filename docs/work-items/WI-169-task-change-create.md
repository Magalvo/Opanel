# WI-169 — Task creation decided by the task-change module

- Status: Done (with WT-20, approved by the owner on 2026-12-04; done on 2026-12-05)
- Work-track: [WT-20](../work-tracks/WT-20-task-changes.md)
- Depends on: WI-168
- Work-spec: [WS-169](../work-specs/WS-169-task-change-create.md)

## What to build

Creating a task decides its rules through the same task-change module as updating it, so
the sub-task's epic, the completed sprint and "only bugs have a severity" are each written
once. The schema's severity check on create stays, so every creation is accepted or
refused exactly as today.

## Acceptance criteria

- [x] Creating a task decides the parent checks, the sub-task's epic, the completed
      sprint, the severity rule and the team, person, epic and label checks through the module.
- [x] The service's copies of rules the module now decides are gone.
- [x] Each create rule has a unit test at the module's interface, with no database.
- [x] Every existing integration test of creating a task passes unchanged.

## Notes

- WT-20 decisions 6–8 apply.
