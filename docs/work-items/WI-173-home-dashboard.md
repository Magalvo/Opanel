# WI-173 — Home page as a personal dashboard

- Status: In progress
- Work-track: [WT-16](../work-tracks/WT-16-ui-polish.md) item A
- Depends on: WI-171
- Work-spec: [WS-173](../work-specs/WS-173-home-dashboard.md)

## What to build

The home page shows the signed-in person's open tasks, their overdue tasks, the bugs
filed by agents that nobody has picked up, and recent projects. Each section links to
its full view. Each section has an empty state. The three task sections show a count of
every matching task, as a plain number that WI-170 can later wrap.

## Acceptance criteria

- [ ] The signed-in person's open tasks are listed, up to five, with the count of all of
      them. Open means assigned to them and not in a done column.
- [ ] Their overdue tasks are listed the same way. Overdue means open and due before
      today in their browser.
- [ ] Bugs filed by agents that no person has taken, and that are not done, are listed
      the same way. A bug assigned only to a team is still listed.
- [ ] Up to five active projects are listed, newest created first. Each links to its
      board. The section links to the projects page.
- [ ] Each task section's heading links to the task list with that section's filter.
- [ ] Each section has an empty state. A failed read shows an error and Retry, not the
      empty state.
- [ ] A person or an agent named on the page has their avatar, and the name is written
      beside it.
- [ ] The three counts are plain numbers, each the only text of its element, including 0.
      Recent projects are not a count.
- [ ] The signed-in home page passes axe in light and dark mode.
- [ ] The full quality gate passes.

## Notes

- Number reserved on `main` before this spec (WT-16). WI-170 builds on these counts and
  is not part of this item.
