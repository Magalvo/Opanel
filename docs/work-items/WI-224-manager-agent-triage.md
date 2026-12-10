# WI-224 — Manage project triage through MCP

- Status: Proposed
- Work-track: [WT-29](../work-tracks/WT-29-manager-agents.md)
- Depends on: [WI-220](../work-items/WI-220-configure-manager-agent.md)
- Work-spec: WS-224 (during implementation)

## What to build

Let a Manager Agent manage triage routing in a granted project using existing teams.

## Acceptance criteria

- [ ] With the required scope, the agent can change a project rule and refer to an existing
      team. A submitted report follows the updated rule.
- [ ] The tool cannot change team membership or grant project access. Unpermitted API and MCP
      calls fail and a successful change is audited.
