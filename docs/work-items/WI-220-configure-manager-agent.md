# WI-220 — Configure a Manager Agent and delegate project settings

- Status: Proposed
- Work-track: [WT-29](../work-tracks/WT-29-manager-agents.md)
- Depends on: [WI-216](../work-items/WI-216-connect-personal-assistant.md)
- Work-spec: WS-220 (during implementation)

## What to build

Let a human Manager or Admin configure a Manager Agent and use its first management operation
through MCP.

## Acceptance criteria

- [ ] The Manager or Admin can choose explicit projects and permissions within their authority.
      Other human roles cannot configure this agent.
- [ ] The agent can use permitted existing ticket tools and edit operational settings of a
      granted project through MCP. It cannot change visibility, grants, people, agent
      credentials or organization settings.
- [ ] Demotion, project access loss and deactivation curtail the corresponding actions even with
      existing tokens. Returning the human account to active status does not automatically
      reactivate the agent.
- [ ] A successful mutation is attributable to the agent in the Audit log.

## Notes

Use WI-216's ownership lifecycle and WT-25's project access rule. Own the Manager Agent grant
enforcement reused by later operation items.
