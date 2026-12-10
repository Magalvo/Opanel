# WI-221 — Configure project columns through MCP

- Status: Proposed
- Work-track: [WT-29](../work-tracks/WT-29-manager-agents.md)
- Depends on: [WI-220](../work-items/WI-220-configure-manager-agent.md)
- Work-spec: WS-221 (during implementation)

## What to build

Let a Manager Agent with the relevant permission use existing column management behavior in
granted projects.

## Acceptance criteria

- [ ] An authorized call can configure columns without bypassing the constraints of the matching
      human operations.
- [ ] Calls outside a granted project or without the permission fail on both MCP and direct API.
      The changes are attributable to the agent.
