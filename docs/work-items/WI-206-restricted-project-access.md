# WI-206 — Create and protect restricted projects

- Status: Approved (with WT-25, approved by the owner on 2026-12-10)
- Work-track: [WT-25](../work-tracks/WT-25-project-visibility.md)
- Depends on: none
- Work-spec: WS-206 (during implementation)

## What to build

Let authorized people create a project with an explicit visibility choice and manage direct
access grants.

## Acceptance criteria

- [ ] Existing projects remain visible across the organization. A person can create a restricted
      project and name its directly authorized audience.
- [ ] An authorized and unauthorized account get the expected results through project lists,
      search, direct navigation, API operations, MCP and Live sync. Derived task results do not
      expose restricted content.
- [ ] Revoking the grant removes access even from an open live connection. Assigning a ticket
      does not add a grant.
- [ ] The account's role still limits its operations after access is granted. Grant changes are
      attributable in the Audit log.

## Notes

Own the shared access rule consumed by later tracks. Agree API v1 compatibility before changing
a project creation contract.
