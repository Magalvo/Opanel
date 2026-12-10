# WI-222 — Manage epics and labels through MCP

- Status: Proposed
- Work-track: [WT-29](../work-tracks/WT-29-manager-agents.md)
- Depends on: [WI-220](../work-items/WI-220-configure-manager-agent.md)
- Work-spec: WS-222 (during implementation)

## What to build

Let a Manager Agent manage epics and labels in a granted project according to its permissions.

## Acceptance criteria

- [ ] An authorized agent can manage project epics and labels through MCP within the rules of
      the existing operations.
- [ ] A grant for an operation in one project does not authorize an operation in another or
      grant an unrelated capability. Mutations are attributable to the agent.
