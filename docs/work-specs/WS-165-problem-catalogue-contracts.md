# WS-165 — Contracts and OpenAPI list catalogue codes

- Status: Approved (within WT-19)
- Work-item: [WI-165](../work-items/WI-165-problem-catalogue-contracts.md)
- Canonical docs: [0004](../canonical/0004-api-conventions.md) sections 4 and 6; work-track
  [WT-19](../work-tracks/WT-19-problem-catalogue.md) (decisions 3, 4 and 7, slice 2)

## Approach

WT-19 decisions 3, 4 and 7 (slice 2) apply. WI-164 built `PROBLEM_CATALOGUE` in
`src/lib/schemas/problem.ts`; this item makes **endpoint contracts** list catalogue codes
and builds the OpenAPI descriptions of those responses from the entries' `documentation`.
Doc 0004 and the agents guide stay to WI-166.

**A code-listed response.** `src/lib/openapi/contract.ts` gains a fifth kind of response:

```ts
/** An error response that lists its Problem codes; OpenAPI describes it from the catalogue. */
export interface ProblemCodesResponseContract {
  problems: readonly [ProblemCode, ...ProblemCode[]];
}
```

It carries no hand-written description. The document builder writes one line per code,
in the contract's order: ``- `code`: <catalogue documentation>``. The body schema is
`Problem`, as for any other problem response.

**Versioned writes.** `versionConflictResponse(entity, otherCodes)` keeps its signature and
still returns `conflictOf` (the entity that fills `current`, decision 4) and `otherCodes`.
It no longer writes a description: the builder describes the response from the catalogue
entries of `version_conflict` and then each other code, the same way as a code-listed
response. `version_conflict`'s entry already says that `current` holds the entity; the
catalogue's `hasCurrent` flag stays the only place that marks it. `OTHER_CONFLICTS` (the
shared prose map in `src/lib/openapi/responses.ts`) is deleted, and
`VersionConflictResponseContract` loses its `description` field.

**Checks in the builder** (seam 2), each an `Error` naming the operation and status, as the
WS-158 `413`/`415` check does:

1. every listed code (in `problems` or `otherCodes`) is a key of `PROBLEM_CATALOGUE`;
2. its catalogue `status` is the status it is listed under;
3. no code is listed twice in one response, and `otherCodes` never lists
   `version_conflict`;
4. a prose problem response (`{ description, problem: true }`) names at most one catalogue
   code in backticks: a response that names more must list them as `problems`.

**The token's `429`.** Today `route()`'s per-token limit is documented by appending a
sentence to the operation's own `429`. When the own `429` lists `problems`, the builder adds
`rate_limited` to the list instead (if absent), so the description stays catalogue-built.
An operation a token may call whose own `429` is prose is refused by the builder (check 4's
reason: it would become a prose multi-code response). Operations without their own `429`
keep the single-code token sentence as today.

**Migration.** Every response that names more than one code moves onto `problems` (found
by listing every problem response of `contracts` with a throwaway script, not from memory):

