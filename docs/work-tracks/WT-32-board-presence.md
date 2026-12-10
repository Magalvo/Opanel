# WT-32 — Presence on boards

- Status: Proposed
- Priority: Low (9 of 9)
- Canonical docs: [0002](../canonical/0002-realtime-sync.md), [0003](../canonical/0003-task-management.md)
- Product decisions: [PR #243](https://github.com/Magalvo/Symdeck/pull/243), decisions 7 and 26 in the [index](../README.md#follow-ups)

## Goal

People viewing the same board can see who else is there and can choose to hide their own
presence.

## Problem

Live sync shows changes to work but gives no indication that a colleague is looking at the same
board now.

## Solution

Show one avatar per eligible person with a visible, connected board. Allow a brief reconnection
window and a personal opt-out.

## User stories

1. As a Member, I want to see who is currently viewing the same board, so that I can coordinate
   live.
2. As a Member who uses multiple tabs, I want one avatar, so that I do not appear as several
   viewers.
3. As a Member, I want the option to hide my presence, so that I control whether my avatar
   appears.
4. As a project participant, I want presence visible only to people with access viewing this
   board, so that it does not disclose where I am working.

## Implementation decisions

- Use the Board's Live sync authorization and a board-scoped presence audience. Presence
  requires a visible, connected tab or window. Deduplicate by account.
- Remove presence after the short reconnect grace period when the person leaves or becomes
  disconnected. Respect opt-out and withdrawal of project access and keep no visit history.
- Keep the existing board usable without presence. The grace period's exact duration belongs in
  implementation.

## Testing decisions

- Reuse the multi-browser Live sync journeys and exercise visible and background tabs, multiple
  tabs for one account, reconnection, opt-out and withdrawal of project access.
- Observe what participants actually see on both boards and through the authorized live channel.

## In scope

- Live board presence, one avatar per person and a personal opt-out.

## Out of scope

- Visit history, presence on other surfaces and notifications.

## Work-items

| Item                                                  | Title                         | Depends on                                            |
| ----------------------------------------------------- | ----------------------------- | ----------------------------------------------------- |
| [WI-230](../work-items/WI-230-show-board-presence.md) | Show who is viewing the board | [WI-207](../work-items/WI-207-project-team-grants.md) |

## Exit criteria

- [ ] Eligible people see exactly one avatar per currently present person. Others see no
      presence and the opt-out and revocation behaviors hold.
