# WI-148 — The open sprints follow every change

- Status: Approved (approved by the owner on 2026-12-01, with WS-148)
- Work-track: [WT-10](../work-tracks/WT-10-sprints-and-story-points.md) (after item F, before
  item G)
- Depends on: WI-144 (sprints in the UI), done
- Work-spec: [WS-148](../work-specs/WS-148-sprints-live.md)

## Outcome

The sprints a board or a backlog shows are never older than its tasks: they follow another
person's start, completion, edit, creation and deletion from the moment the page opens, and
their totals follow the tasks. The backlog never moves a task out of a sprint that the page
does not know.

## Acceptance criteria

- [ ] A sprint that changes between the page's first read and the opening of the events
      stream is shown as it is once the stream opens, on the board and on the backlog; so is
      the project's "Use sprints" setting.
- [ ] The header's totals follow tasks created, edited, moved, deleted and restored by anyone,
      with at most one read of the sprints a second, and none when nothing changed.
- [ ] Creating, editing or deleting a sprint on the page never loses another person's change,
      and an older version of a sprint never replaces a newer one.
- [ ] A backlog task whose sprint the page does not know is shown under that sprint's name,
      cannot be moved from there, and makes the page read the sprints again.
- [ ] A read that fails after the first one keeps what is shown, an open dialog and what is
      typed in it included, and says so with "Retry".
- [ ] A read that ends during a drag does not end or redirect the drag.
- [ ] Pages of a project without sprints make no sprint request; the full quality gate passes.

## Notes

- From the independent audit of 2026-11-30 and its check of 2026-12-01: findings A2, A3, N3
  and the part of N4 that more frequent reads would make worse.
- The dialogs of N1, N2 and N6 are WI-149.
