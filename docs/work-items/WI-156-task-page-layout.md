# WI-156 — The task page in two columns

- Status: Done (approved by the owner on 2026-12-03, with the recommended answers to its
  open questions; done on 2026-12-03)
- Work-track: [WT-16](../work-tracks/WT-16-ui-polish.md) item B
- Depends on: none
- Work-spec: [WS-156](../work-specs/WS-156-task-page-layout.md)

## Outcome

A task, on its own page and in the dialog over the board, puts its content first and its
properties beside it:

1. **Main column:** title, description, then sub-tasks, links, bug reports and activity.
2. **Properties panel**, a named region beside it on a wide screen: parent, column, sprint,
   type, severity, priority, person, team, epic, due date, story points and labels, then
   reporter, created and updated, then "Save changes", pinned to the foot of the screen
   while the panel is on it.
3. **On a narrow screen** (a phone, or a narrow dialog) the panel follows the description,
   before sub-tasks; nothing scrolls sideways.
4. **Nothing else changes:** the same fields, the same one Save for the form fields, the
   same immediate moves for column and sprint, the same read-only view for a Viewer or an
   archived project, now in the same two places.

## Acceptance criteria

- [x] The task page and the dialog have a region named "Properties" holding every
      property field (or its read-only value) and reporter, created and updated; the title
      and description are outside it.
- [x] The reading and focus order is: title, description, the properties, Save changes,
      sub-tasks, links, bug reports, activity.
- [x] "Save changes" saves title, description and property edits together in one request,
      as today; Enter in the due date or story points field saves too.
- [x] At 1280 px, on the page and in the dialog, the panel is to the right of the
      description, and "Save changes" is in view while the panel is (WS-156 deviation 2).
- [x] At 390 px the panel is below the description and above sub-tasks, with no
      horizontal page scroll.
- [x] A Viewer and an archived project see the same layout, read-only.
- [x] axe (WCAG 2.2 AA) reports no violation on the task page and the dialog, in light
      and dark mode, editable and read-only.
- [x] Every existing task page test passes unchanged.

## Notes

- 2026-12-03: from the UI review behind WT-16. Replacing the native selects with
  shadcn/ui `Select` was left to item F: about 40 existing tests choose options in them.
