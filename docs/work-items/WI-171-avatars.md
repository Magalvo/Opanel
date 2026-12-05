# WI-171 — Avatars

- Status: Done (with WT-16, approved within the track; done on 2026-12-05)
- Work-track: [WT-16](../work-tracks/WT-16-ui-polish.md) item D
- Depends on: none
- Work-spec: [WS-171](../work-specs/WS-171-avatars.md)

## What to build

People and agents get their initials on a colour of their own, fixed per account, in the
account menu, on board cards, in the list view, on the People page and in teams. The name
is always written too.

## Acceptance criteria

- [ ] A person or an agent is shown as their initials on a colour derived from their account
      id, the same colour wherever they appear.
- [ ] The account menu, a board card, the list view, the People page and a team's members
      show that avatar, with the name written beside it.
- [ ] A team name and an unassigned task have no avatar.
- [ ] Each of those places passes axe in light mode and in dark mode.

## Notes

- The colour is derived, not stored (WS-171). No schema change and no API change.
