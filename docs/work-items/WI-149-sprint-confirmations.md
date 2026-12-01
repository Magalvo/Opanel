# WI-149 — A sprint confirmation does what it said

- Status: Approved (approved by the owner on 2026-12-01, with WS-149)
- Work-track: [WT-10](../work-tracks/WT-10-sprints-and-story-points.md) (after item F, before
  item G)
- Depends on: WI-148 (the open sprints follow every change), whose `board.tsx` and
  `use-open-sprints.ts` this builds on
- Work-spec: [WS-149](../work-specs/WS-149-sprint-confirmations.md)

## Outcome

Confirming a sprint dialog does what the dialog said when it opened, or nothing. When someone
else's change makes that impossible, the dialog closes and the page says why; it never turns
into a dialog about something else, and never reopens by itself.

## Acceptance criteria

- [ ] "Complete Sprint 4?" completes Sprint 4 or nothing. When Sprint 4 stops being active,
      it closes with a sentence, and does not open again when another sprint starts.
- [ ] A rename of the sprint keeps the dialog open, with the new name, and it still completes
      that sprint.
- [ ] "Use sprints?" turns sprints on or does nothing, and "Stop using sprints?" turns them
      off or does nothing. When someone else did it already, the dialog closes with a sentence.
- [ ] The destination chosen in the completion is the one sent. When it stops being planned,
      the dialog says so and asks for another, and nothing is sent until one is chosen.
- [ ] Losing the right to act, or the project being archived, closes each of these dialogs.
- [ ] The start, edit and delete dialogs of the backlog act on the sprint they named.
- [ ] The focus goes to an element that exists when a dialog closes by itself, and the
      sentence is announced; the full quality gate passes.

## Notes

- From the check of 2026-12-01 of the independent audit of 2026-11-30: N1, N2 and N6, which
  neither audit had.