| Operation                            | Status | Codes                                                                                                                                             |
| ------------------------------------ | ------ | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| `POST /auth/sign-in`                 | 429    | `rate_limited`, `server_busy`                                                                                                                     |
| `POST /me/password`                  | 429    | `rate_limited`, `server_busy`                                                                                                                     |
| `POST /setup`                        | 403    | `forbidden`, `invalid_setup_token`, `setup_token_not_configured`                                                                                  |
| `POST /account-links/accept`         | 429    | `rate_limited`, `server_busy`                                                                                                                     |
| `DELETE /columns/{columnId}`         | 409    | `last_done_column`, `column_not_empty`, `project_archived`                                                                                        |
| `POST /projects/{projectId}/labels`  | 409    | `label_name_taken`, `too_many_labels`, `project_archived`                                                                                         |
| `POST /projects/{projectId}/tasks`   | 409    | `project_archived`, `account_inactive`, `too_many_subtasks`, `no_active_sprint`, `subtask_follows_parent`, `sprint_completed`, `sprints_disabled` |
| `DELETE /tasks/{taskId}`             | 409    | `project_archived`, `has_subtasks`                                                                                                                |
| `POST /tasks/{taskId}/links`         | 409    | `link_exists`, `too_many_links`, `project_archived`                                                                                               |
| `POST /projects/{projectId}/sprints` | 409    | `sprints_disabled`, `project_archived`                                                                                                            |
| `DELETE /sprints/{sprintId}`         | 409    | `sprint_not_planned`, `project_archived`                                                                                                          |
| `POST /agents/{agentId}/tokens`      | 409    | `too_many_tokens`, `agent_disabled`                                                                                                               |
| `GET /projects/{projectId}/events`   | 429    | `too_many_streams` (the builder adds the token's `rate_limited`)                                                                                  |
| the 11 versioned writes              | 409    | unchanged `otherCodes`; description now catalogue-built                                                                                           |

Responses that name one code, or none, keep their prose (the item covers multi-code
responses only). The three prose `409`s of the accounts operations are all `conflict`
(`account-management.ts`), so they stay prose.

**On the wire nothing changes**: no service, route, factory or status moves; only
`docs/api/openapi.json` descriptions change, regenerated with `pnpm openapi:generate`.

## Files

| Path                                                                              | Change                                                                    |
| --------------------------------------------------------------------------------- | ------------------------------------------------------------------------- |
| `src/lib/openapi/contract.ts`                                                     | modify: `ProblemCodesResponseContract`; versioned contract drops prose    |
| `src/lib/openapi/responses.ts`                                                    | modify: delete `OTHER_CONFLICTS`; `versionConflictResponse` without prose |
| `src/lib/openapi/document.ts`                                                     | modify: catalogue-built descriptions, checks 1 to 4, token `429` merge    |
| `src/lib/openapi/document.test.ts`                                                | modify: seam 2 tests                                                      |
| `src/lib/schemas/{auth,columns,labels,tasks,task-links,sprints,agents,events}.ts` | modify: multi-code responses list `problems`                              |
| `docs/api/openapi.json`                                                           | regenerate                                                                |
| `src/lib/openapi/document-testing.ts`                                             | modify: `documentedDescription` test helper (deviation 1)                 |
| `src/lib/schemas/{auth,columns,teams}.test.ts`                                    | modify: read descriptions from the document (deviation 1)                 |
| `docs/work-items/WI-165-*.md`                                                     | modify: status                                                            |
| `docs/work-specs/WS-165-*.md`                                                     | this file                                                                 |
| `CHANGELOG.md`                                                                    | modify: Unreleased line                                                   |

## Data model changes

None.

## API contract

None on the wire: same operations, statuses, **Problem codes** and bodies. The OpenAPI
document's descriptions of multi-code error responses change wording (built from the
catalogue); schemas, `anyOf` of versioned `409`s and `Retry-After` stay.

## Seams

Seam 2 from WT-19: **endpoint contract → OpenAPI document** (`buildOpenApiDocument` with
real or test contracts). Catches: listed codes exist in the catalogue and match the
status; descriptions are the catalogue's documentation; prose multi-code responses are
refused; versioned `409`s keep `conflictOf` / `anyOf`; the token `429` merges into a list.
Misses: whether a service can actually throw each listed code (unchanged runtime, covered
by the integration suites) and doc 0004 / the agents guide (WI-166).

## Test plan (written first, in this order)

| #   | Level | Test                                                                                                                                                                 | Covers criterion |
| --- | ----- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------- |
| 1   | unit  | a test contract listing `problems` gets a `Problem` body and one description line per code, each the catalogue's `documentation`, in order                           | 1, 2             |
| 2   | unit  | the builder refuses a listed code missing from the catalogue, one listed under another status, and a duplicate                                                       | 4                |
| 3   | unit  | the builder refuses a prose problem response naming two catalogue codes                                                                                              | 1, 2             |
| 4   | unit  | a versioned `409`'s description is built from `version_conflict` and each other code's entry; `anyOf` / `$ref` stay; `otherCodes` with `version_conflict` refused    | 3, 4             |
| 5   | unit  | an own `429` listing `problems` on a token operation gains `rate_limited`; a prose own `429` on one is refused                                                       | 1                |
| 6   | unit  | over the real `contracts`: every multi-code response lists catalogue codes and its description contains each code's documentation; no prose response names two codes | 1, 2, 4          |
| 7   | unit  | over the real `contracts`: the migrated operations list exactly the codes of the table above (the codes their prose named)                                           | 5                |
| 8   | gate  | `pnpm check`, `pnpm test`, `pnpm test:e2e`; regenerated `openapi.json` matches                                                                                       | 5                |

## Risks and open questions

None for the owner: decisions 3 and 4 settle the shape. Risk: a contract whose prose
named a code with a different word than the code itself, or a service that throws a code
its contract never named; neither changes here (the lists are the codes the prose named),
and no audit of services against contracts is in scope.

## Deviations

## Implementation record

## Follow-ups
