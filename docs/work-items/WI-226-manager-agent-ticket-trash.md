# WI-226 — Trash and restore tickets through MCP

- Status: Proposed
- Work-track: [WT-29](../work-tracks/WT-29-manager-agents.md)
- Depends on: [WI-220](../work-items/WI-220-configure-manager-agent.md)
- Work-spec: WS-226 (during implementation)

## What to build

Let a Manager Agent with a separate permission move a ticket to the trash and restore it.

## Acceptance criteria

- [ ] A permitted agent can trash and restore a ticket in a granted project under the existing
      restorable deletion rules.
- [ ] A call without this permission or outside an authorized project fails. Both mutations are
      attributed in Task history and no MCP tool permanently deletes a ticket.
