# WI-230 — Show who is viewing the board

- Status: Proposed
- Work-track: [WT-32](../work-tracks/WT-32-board-presence.md)
- Depends on: [WI-207](../work-items/WI-207-project-team-grants.md)
- Work-spec: WS-230 (during implementation)

## What to build

Show an avatar for each person with a visible, connected view of the same board, with a personal
option to hide it.

## Acceptance criteria

- [ ] Eligible viewers of the same board see one avatar per person even with multiple visible
      tabs. A background-only viewer does not count.
- [ ] An opted-out person is hidden. Leaving all views or losing the connection clears presence
      after the reconnect grace period, and a timely reconnect avoids a duplicate.
- [ ] A person on a different board or without project access cannot see this presence. Revoking
      project access removes the viewer from the audience. No visit history is stored.

## Notes

Reuse the authorization seam in WT-25 and the existing Live sync browser journeys.
