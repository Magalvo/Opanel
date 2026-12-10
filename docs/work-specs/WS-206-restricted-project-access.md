# WS-206 — Create and protect restricted projects

- Status: Approved (approved by the owner on 2026-12-10 in the coordination chat, within WT-25)
- Work-item: [WI-206](../work-items/WI-206-restricted-project-access.md)
- Work-track: [WT-25](../work-tracks/WT-25-project-visibility.md)
- Canonical docs: [0001](../canonical/0001-ai-qa-agents-and-triage.md),
  [0002](../canonical/0002-realtime-sync.md), [0003](../canonical/0003-task-management.md),
  [0004](../canonical/0004-api-conventions.md), [0005](../canonical/0005-mcp-server.md)

## Approach

Protect reads, writes and Live sync before enabling restricted creation. Put the project
visibility rule in the service layer and reuse it for both project lookups and query filters.
Apply the filter before pagination and aggregation. Cover routes that start from a ticket,
comment, epic or sprint, and derived results such as home counts, linked tickets and activity. The actor's role and any agent
token restrictions still apply. Ticket assignment cannot confer access.

Keep creation and initial grants in one transaction. Explicitly grant the creating human
access during restricted creation and audit that grant along with any selected recipients.
Serialize grant changes with project writes that rely on them. Record the acting account
for each effective grant or revocation in the Audit log.

Use the same access rule at Live sync subscription, during heartbeat checks and before
delivering events. A committed revocation must prevent subsequent project events from
reaching an open stream. Publish an internal account-specific revocation on the existing
ordered notification path. Close the prior connection even if the account has since regained
its grant. The heartbeat also checks access on idle streams.

## Files

| Path                                                         | Change                                                                        |
| ------------------------------------------------------------ | ----------------------------------------------------------------------------- |
| `src/server/db/schema/` and `src/server/db/migrations/`      | Add visibility and direct grants.                                             |
| `src/server/services/`                                       | Apply the access rule, manage grants and record audit entries.                |
| `src/server/http/event-stream.ts`                            | Recheck access for open subscriptions.                                        |
| `src/lib/schemas/`, `src/lib/openapi/` and `src/app/api/v1/` | Define and serve the approved contract, then regenerate OpenAPI.              |
| `src/components/projects/` and project navigation            | Add explicit creation choice and grant management, and respect denied access. |
| Existing integration and Playwright journeys, including MCP  | Verify the behavior at the agreed public interfaces.                          |
| Canonical docs and `CHANGELOG.md`                            | Record the new access behavior and v1 compatibility.                          |

## Data model changes

Add non-null `projects.visibility` constrained to `organization` or `restricted`,
with `organization` as the default for existing rows and legacy creation. Add
`project_direct_grants` keyed by `(project_id, account_id)` with foreign keys to
projects and accounts. Generate a Drizzle migration for the change. Team grants and
Admin recovery are covered by WI-207 and WI-208.

## API contract

- `POST /api/v1/projects` keeps `projects:manage` and the existing 201 response.
  Add optional `visibility` and `directGrantAccountIds` request fields. Omitted
  visibility means organization-visible. Accept up to 100 initial account IDs with
  explicit `restricted` visibility. The grant operations can add accounts after creation. Validate the entire request before publishing the project.
  The web form requires a choice and always sends it.
- `GET /api/v1/projects/{projectId}/access` returns the visibility and directly granted
  accounts with their IDs, names and kinds. `POST` and `DELETE` on
  `/api/v1/projects/{projectId}/access/{accountId}` idempotently grant and revoke direct
  access. A grant returns `200` with the account and a revocation returns `204`. The routes require a human with `projects:manage` and access to
  the project. Admin recovery is tracked in WI-208. Mutations on organization-visible
  projects and grants to inactive or unknown accounts return `400`. Project visibility
  and grants remain available in archived project settings.
- Preserve the existing Project response schema, including for list, create and version
  conflicts. Existing clients can parse those responses with their current strict Zod
  schema. MCP continues to use the published API and inherits its visibility checks.

