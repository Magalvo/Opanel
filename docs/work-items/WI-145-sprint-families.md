# WI-145 — Task families stay in one sprint

- Status: Done (approved by the owner on 2026-11-29, with WS-145; done on 2026-11-30)
- Work-track: [WT-10](../work-tracks/WT-10-sprints-and-story-points.md) (after item F, before
  item G)
- Depends on: WI-141 (tasks in sprints), WI-142 (starting and completing) and WI-144 (the
  settings' notice), all done
- Work-spec: [WS-145](../work-specs/WS-145-sprint-families.md)

## Outcome

In a project with sprints, two rules of WT-10 always hold: a live sub-task is in its
parent's sprint (decision 9), and a live task has a column exactly while its sprint is
active or completed (decision 5). Turning sprints on and restoring a sub-task, which can
break them today, keep them.

## Acceptance criteria

- [x] Turning sprints on treats a parent and its live sub-tasks as one family: when any of
      them is on the board, all of them join "Sprint 1", those with no column at the bottom
      of the first one; a family wholly in the backlog stays there, in its parent's planned
      sprint or unscheduled.
- [x] A family whose members all have a column and the same completed sprint stays in that
      record; a family only partly in one leaves it, and the record's frozen progress does
      not change.
- [x] A task with no column and a completed sprint, left by a move made while sprints were
      off, loses that sprint when they are turned on.
- [x] "Sprint 1" is created only when at least one family joins it.
- [x] A restored sub-task takes its live parent's sprint and a place that fits it; when its
      parent is in a completed sprint that it is not recorded in, it comes back as a normal
      task.
- [x] Every task changed has its history entries, named after who made the change, a new
      version and its event; turning sprints on writes no task that is already in place.
- [x] Both rules hold after every write path of WS-141 section 1, with sprints turned off
      and on again between the steps.
- [x] A project without sprints restores tasks as it does today, except that a sub-task
      whose parent has become a sub-task comes back as a normal task, as it does with sprints
      (owner's decision on 2026-11-30, WS-145 deviation 1).
- [x] The settings' notice says that parents and sub-tasks come along, and WT-10 decision 6
      and proposal P2 say so too; the full quality gate passes.

## Notes

- From the independent audit of 2026-11-28, finding 1, and two cases found when it was
  checked on 2026-11-29: the restore, and a done sub-task that leaves a completed sprint's
  record once its family is split.
- Findings 4 and 6 (very large sprints) are not part of this item.
