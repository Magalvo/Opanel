# WI-207 — Grant restricted project access through teams

- Status: Approved (with WT-25, approved by the owner on 2026-12-10)
- Work-track: [WT-25](../work-tracks/WT-25-project-visibility.md)
- Depends on: [WI-206](../work-items/WI-206-restricted-project-access.md)
- Work-spec: WS-207 (during implementation)

## What to build

Let a human Admin or authorized Manager grant restricted project access to an existing team.

## Acceptance criteria

- [ ] A current team member can reach the project with their own role permissions. Joining or
      leaving the team changes access through the team.
- [ ] A separate direct grant survives team removal. Project reads and Live sync apply the
      resulting access consistently.
- [ ] An unauthorized account cannot manage team grants and an authorized change is recorded in
      the Audit log.

## Notes

Reuse the access rule from WI-206.
