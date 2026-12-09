# WI-201 — The project's list stays inside the project

- Status: Draft
- Work-track: none (a small change; WI-130 and WS-130 are the context)
- Depends on: none
- Work-spec: [WS-201](../work-specs/WS-201-project-list-tab.md)

## What to build

A project's "List" tab links to the list across projects, `/tasks?projectId=KEY`
(WS-130), which leaves the project's pages: its name and its Board, Backlog, Epics and
Settings tabs disappear, and the only way back to the board is the browser's Back. After
this item "List" opens a list page inside the project, `/projects/KEY/list`, in the
project frame, with "List" as the current tab and the same filters and order as the
list across projects. `/tasks` stays for searching across projects.

## Acceptance criteria

- [ ] To be written with the work-spec.

## Notes

- 2026-12-09, owner: the list moves inside the project (not a "Back to board" link on
  `/tasks`).
- Open for the work-spec: whether the project filter is hidden on the project's list, and
  whether a task opened from it belongs to the list (the frame's `lastList`, WS-109
  section 1).
