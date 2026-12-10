# WT-31 — Redesign sign-in and Home

- Status: Proposed
- Priority: Medium (8 of 9)
- Canonical docs: [0003](../canonical/0003-task-management.md), [0010](../canonical/0010-interface-language.md)
- Product decisions: [PR #243](https://github.com/Magalvo/Symdeck/pull/243), decisions 6 and 25 in the [index](../README.md#follow-ups)

## Goal

People can sign in or recover from a sign-in error, then find and open the task they need to
work on.

## Problem

The sign-in experience can make recovery from errors harder than necessary. People landing on
Home need a clear route to assigned work and deadlines.

## Solution

Improve the sign-in form and the Home dashboard in independently deliverable steps. Keep
assigned work and deadlines at the top of the dashboard's hierarchy.

## User stories

1. As a returning user, I want a clear sign-in form on mobile and desktop, so that I can get to
   my work.
2. As someone who uses a keyboard, I want visible focus and helpful error feedback, so that I
   can correct a failed sign-in.
3. As a Member, I want assigned work and deadlines to be prominent on Home, so that I can choose
   a next task.
4. As a Member, I want recent projects and bugs reported by agents to remain reachable, so that
   I can find useful context after looking at my work.

## Implementation decisions

- Keep the existing authentication flow and improve the form layout, accessibility and error
  feedback. Review both supported interface languages.
- Build on the personal dashboard delivered by WI-173. Put assigned work and deadlines first.
  Treat recent projects and agent-reported bugs as secondary sections.
- Keep Login and Home independently deliverable. Use their existing browser journey to verify
  the experience across both.

## Testing decisions

- Reuse the sign-in, Home and interface-language browser journeys. Check keyboard navigation and
  focus, a failed and then successful sign-in, and finding and opening an assigned task.
- Inspect the two screens at narrow and desktop sizes and cover Home's empty state.

## In scope

- Login and Home interface improvements on desktop and mobile.

## Out of scope

- New authentication methods, a replacement dashboard data model or redesign of other pages.

## Work-items

| Item                                                      | Title                            | Depends on |
| --------------------------------------------------------- | -------------------------------- | ---------- |
| [WI-228](../work-items/WI-228-redesign-sign-in.md)        | Improve the sign-in experience   | None       |
| [WI-229](../work-items/WI-229-redesign-home-dashboard.md) | Prioritize assigned work on Home | None       |

## Exit criteria

- [ ] A user can recover from a sign-in error and find and open their next assigned task on
      Home.
- [ ] The mobile and desktop layouts preserve accessible controls and clear hierarchy.
