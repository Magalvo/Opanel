# WI-150 — WT-10 end-to-end flow, agents guide and exit check

- Status: Done (approved by the owner on 2026-12-02, with WS-150, and done on 2026-12-02)
- Work-track: [WT-10](../work-tracks/WT-10-sprints-and-story-points.md) (item G)
- Depends on: WI-139 to WI-144 (items A to F), WI-145, WI-147, WI-148 and WI-149
- Work-spec: [WS-150](../work-specs/WS-150-sprints-exit-check.md)

## Outcome

WT-10 has one checked exit criterion for each agreed behaviour, with a link to the test that
covers it. The agent and browser flows agree on sprint membership, story points and where new
bugs go. The agent guide and canonical docs describe the shipped behaviour.

## Acceptance criteria

- [x] In one browser and API flow, a worker sets a task's sprint and points, filters by
      `sprintId=active`, and sees the same task as the Member on an open board. History names
      the worker. The worker gets `403` on sprint management and a restricted worker cannot
      read the other project's sprints.
- [x] The HTTP triage flow checks a new agent-filed bug at the top of the unscheduled backlog
      in a sprint project and at the top of the first column in a project without sprints.
- [x] `docs/agents.md` and its doc check describe the sprint endpoints, scopes, fields,
      placement, filters and relevant error codes. Canonical docs 0002, 0003 and 0005 carry
      P1 to P4, with references checked against the shipped contracts.
- [x] Each WT-10 exit criterion has test evidence. The full quality gate passes and
      `pnpm db:generate` and `pnpm openapi:generate` leave no diff.

## Notes

- Item G closes the track using shipped behaviour. A product change identified while checking
  an exit criterion needs an owner decision.
