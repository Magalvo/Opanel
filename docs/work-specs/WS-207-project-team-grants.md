# WS-207 — Grant restricted project access through teams

- Status: Done (approved by the owner on 2026-12-11 in the WI-207 chat, within WT-25)
- Work-item: [WI-207](../work-items/WI-207-project-team-grants.md)
- Work-track: [WT-25](../work-tracks/WT-25-project-visibility.md)
- Predecessor: [WS-206](WS-206-restricted-project-access.md)
- Canonical docs: [0001](../canonical/0001-ai-qa-agents-and-triage.md),
  [0002](../canonical/0002-realtime-sync.md), [0003](../canonical/0003-task-management.md),
  [0004](../canonical/0004-api-conventions.md), [0005](../canonical/0005-mcp-server.md)

## Approach

Extend the WI-206 project reachability predicate to accept current membership in any team
granted access to the project. Apply it through the existing query filters and single-project
checks so lists, search, direct reads and writes, derived lists, MCP and Live sync all follow
the same decision. Existing role permissions and agent token scopes still apply. Teams
contain people. Agents continue to need a direct grant for restricted projects.

An authorized human Admin or Manager can list, add and revoke team grants in the project's
Access settings, including in archived projects. Use the existing paginated Teams endpoint
to select an existing team and the shared contract client for all calls. Show team names
and removal controls in English and Portuguese alongside direct grants.

Team and direct grants are independent. Team membership remains managed by human holders
of `teams:manage` under the existing Teams operations. Adding a person to a granted team
gives them that team's project access. Removing a member or deleting a team removes the
access derived from that membership. The existing Teams audit entries attribute membership
changes and team deletion. Effective project team grant changes record the acting account,
project and team in the same transaction. Team deletion records each grant it removes as
well as the existing deletion entry.

Serialize team grant and membership changes with project writes that rely on them. Take the
team lock before project locks and lock affected projects in a stable order for operations
that span several projects. On team grant removal, membership removal, team deletion or
direct grant removal, use the shared predicate to determine which affected accounts lose
their last access path. For each loss, publish the existing internal ordered Live sync
revocation in the same transaction. End the old connection even if the actor regains access
before the notification is processed. Keep connections open for accounts with another path,
and keep WI-206's checks at subscription, dispatch and heartbeat.

## Files

| Path                                                         | Change                                                                          |
| ------------------------------------------------------------ | ------------------------------------------------------------------------------- |
| `src/server/db/schema/` and `src/server/db/migrations/`      | Add the project-to-team grants relation.                                        |
| `src/server/services/`                                       | Extend reachability, grant management, team membership and revocation handling. |
| `src/lib/schemas/`, `src/lib/openapi/` and `src/app/api/v1/` | Define and serve the team-grant operations and regenerate OpenAPI.              |
| `src/components/projects/` and `src/lib/i18n/messages/`      | Manage team grants from project settings.                                       |
| Colocated integration suites and `tests/e2e/`                | Verify grant and membership changes at the API, Live sync and browser seams.    |
| Relevant canonical docs and `CHANGELOG.md`                   | Document team grants and effective access.                                      |

## Data model changes

Add `project_team_grants` with primary key `(project_id, team_id)`, a reverse
`(team_id, project_id)` index, and foreign keys to projects and teams with cascading
deletes. Generate a Drizzle migration against current `main`. Existing projects keep their
visibility and direct grants.

Record `project.team_access_granted` and `project.team_access_revoked` audit actions on the
project with `{ teamId }` data. A repeated grant or revoke writes no duplicate entry.

## API contract

All three operations require a human with `projects:manage` and access to the project,
as in WS-206. Use the existing project ID-or-key parameter and validate team IDs as UUIDs.

| Method and path                                             | Success                                                                 |
| ----------------------------------------------------------- | ----------------------------------------------------------------------- |
| `GET /api/v1/projects/{projectId}/access/teams`             | `200` with a cursor-paginated page of `TeamRef` objects (`id`, `name`). |
| `POST /api/v1/projects/{projectId}/access/teams/{teamId}`   | `200` with the granted `TeamRef`, including for an existing grant.      |
| `DELETE /api/v1/projects/{projectId}/access/teams/{teamId}` | `204`, including when there is no corresponding grant.                  |

Use the standard pagination envelope and order by team name with ID as a tie-breaker.
The list is empty for an organization-visible project. Mutations on organization-visible
projects and a grant to an unknown team return `400`. Unauthorized roles receive `403`.
A hidden project returns the same `404` as a missing project. Keep the existing strict
Project and direct-access response schemas stable. Regenerate OpenAPI from Zod.

