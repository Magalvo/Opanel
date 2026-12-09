# WI-199 — Project settings save with one button

- Status: Done (approved with WS-199 by the owner on 2026-12-09; done on 2026-12-09)
- Work-track: none (a small change; WI-036, WI-092 and WS-036 are the context)
- Depends on: none
- Work-spec: [WS-199](../work-specs/WS-199-project-settings-one-save.md)

## What to build

A project's settings page shows two Save buttons today: one under "Details"
(`details-section.tsx`) and one under "Triage" (`triage-section.tsx`). They call
different endpoints, need different permissions (`projects:manage` and `teams:manage`),
and a person who edits both sections has to find and press both; which one saved what is
not obvious.
After this item the page has one Save, in a bar for every field on the page: it saves
only the sections that changed and that the person may edit, and says what was saved or
what failed. Columns, sprints and labels keep their own dialogs (owner decision,
2026-12-09).

## Acceptance criteria

- [x] The settings page has one Save, with Discard changes, in a bar under its sections;
      Details and Triage have no Save of their own, and both are enabled only while
      something is unsaved. An archived project shows no Save.
- [x] Save sends only the sections that changed, Details before Triage, each on the
      project version the previous answer gave, so saving both never conflicts with
      itself; then it says "Saved.".
- [x] A name the browser refuses sends nothing and puts the focus on the name, with its
      message.
- [x] When a later section fails after an earlier one saved, the bar says which was saved
      and why the other was not, and the failed section keeps its choices (on a version
      conflict it shows the current values, as today).
- [x] A person without `teams:manage` saves the details only; Triage stays read-only for
      them and is never sent.
- [x] Each criterion is covered by a test written first; the full quality gate passes.

## Notes

- 2026-12-09, owner: one Save bar for Details and Triage; the list sections stay as they
  are. WS-199 answers a partial failure (section 3) and leaves a warning on leaving the
  page with unsaved changes as an open question.
