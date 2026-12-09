# WI-202 — The last English left in a Portuguese interface

- Status: Draft
- Work-track: none (a small change after WT-22; doc 0010 is the context)
- Depends on: none
- Work-spec: [WS-202](../work-specs/WS-202-interface-language-gaps.md)

## What to build

WT-22 is done, but some text still reaches a Portuguese interface in English or in an
English form. The owner still sees it (2026-12-09). The follow-ups of WT-22 under
"Follow-ups" in `docs/README.md` list what is known; on `main` on 2026-12-09:

- `SidebarTrigger` and `SidebarRail` (`src/components/ui/sidebar.tsx`) keep "Toggle
  sidebar" as hidden text, label and title.
- `formatPoints` (`src/components/task/task-meta.tsx`) is `String(points)`, so the board
  card and the task list write "0.5" where the task page writes "0,5".
- The field help's `either` (`src/components/field-help/texts.ts`) joins a list with the
  English "or".
- Pages no item owns, such as Next's default not-found page, are English.

After this item each of these follows the interface language, and the work-spec checks
the rest of the WT-22 follow-ups (field help, the sprints section's sentences) against
`main` and takes in any still open.

## Acceptance criteria

- [ ] To be written with the work-spec.

## Notes

- 2026-12-09, owner: finish the known gaps of WT-22 in one item.