## Seams

- Use the versioned contracts against real PostgreSQL with restricted projects, accounts
  and teams. Check outcomes through API responses and the Audit log.
- Use the public events route with the PostgreSQL event hub to verify revocation with
  connections already open, including when a project event follows the revocation.
- Use project settings and the project list in Playwright. Follow the shared paged-list
  helper for presence and absence checks. The WT-25 search and MCP access regressions
  continue to exercise the shared reachability decision.

## Test plan (written first, in this order)

| #   | Level       | Test                                                                                                                                                                                                                                                                                                  | Covers criterion                        |
| --- | ----------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------- |
| 1   | Integration | Grant an existing team, compare discovery, search and direct reads before and after joining or leaving, and verify role limits.                                                                                                                                                                       | Current membership and role permissions |
| 2   | Integration | Exercise grant listing, pagination, repeat mutations, permission failures, invalid targets and Audit log attribution.                                                                                                                                                                                 | Management authority and audit          |
| 3   | Integration | Remove a member, revoke a team grant and delete a team. Check access with only that team, a separate direct grant and another team.                                                                                                                                                                   | Independent access paths                |
| 4   | Integration | Open streams for affected and unaffected actors, change access through the public routes and send another event. Check end of stream after loss and continued delivery with surviving access, including direct revocation with a team grant still in place. Check loss followed by immediate regrant. | Live sync and effective revocation      |
| 5   | E2E         | Grant and revoke a team from project settings. Verify a team-only member can discover and open the project before revocation and loses access afterward.                                                                                                                                              | Browser grant management and discovery  |

## Decisions approved by the owner

- Use the proposed relation, audit actions and separate versioned API resource.
  Adding a `teamGrants` field to the existing strict access response would make old
  clients reject it, so this spec proposes a new paginated resource.
- Existing human `teams:manage` authority suffices to add and remove members
  of a team that has restricted-project grants. This makes team membership responsible
  for the project's team-granted audience. Requiring project authority on every
  affected project would change the existing Teams authorization rules.
- Team deletion removes all its project grants. Live sync ends for accounts that lose
  their last access path.

## Risks

- WI-208 starts independently. Coordinate changes in project grant authorization,
  route registration, Audit log schemas, generated OpenAPI and migration numbering
  when bringing in the latest `main`.

## Deviations

## Implementation record

- **Red:** `8ee79ee`. The reachability test reached the new grant operation after
  establishing the hidden-project baseline. The route was absent (1 failure).
- **Green:** The reachability test passed after the team grant and shared predicate
  were added. The management test then failed at the missing list operation and passed
  after list and revoke were implemented (2 passing tests).
- **Live sync Red:** Four cases failed. Immediate rejoin left the prior connection
  open, direct revocation closed a connection with a surviving team grant, and two
  deletion cases lacked an audit entry for the removed grant.
- **Live sync Green:** All eight targeted PostgreSQL tests passed after changes to
  membership and grant removal started publishing revocations only for accounts
  that lost all access paths.
- **Browser Red:** The Playwright project-settings journey created its project and
  team, then failed at the missing team picker (1 failure).
- **Browser rerun:** Grant, discovery and Live sync revocation passed in the browser.
  The final paged assertion expected a table after revocation, when the member had no
  projects left. The journey now seeds a public control project and checks that it is
  present alongside the assertion that the restricted project is absent.
- **Gate record (2026-12-11, this machine, after taking in `main`, which gained only
  `docs/README.md`):** `pnpm check` passed; `pnpm openapi:generate` changed nothing;
  `pnpm test` 4368/4368; `pnpm test:e2e` 188 passed and four failed, the team-grants
  journey among the passes. The four (three `accessibility` cases in dark mode, among them
  avatars, and the `sprints-ui` accessibility case) are in pages this item does not change;
  their two spec files then passed 51/51 alone with two workers. No other worktree ran
  Vitest or Playwright during the gate.

## Review

- **Standards:** The review found no hard standards violations. The grant settings
  now use the successful operation response to update the visible list, so a failed
  follow-up read cannot report a committed self-revocation as failed. The two team
  lookups use the same lock mode and handle a missing row according to each operation.
- **Spec:** The integration tests now check organization-visible operations, additional
  grant-management refusals and continued event delivery to an unaffected subscriber
  on the same connection test. The review found the shared predicate, transaction
  ordering and audit attribution in line with this spec.

## Follow-ups

- Retro: none new. The full Playwright run under load failed four accessibility cases
  that pass alone, as recorded for WS-205 and WS-206; the one-gate-per-machine lock
  (WI-203) is where that belongs.
