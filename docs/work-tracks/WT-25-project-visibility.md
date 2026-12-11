# WT-25 — Project visibility and access

- Status: Done (2026-12-11, WI-206 to WI-208; approved by the owner on 2026-12-10)
- Priority: High (2 of 9)
- Canonical docs: [0001](../canonical/0001-ai-qa-agents-and-triage.md), [0002](../canonical/0002-realtime-sync.md), [0003](../canonical/0003-task-management.md), [0004](../canonical/0004-api-conventions.md), [0005](../canonical/0005-mcp-server.md)
- Product decisions: [PR #243](https://github.com/Magalvo/Symdeck/pull/243), decisions 2, 20 and 29 in the [index](../README.md#follow-ups)

## Goal

People can choose organization-wide or restricted project visibility. Grants determine who can
reach project content and the account's role continues to determine what it can do.

## Problem

Every signed-in human can see every project today. Teams need some work to stay within an
authorized audience without changing the existing behavior of other projects.

## Solution

Authorized people can grant access directly or through teams. Admins can restore management of
the grants when the last authorized Manager is gone.

## User stories

1. As a Manager, I want to choose visibility when I create a project, so that its audience is
   intentional.
2. As a Member, I want a restricted project to be absent from search and other project views
   unless I have access, so that project work stays private.
3. As a Manager, I want to grant access to individuals and teams, so that the right people can
   collaborate.
4. As a Member, I want my direct grant to survive leaving an authorized team, so that
   independently assigned access is preserved.
5. As an Admin, I want to recover grant management if there is no authorized Manager, so that
   the project can still be managed.
6. As a project participant, I want Admin access to content to be an explicit, audited grant, so
   that the project's audience is accountable.

## Implementation decisions

- Existing projects remain organization-visible. Creation presents an explicit visibility
  choice. Preserve existing versioned API contracts and agree how legacy clients choose a mode
  before adding or changing the contract.
- Apply one access rule across project discovery, search, direct reads and writes, derived
  lists, MCP and Live sync. Check existing event connections when access is withdrawn. Ship
  these protections before enabling creation of restricted projects.
- Human Admins and authorized Managers manage grants. Direct and team grants are independent.
  Ticket assignment cannot confer project access.
- Admin recovery restores the ability to manage grants. The authority to recover grants cannot
  be used to read content without an explicit, audited grant.

## Testing decisions

- Use API integration with real project, account and team fixtures as the main test seam. For
  each content surface, compare an allowed and denied actor and check behavior after revocation.
- Reuse project, search, MCP and Live sync journeys for discovery, direct navigation, account
  role checks and an event connection active when a grant is withdrawn.

## In scope

- Project visibility modes, direct and team grants, access enforcement and Admin recovery.

## Out of scope

- Changing the organization's role hierarchy or adding project-specific role bundles.

## Work-items

| Item                                                        | Title                                         | Depends on                                                  |
| ----------------------------------------------------------- | --------------------------------------------- | ----------------------------------------------------------- |
| [WI-206](../work-items/WI-206-restricted-project-access.md) | Create and protect restricted projects        | None                                                        |
| [WI-207](../work-items/WI-207-project-team-grants.md)       | Grant restricted project access through teams | [WI-206](../work-items/WI-206-restricted-project-access.md) |
| [WI-208](../work-items/WI-208-recover-project-grants.md)    | Recover management of project grants          | [WI-206](../work-items/WI-206-restricted-project-access.md) |

## Exit criteria

- [x] A restricted project exposes no content to accounts outside its grants, including via
      existing reads and live connections (WI-206 criteria 2 and 3, WI-207 criterion 2).
- [x] Team and direct grants compose as agreed and Admin recovery preserves the content
      boundary (WI-207 criteria 1 and 2, WI-208 criteria 2 and 3).
