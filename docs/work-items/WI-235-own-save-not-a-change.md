# WI-235 — A save is not announced as someone else's change

- Status: Draft
- Work-track: none (a small change, from WI-227's follow-ups)
- Depends on: none
- Work-spec: [WS-235](../work-specs/WS-235-own-save-not-a-change.md)

## What to build

After a person saves a project's details or triage settings, the page sometimes says someone
else changed the project, though nobody did. After this item, a person's own save is announced
as saved, and only another person's change is announced as one.

## Acceptance criteria

- [ ] To be written with the work-spec.

## Notes

- Source: WS-227 "Follow-ups" (`/triage`, 2026-12-12): `tests/e2e/projects.spec.ts:38` fails
  in CI now and then (runs 48974307347 and 48824082469).
