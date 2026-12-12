# WI-235 — A save is not announced as someone else's change

- Status: Done (with WS-235, approved by the owner on 2026-12-12; done on 2026-12-12)
- Work-track: none (a small change, from WI-227's follow-ups)
- Depends on: none
- Work-spec: [WS-235](../work-specs/WS-235-own-save-not-a-change.md)

## What to build

After a person saves a project's details or triage settings, the page sometimes says someone
else changed the project, though nobody did. After this item, a person's own save is announced
as saved, and only another person's change is announced as one.

## Acceptance criteria

- [x] A save of a project's details is announced as "Saved." and not as someone else's change,
      whether the project's live event of that save arrives before or after the save answers.
- [x] The same holds for a save of a project's triage settings.
- [x] A change by someone else while the form has unsaved edits is still announced, the edits
      kept, and the next save still shows their version first, as today (WS-049, WS-092).
- [x] A change by someone else that arrives while the person's own save is running is
      shown once that save answers, and "Saved." stays (owner, 2026-12-12: WS-235
      deviation 1); after a failed save it is handled as a change heard then.

## Notes

- Source: WS-227 "Follow-ups" (`/triage`, 2026-12-12): `tests/e2e/projects.spec.ts:38` fails
  in CI now and then (runs 48974307347 and 48824082469).
- Implement by: agent.
