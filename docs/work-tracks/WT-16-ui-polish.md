# WT-16 — UI polish: home, task page, colour and consistency

- Status: Approved (approved by the owner on 2026-12-03)
- Canonical docs: [0003 task management](../canonical/0003-task-management.md)

## Goal

The screens people use every day are as clear as the board after WI-155: the home page
shows each person their work, the task page puts the content first, colour and avatars
carry meaning across the app, and every page follows the same rules for width, empty
states and destructive actions.

## In scope

From a UI review of every main page on 2026-12-03 (home, task, list, teams, a team, people,
agents), after WI-155:

- **A. The home page as a personal dashboard.** Today it shows only the product name and a
  sentence. It shows the signed-in person's open tasks, their overdue ones, the bugs filed
  by agents that nobody has picked up, and recent projects, each linking to the full view.
- **B. The task page in two columns** (WI-156). Today it is one long form where every field
  has the same weight, the description is half-way down and "Save changes" sits among the
  metadata. The content (title, description, sub-tasks, links, activity) goes in a main
  column; the properties (column, person, priority, type, severity, team, epic, sprint,
  due date, points, labels) go in a side panel, after the description on a phone.
- **C. Colour in the list view.** Type, priority and status show the same icons and colours
  as the board's cards (WI-155), not plain text.
- **D. Avatars.** People and agents get initials on a colour of their own, fixed per
  account, in the account menu, on cards, in the list view, on the People page and in
  teams. The name is always written too.
- **E. People page emphasis.** "Active" in the success colour and "Deactivated" quiet (today
  the reverse: "Deactivated" uses the primary blue). "Last seen" relative ("2 min ago"),
  with the full date on hover, as the list view does.
- **F. One set of page rules.** One content width per kind of page (lists, detail, forms);
  one empty-state component (icon, sentence, action), as the Agents page has today; a
  destructive action ("Delete team", "Archive project", "Delete task") moves out of the
  row of everyday actions into a menu or a danger zone at the foot of its page. The task
  page's native selects become the shadcn/ui `Select` the rest of the app uses (left out
  of B: about 40 existing tests choose options in them).

## Out of scope

- New data or API endpoints, except what A needs to read (it uses the existing task search
  and filters where they suffice; a missing filter is raised in its work-spec).
- Notifications (`AGENTS.md` section 1, not in v1).
- Fonts, spacing scale and density (kept as WI-155 left them).
- WT-14 (app tour): its screens change here, so it follows this track.

## Work-items

Statuses live in each work-item's own `Status:` line, not here (`AGENTS.md` section 4).
Each item gets its number when its work-spec is written.

| Item   | Title                                               | Depends on |
| ------ | --------------------------------------------------- | ---------- |
| WI-156 | B. The task page in two columns                     | none       |
| (A)    | The home page as a personal dashboard               | WI-171     |
| (C)    | Colour in the list view                             | none       |
| WI-171 | D. Avatars                                          | none       |
| (E)    | People page emphasis                                | none       |
| (F)    | One set of page rules: widths, empty states, danger | none       |

## Exit criteria

- Every item above is done, each with its own axe checks in light and dark mode.
- The whole `tests/e2e/accessibility.spec.ts` passes in both themes.
- Before and after screenshots of each changed page are in its pull request.
