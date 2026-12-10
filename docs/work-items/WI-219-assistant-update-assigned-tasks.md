# WI-219 — Update directly assigned tasks as an assistant

- Status: Proposed
- Work-track: [WT-28](../work-tracks/WT-28-personal-assistants.md)
- Depends on: [WI-216](../work-items/WI-216-connect-personal-assistant.md)
- Work-spec: WS-219 (during implementation)

## What to build

Let the assistant comment on and advance a task while it is assigned to the person.

## Acceptance criteria

- [ ] The assistant can comment, change working fields such as description, priority and due
      date, and move a directly assigned ticket between columns or to the backlog.
- [ ] The changes are attributed to the agent in Task history. Any grant or assignment change
      constrains the next operation.
- [ ] The assistant cannot create, reassign or remove a ticket through the API or MCP.
