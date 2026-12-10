# WT-28 — Personal assistants for assigned work

- Status: Proposed
- Priority: Medium (5 of 9)
- Canonical docs: [0001](../canonical/0001-ai-qa-agents-and-triage.md), [0003](../canonical/0003-task-management.md), [0004](../canonical/0004-api-conventions.md), [0005](../canonical/0005-mcp-server.md)
- Product decisions: [PR #243](https://github.com/Magalvo/Symdeck/pull/243), decisions 8, 9, 15, 16, 23 and 31 in the [index](../README.md#follow-ups)

## Goal

Members, Managers and Admins can connect an external assistant that works on tasks assigned to
them, using an account of its own.

## Problem

People cannot give an external assistant narrow access to their own work without asking an Admin
to manage a general agent account and its project scope.

## Solution

A person manages the connection and credential for their own assistant. The assistant reads
assigned work and narrow planning and linked-ticket context, then comments, edits or moves
assigned tasks within its grants.

## User stories

1. As a Member, I want to connect or disconnect my assistant myself, so that I control its
   credential.
2. As a Member, I want my assistant to see my directly assigned work in accessible projects, so
   that it can help me plan.
3. As a Member, I want my assistant to see planning names and statuses and limited information
   about a direct dependency, so that it can explain deadlines and blockers.
4. As a Member, I want the assistant to update assigned work under its own name, so that I can
   distinguish its actions from mine.
5. As a Member, I want the assistant's access to stop when work is transferred or project access
   is lost, so that it cannot continue working a task beyond its authority.
6. As an Admin, I want agents suspended immediately with the account that configured them, so
   that old tokens cannot keep acting during deactivation.

## Implementation decisions

- Members, Managers and Admins connect and disconnect an external agent with a distinct identity
  and manage its credential. Bake current owner and project access into each operation's
  authorization. Reuse the resulting delegated-account lifecycle for WT-29.
- Read full assigned task detail, comments and Task history only for direct assignments in
  accessible projects. Team-only assignment does not qualify. Reassignment away from the person
  removes access immediately.
- Planning context is limited to names and states of columns, epics, sprints and labels for
  projects with assigned work. A directly linked ticket in an accessible project exposes only
  its key, title and status, without traversal.
- Allow comments, edits to working fields and moves on currently assigned tasks. People keep
  creation, reassignment and removal. Record the agent as the actor for every change.
- Deactivating the person immediately suspends its delegated agents even with existing tokens.
  Returning to active status requires explicit reactivation of each agent.

## Testing decisions

- Use public REST operations with real account, task and project fixtures, and the stdio MCP
  client. Reuse the agent enrollment UI and MCP read/write tests.
- Exercise direct versus team assignment, reassignment and project revocation, redaction of
  linked content, denial of unsupported writes, deactivation and explicit reactivation.

## In scope

- Own assistant connection and credential, assigned work, bounded planning and linked-ticket
  context and the agreed task writes.

## Out of scope

- Hosting or scheduling agents, a full board or backlog read, and delegating task creation,
  reassignment or removal.

## Work-items

| Item                                                              | Title                                                | Depends on                                                   |
| ----------------------------------------------------------------- | ---------------------------------------------------- | ------------------------------------------------------------ |
| [WI-216](../work-items/WI-216-connect-personal-assistant.md)      | Connect a personal assistant and read assigned tasks | [WI-207](../work-items/WI-207-project-team-grants.md)        |
| [WI-217](../work-items/WI-217-assistant-planning-context.md)      | Read planning context for assigned work              | [WI-216](../work-items/WI-216-connect-personal-assistant.md) |
| [WI-218](../work-items/WI-218-assistant-linked-ticket-summary.md) | Read summaries of directly linked tickets            | [WI-216](../work-items/WI-216-connect-personal-assistant.md) |
| [WI-219](../work-items/WI-219-assistant-update-assigned-tasks.md) | Update directly assigned tasks as an assistant       | [WI-216](../work-items/WI-216-connect-personal-assistant.md) |

## Exit criteria

- [ ] A Member can connect an agent and have it read, comment on, edit and move a directly
      assigned task through MCP with visible attribution.
- [ ] The assistant cannot use any of those operations after loss of assignment or access and
      cannot broaden the agreed read context.
