# WI-199 — Project settings save with one button

- Status: Draft
- Work-track: none (a small change; WI-036, WI-092 and WS-036 are the context)
- Depends on: none
- Work-spec: [WS-199](../work-specs/WS-199-project-settings-one-save.md)

## What to build

A project's settings page shows two Save buttons today: one under "Details"
(`details-section.tsx`) and one under "Triage" (`triage-section.tsx`). They call
different endpoints, need different permissions (`projects:manage` and `teams:manage`),
and a person who edits both sections and presses one of them loses the other's changes.
After this item the page has one Save, in a bar for every field on the page: it saves
only the sections that changed and that the person may edit, and says what was saved or
what failed. Columns, sprints and labels keep their own dialogs (owner decision,
2026-12-09).

## Acceptance criteria

- [ ] To be written with the work-spec.

## Notes

- 2026-12-09, owner: one Save bar for Details and Triage; the list sections stay as they
  are. Open for the work-spec: what the bar does when one section saves and the other
  fails (a version conflict, a validation error), and whether leaving the page with
  unsaved changes warns.
