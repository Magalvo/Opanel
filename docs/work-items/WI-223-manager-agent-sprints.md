# WI-223 — Manage sprints through MCP

- Status: Proposed
- Work-track: [WT-29](../work-tracks/WT-29-manager-agents.md)
- Depends on: [WI-220](../work-items/WI-220-configure-manager-agent.md)
- Work-spec: WS-223 (during implementation)

## What to build

Let a Manager Agent create, start and complete sprints in a granted project.

## Acceptance criteria

- [ ] A permitted agent can create, start and complete a sprint through MCP, respecting the
      existing sprint rules and choices for unfinished work.
- [ ] The API refuses the operation if its grant is missing or the project is outside scope.
      Project changes remain attributable to the agent.