## Seams

- Versioned API operations against real PostgreSQL fixtures verify role and project
  reachability through requests, responses and Audit log entries.
- The project, search and MCP journeys verify what users and agents can discover or
  open through existing entry points.
- The Live sync journey opens an event stream, observes an allowed event, revokes the
  grant and checks that the connection ends and receives no subsequent project event.

## Test plan (written first, in this order)

| #   | Level       | Test                                                                                                                                                                                            | Covers criterion                      |
| --- | ----------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------- |
| 1   | Integration | Compare allowed and denied actors for direct reads and writes, discovery, search, pagination, derived and cross-project data using restricted fixtures. Check organization-visible regressions. | Visibility and public operations      |
| 2   | Integration | Verify creation and initial grants are atomic. Verify legacy requests and response parsing, invalid audience rejection and audit attribution.                                                   | Creation, compatibility and Audit log |
| 3   | Integration | Verify role limits and the effect of grant removal. Check that assigning a ticket to an account does not make the project accessible.                                                           | Role limits and revocation            |
| 4   | Integration | Use the public events route and grant management to verify revocation with an open connection, including a project write immediately after revoke.                                              | Live sync revocation                  |
| 5   | E2E         | Use existing project, search, direct navigation, MCP and Live sync journeys to verify allowed and denied actors.                                                                                | User and agent entry points           |

## Decisions approved by the owner

- Existing `POST /api/v1/projects` requests keep their organization-visible behavior
  and response. Accept optional visibility and initial direct grants. The web form
  requires an explicit choice.
- Authorized grant managers may make audited direct grants to agent accounts. An
  agent must also meet the existing token project limits and scopes.

## Risks and open questions

- Project keys are globally unique. A duplicate-key response for an otherwise valid
  create still exposes key availability to callers with `projects:manage`; it should
  carry no project details. This preserves the existing v1 uniqueness behavior.
- Canonical doc 0003 describes organization-wide visibility as universal for humans.
  Update that text when shipping the approved change, along with the agent access and
  Live sync descriptions where relevant.

## Deviations

- The grant operation uses `POST` to follow the v1 write conventions in canonical doc 0004. A repeat still gives the same direct access and creates no duplicate audit entry.
- Live sync sends a server-only revocation signal for the affected account. The public
  SSE contract keeps its existing event types.

## Implementation record

- **Red:** `e4642be`. The new project route test expected `201` for restricted creation.
  The existing strict request schema returned `400` (1 failure).
- **Red:** The open Live sync test received a task event after revocation (1 failure).
  The cross-project activity test exposed the other ticket's key (1 failure). The grant
  test could not load the missing access routes (1 failure). The new UI cases reproduced
  submission before a choice, absent access settings and content that stayed on screen
  when Live sync ended (one failure per targeted run).
- **Existing tests changed:** organization-wide creation UI cases now choose visibility
  before submitting. Audit schema expectations include the two new access actions. The
  MCP read journey now checks the same restricted project before a grant, with the grant
  and after revocation. Project access service coverage classifies the new exports.
- **Targeted integration:** 149 tests passed across the project API, event route and
  service authorization coverage on the initial implementation.
- **Targeted UI:** 134 tests passed once the project form and settings were wired.
- **Review Red and Green:** the first revocation notification test left the revoked
  stream open (1 failure). After the internal signal change, the stream and hub suites
  passed all 16 tests.
- **First full Playwright run:** 187 passed and four failed. The new browser journey used
  an uppercase seeded email and received 401. Three existing cases timed out.

## Review

- **Standards:** align the grant endpoint with v1 write conventions. Keep resource-specific
  404 responses for hidden references and missing references. Filter the proposed ticket
  parent before applying parent rules.
- **Spec:** terminate the revoked connection in notification order even after immediate
  regrant. Exercise discovery with a cursor and compare representative content reads before
  a grant, with the grant and after revocation.
- **Retest:** the restricted-reference test reproduced three mismatched responses before
  the fix. After the fix, the project and events API suites passed all 14 tests.

## Follow-ups
