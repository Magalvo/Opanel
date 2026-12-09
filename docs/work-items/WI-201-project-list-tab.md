# WI-201 — The project's list stays inside the project

- Status: Done (approved by the owner on 2026-12-09, with WS-201)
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

- [ ] "List" opens `/projects/KEY/list` under the project's name and tabs, as the current
      tab, and the Board tab returns to the board.
- [ ] The page lists only this project's tasks, with the filters, the order, "Load more"
      and "Refresh" of the list across projects, and no Project menu.
- [ ] A task's key opens the task as a dialog over the list; closing it returns to the
      list with its filters, and "List" stays the current tab meanwhile.
- [ ] `/tasks`, with or without `projectId`, behaves as before.
- [ ] Each criterion is covered by a test written first; the full quality gate passes.

## Notes

- 2026-12-09, owner: the list moves inside the project (not a "Back to board" link on
  `/tasks`).
- WS-201 recommends hiding the project filter there and opening tasks as a dialog, and
  asks the owner about both under "Risks and open questions".
