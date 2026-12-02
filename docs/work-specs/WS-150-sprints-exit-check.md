# WS-150 — WT-10 end-to-end flow, agents guide and exit check

- Status: Done (approved by the owner on 2026-12-02, both recommendations accepted, and
  done on 2026-12-02)
- Work-item: [WI-150](../work-items/WI-150-sprints-exit-check.md)
- Canonical docs: [0002](../canonical/0002-realtime-sync.md) section 3,
  [0003](../canonical/0003-task-management.md) sections 4, 6 and 13,
  [0005](../canonical/0005-mcp-server.md) section 4
- Work-track: [WT-10](../work-tracks/WT-10-sprints-and-story-points.md), proposals P1 to P4
  and exit criteria

## Approach

### 1. Check what already shipped

| WT-10 criterion                                                                       | Existing evidence                                                                                                                       |
| ------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| Story points, edits, history, ranges and epic totals                                  | `task-story-points.integration.test.ts`, `story-points.spec.ts`, OpenAPI document tests                                                 |
| Enable sprints, start Sprint 1, manage and complete sprints, preserve frozen progress | `sprints.integration.test.ts`, `sprint-start-complete.integration.test.ts`, the sprint route tests and `sprints-ui.spec.ts`             |
| Active board, moves, history and sub-task placement                                   | `task-sprints.integration.test.ts`, `sprint-families.integration.test.ts`, `sprint-fields.spec.ts`, existing board and backlog specs    |
| Agent bug placement and sprint access                                                 | `bug-reports.integration.test.ts`, the sprint route tests and the MCP sprint-tool tests. The HTTP flow in section 2 joins the coverage. |
| Viewer permissions and live updates                                                   | `viewer-writes.integration.test.ts`, the sprint route tests, `sprints-ui.spec.ts` and the WS-148 component tests                        |
| Guide, generated contracts, canonical proposals and gate                              | Sections 3 and 4                                                                                                                        |

Check each clause against the named tests before ticking it in WT-10. Add missing assertions
through the public entry point and demonstrate that each assertion catches the wrong
behaviour. Raise a gap needing an application change with the owner before changing it.

### 2. Browser and API flow

Add one scenario using the existing Playwright sign-in, API and agent fixtures.

1. An Admin creates two projects. A Manager enables sprints, creates a planned sprint and
   starts it in the first project, leaving a second sprint planned. Keep sprints off in the
   second project. Seed a task in the first project's backlog for the worker assignment,
   plus a separate task in each ranked location used for the bug placement assertions.
2. A Member opens the first project's board. A worker token with `tasks:read` and
   `tasks:write` changes the backlog task's `sprintId` to the active sprint and sets
   `storyPoints` to 3.5 in the same versioned task update.
3. Assert that the project's board list filtered with `sprintId=active` contains that task
   and its points. The open board receives the card without reload, and the task history
   shows the worker as actor. With valid inputs and versions, the worker receives `403`
   when creating a sprint, starting the planned sprint or completing the active sprint.
   A second worker restricted to the other project receives `403` when listing the first
   project's sprints.
4. A QA agent files one valid report in each project. Read the resulting task and the
   corresponding ranked list. The sprint project's bug is unscheduled at the top of the
   backlog, and the ordinary project's bug is first in its first column.

### 3. Guide and canonical docs

- Add a Sprints section to `docs/agents.md` with `GET /api/v1/projects/{projectId}/sprints`,
  `tasks:read`, the states and pagination, `sprintId` placement and filtering, `sprintId=active`,
  completion's frozen totals, the existing restrictions on sub-tasks and sprint management,
  and the relevant error codes. Keep the existing story point rules and correct the guide's
  bug placement for sprint projects.
- Extend `scripts/agents-guide.test.ts` to require the section and check its endpoint, scope,
  states, filter, points and placement text against the existing contracts and decisions.
- Apply P1 and P2 to doc 0003. Verify P3 and P4 in docs 0002 and 0005, where the event row and
  MCP tool are already present. Preserve the WI-145 and WI-147 family rules. Use the existing
  OpenAPI document tests for the sprint operations, task fields, permissions and event.
- Record the actual test links next to the WT-10 exit criteria. Run the full gate and both
  generators, checking that the generated files have no diff.

## Files

