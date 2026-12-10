# WI-216 — Connect a personal assistant and read assigned tasks

- Status: Proposed
- Work-track: [WT-28](../work-tracks/WT-28-personal-assistants.md)
- Depends on: [WI-207](../work-items/WI-207-project-team-grants.md)
- Work-spec: WS-216 (during implementation)

## What to build

Let Members, Managers and Admins connect a distinct external agent, manage its credential and
use it to read their assigned work.

## Acceptance criteria

- [ ] The person can manage the connection and credential of their own assistant. The separate
      agent account is identifiable.
- [ ] API and MCP can list and read directly assigned tasks in accessible projects, including
      their comments and Task history. Reading a team-only assignment, a reassigned task or a
      task in an inaccessible project fails.
- [ ] Disconnecting or deactivating the owner stops requests with existing tokens. Reactivating
      the person does not reactivate the agent, which requires an explicit action.

## Notes

Own the delegated-agent lifecycle and account authorization reused by WI-220.
