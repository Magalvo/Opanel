# WI-168 — Task updates decided by the task-change module

- Status: Done (with WT-20, approved by the owner on 2026-12-04; done on 2026-12-05)
- Work-track: [WT-20](../work-tracks/WT-20-task-changes.md)
- Depends on: WI-167
- Work-spec: [WS-168](../work-specs/WS-168-task-change-update.md)

## What to build

Updating a task decides its rules in a task-change module with no database access. The
service takes the locks and reads the facts the rules need (the parent and its sub-task
count, the sprint placement, whether the team, person and epic exist and are usable, the
project's labels); the module answers the new values and the history entries, or the rule
that failed; the service writes, records history and events, and cascades. Every update is
accepted or refused exactly as today.

## Acceptance criteria

- [x] Every rule of updating a task is decided by the module: the version, the parent
      checks, the sub-task's epic and sprint, the completed sprint, severity only on bugs,
      the team, person and epic checks, and the labels.
- [x] Each rule has a unit test at the module's interface, with no database.
- [x] The module's history entries follow the catalogue and WI-167's order.
- [x] Every existing integration test of updating a task passes unchanged.
- [x] The service's update keeps its lock order and its writes, and holds no rule the
      module decides.

## Notes

- WT-20 decisions 6 and 8 apply.
