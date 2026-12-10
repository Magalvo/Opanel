# WT-29 — Manager Agents and MCP management

- Status: Proposed
- Priority: Medium (6 of 9)
- Canonical docs: [0001](../canonical/0001-ai-qa-agents-and-triage.md), [0003](../canonical/0003-task-management.md), [0004](../canonical/0004-api-conventions.md), [0005](../canonical/0005-mcp-server.md)
- Product decisions: [PR #243](https://github.com/Magalvo/Symdeck/pull/243), decisions 10–14 and 31 in the [index](../README.md#follow-ups)

## Goal

Human Managers and Admins can delegate a defined set of project management operations to
external Manager Agents and constrain each grant.

## Problem

The existing agent roles support task work but cannot perform the project management operations
that a human Manager may want to delegate.

## Solution

A Manager Agent uses its own credentials and can manage explicitly granted projects through MCP.
Its permissions stay within the configuring person's current authority and separately granted
project and operation scope.

## User stories

1. As a Manager or Admin, I want to configure a Manager Agent and name its projects and
   operations, so that it can handle the management work I intend to delegate.
2. As a Manager, I want the agent to manage project settings, columns, epics, labels, sprints
   and triage, so that I can delegate routine coordination.
3. As a project owner, I want independent permissions for project lifecycle and ticket trash and
   restore, so that I can delegate routine work separately.
4. As an Admin, I want agent authority to shrink immediately after loss of role, project access
   or account activation, so that an existing token cannot retain authority.
5. As a project participant, I want each change attributed to the Manager Agent, so that I know
   who changed the project.

## Implementation decisions

- Reuse the delegated identity lifecycle from WI-216. Only a human Manager or Admin can
  configure a Manager Agent. Effective authority is bounded by the agent's grants, the person's
  current role and the person's current project access. Reevaluate existing credentials on
  subsequent calls.
- Keep existing tools for task reads and writes subject to their permissions. Add project-scoped
  operations for operational settings, columns, epics, labels, sprints and triage. The versioned
  API enforces the grants and MCP uses that API.
- Archive and reactivate a granted project only with the separate lifecycle permission. Trash
  and restore tickets only with their separate permission. Attribute actions under the agent
  identity in Task history or the Audit log.
- People retain project creation, visibility and access grants, account administration, agent
  settings and credentials, organization settings and team membership. Triage can refer to an
  existing team without modifying its membership or grants.
- Deactivation of the configuring account suspends its Manager Agents immediately. Reinstatement
  of the person does not reactivate an agent automatically. This proposed role revisits existing
  canonical restrictions on management and who may configure agents.

## Testing decisions

- Reuse the real stdio MCP end-to-end tests with a running API. For each new operation prove a
  successful use and a refusal without the matching permission or project grant. Exercise direct
  API calls too, so tool discovery cannot substitute for authorization.
- Test a token issued before role downgrade, revoked project access or owner deactivation.
  Verify attribution through observable Task history or Audit log entries.

## In scope

- Grant and lifecycle of a Manager Agent, existing task tools and the explicitly agreed
  management operations.

## Out of scope

- Human and agent account management by the agent, organization settings, project creation,
  changes to access grants or team membership, and permanent ticket deletion.

## Work-items

| Item                                                              | Title                                                   | Depends on                                                   |
| ----------------------------------------------------------------- | ------------------------------------------------------- | ------------------------------------------------------------ |
| [WI-220](../work-items/WI-220-configure-manager-agent.md)         | Configure a Manager Agent and delegate project settings | [WI-216](../work-items/WI-216-connect-personal-assistant.md) |
| [WI-221](../work-items/WI-221-manager-agent-columns.md)           | Configure project columns through MCP                   | [WI-220](../work-items/WI-220-configure-manager-agent.md)    |
| [WI-222](../work-items/WI-222-manager-agent-epics-labels.md)      | Manage epics and labels through MCP                     | [WI-220](../work-items/WI-220-configure-manager-agent.md)    |
| [WI-223](../work-items/WI-223-manager-agent-sprints.md)           | Manage sprints through MCP                              | [WI-220](../work-items/WI-220-configure-manager-agent.md)    |
| [WI-224](../work-items/WI-224-manager-agent-triage.md)            | Manage project triage through MCP                       | [WI-220](../work-items/WI-220-configure-manager-agent.md)    |
| [WI-225](../work-items/WI-225-manager-agent-project-lifecycle.md) | Archive and reactivate projects through MCP             | [WI-220](../work-items/WI-220-configure-manager-agent.md)    |
| [WI-226](../work-items/WI-226-manager-agent-ticket-trash.md)      | Trash and restore tickets through MCP                   | [WI-220](../work-items/WI-220-configure-manager-agent.md)    |

## Exit criteria

- [ ] A human Manager can configure an agent and exercise all explicitly granted management
      operations in an authorized project through MCP.
- [ ] Existing tokens cannot exercise permissions lost through grant changes, role changes or
      suspension. All successful mutations remain attributable.
