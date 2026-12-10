# WI-225 — Archive and reactivate projects through MCP

- Status: Proposed
- Work-track: [WT-29](../work-tracks/WT-29-manager-agents.md)
- Depends on: [WI-220](../work-items/WI-220-configure-manager-agent.md)
- Work-spec: WS-225 (during implementation)

## What to build

Let a Manager Agent with a separate lifecycle permission archive or reactivate a project already
granted to it.

## Acceptance criteria

- [ ] The grant allows archive and reactivation in scope and records the agent in the Audit log.
- [ ] The existing project grant alone is insufficient without the lifecycle permission. No
      agent operation can create a project.
