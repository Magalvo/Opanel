# WI-147 — A restored sub-task follows the sub-task rules

- Status: Done (approved by the owner on 2026-11-30, with WS-147; done on 2026-11-30)
- Work-track: [WT-09](../work-tracks/WT-09-subtasks-and-links.md) (done; this corrects its
  restore)
- Depends on: WI-145 (task families stay in one sprint), done
- Work-spec: [WS-147](../work-specs/WS-147-restore-rules.md)

## Outcome

Restoring a deleted sub-task leaves WT-09's rules true in every project, with sprints or
without: one level of sub-tasks, at most 100 live ones per parent, and the parent's epic.
When it cannot come back under its parent, it comes back as a normal task.

## Acceptance criteria

- [x] A restored sub-task whose live parent is now a sub-task comes back as a normal task,
      in every project.
- [x] A restored sub-task whose parent already has 100 live sub-tasks comes back as a normal
      task; two restores at once never leave 101.
- [x] A sub-task restored under its parent has the parent's epic, with a `field_changed`
      entry on `epicId` when it differed; one that comes back as a normal task keeps its own.
- [x] Everything else about a restore is as today: the place, the sprint rules of WI-145, the
      parent deleted meanwhile, a task with no parent, a task that is not deleted.
- [x] Project settings say where the task came back, and that it lost its parent when it did.
- [x] The operation's description in the OpenAPI document and doc 0003 section 7 say it; the
      full quality gate passes.

## Notes

- From WI-145's follow-up in `docs/README.md`. In WI-145 the owner chose to detach a nested
  restore in projects with sprints only (option A); this item extends it, by the owner's
  approval of WS-147.