| Path                                             | Change                                                      |
| ------------------------------------------------ | ----------------------------------------------------------- |
| `tests/e2e/sprints-flow.spec.ts`                 | Add the browser and token flow                              |
| `docs/agents.md`, `scripts/agents-guide.test.ts` | Document and check the sprint contract                      |
| Canonical docs 0002, 0003 and 0005, and WT-10    | Apply or verify the proposals and record the exit evidence  |
| MCP descriptions and colocated tests             | Align the two tool descriptions with task and bug placement |

## Data model changes

None.

## API contract

No contract change. The tests use existing versioned REST endpoints and permissions.

## Test plan (written first, in this order)

| #   | Level | Test                                                                                                             | Covers                                         |
| --- | ----- | ---------------------------------------------------------------------------------------------------------------- | ---------------------------------------------- |
| 1   | Unit  | Guide check rejects missing sprint guidance and an incorrect endpoint, scope, state or placement claim           | Guide and P1 to P4                             |
| 2   | E2E   | Worker assigns sprint and points, the open board and history follow, and both permission boundaries return `403` | Sprint placement, points, live sync and access |
| 3   | E2E   | The triage requests create bugs in the correct ranked location in each project                                   | Bug placement                                  |
| 4   | Unit  | Tool descriptions name the sprint-project placement rules for tasks and bugs                                     | MCP text                                       |
| 5   | Gate  | Three quality commands and both generators, with no generated diff                                               | WT-10 exit                                     |

## Risks and owner decisions

1. **MCP wording.** The owner approved correcting both tool descriptions and testing their
   wording alongside the guide, instead of leaving them for a follow-up. The changes cover
   `opanel_create_task` and `opanel_submit_bug_report`. Tool inputs and behaviour stay as
   shipped.
2. **Scope of the exit check.** The owner approved opening follow-ups for newly found gaps
   that need application logic changes, instead of expanding this item. Audit work already
   deferred after G stays in its own work-items.

## Deviations

- Doc 0003 section 5 now qualifies the first-column default as applying with sprints
  off, so it agrees with the approved rules in section 6. The activation paragraph also
  describes the existing exception for families that already belong to a completed sprint.

## Implementation record

- Integrated `origin/main` at `e6618b8` in the WI-150 worktree. The owner decisions
  are recorded in `b116daf` before implementation.
- Red, `1683db9`: the guide's existing section-order check and two new checks failed
  because the sprint section and contextual bug placement were absent. Both MCP tool
  description checks also failed on the original descriptions.
- The new browser/API flow passed against the shipped behaviour with its two setup
  dependencies. A separate probe changed the expected points to 99 and substituted the
  ordinary-project bug at the head of the sprint project's backlog. Both assertions
  failed. The committed expectations were restored without changing application logic.
- Existing tests changed: `scripts/agents-guide.test.ts`, “has the sections of WS-078,
  in order”, now requires the approved Sprints section in the guide.
- Green: 158 focused tests passed for the guide, documentation index, OpenAPI and MCP.
  The first check on the changes after `1683db9` reported a type import and a lint
  violation in the new Playwright file. Both were corrected.
- `pnpm db:generate` and `pnpm openapi:generate` ran with no generated diff. The approved
  event row (P3) and sprint tool (P4) were verified in canonical docs 0002 and 0005.
- Full gate on `b1e0ee5` with `origin/main` at `e6618b8`, using Node 22.17.0, pnpm
  10.28.0 and the WI-150 PostgreSQL container on port 55433. The local suites ran
  sequentially.

  | Run                                                                                                                                                               | Result                                                                       |
  | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------- |
  | `pnpm check`                                                                                                                                                      | Typecheck, lint and formatting passed                                        |
  | `pnpm test --maxWorkers=2`, first run                                                                                                                             | 3 280 passed and 1 failed. The Playwright stage of this run was not started. |
  | Isolated `activity.integration.test.ts`                                                                                                                           | All 10 passed with the original expectations                                 |
  | `pnpm test:e2e --workers=2 --retries=1`                                                                                                                           | All 152 passed on their first attempt, including the first-column check      |
  | `pnpm test --maxWorkers=2`, second run                                                                                                                            | All 261 files and 3 281 tests passed                                         |
  | [CI quality gate](https://github.com/Magalvo/Opanel/actions/runs/46906319892) and [production checks](https://github.com/Magalvo/Opanel/actions/runs/46906319251) | Passed                                                                       |

  The first Vitest run returned a `created` event after `reported_again` in
  `activity.integration.test.ts` ("reads the backlog, deletion, restore, a repeated report
  and a deleted label"). This resembles the timestamp-order instability already noted
  in the index. The cause was not established.

## Follow-ups
