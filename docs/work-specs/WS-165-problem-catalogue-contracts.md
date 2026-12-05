# WS-165 — Contracts and OpenAPI list catalogue codes

- Status: Done (approved within WT-19; done on 2026-12-05)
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

1. **Three schema tests read descriptions from the document.** `auth.test.ts`,
   `columns.test.ts` and `teams.test.ts` read `responses[n].description` straight off the
   contracts; a code-listed or versioned response has no `description` any more, so they
   now read the OpenAPI document's description through a new test helper,
   `documentedDescription` in `src/lib/openapi/document-testing.ts` (beside
   `documentedStatuses`). The assertions (which codes each response names) are unchanged.
   Behaviour, scope and the wire are unchanged.
2. **Eleven versioned writes, not twelve.** The migration table said 12; the throwaway
   listing finds 11. Corrected above.
3. **The token's `429` on the events stream reads the catalogue's `rate_limited`
   sentence**, no longer "The API token made too many requests". The approach above says
   so; noted here because the WS-083 test "documents the token's 429 on every operation a
   token may call" changed with it (implementation record).

## Implementation record

- **Reproduced first:** contracts carried hand-written prose for 13 multi-code responses
  and `OTHER_CONFLICTS` built the versioned `409`s' prose; nothing refused a code missing
  from the catalogue or listed under the wrong status. Listed with a throwaway script over
  `contracts` (every problem response, its status and description).
- **Red:** `7a93b43`: 25 failing tests in `document.test.ts` (no `problems` kind, no
  builder checks, migrated operations not listing codes); the one-code prose test passed,
  as it should.
- **Green:** `601c966`: `ProblemCodesResponseContract`, catalogue-built descriptions,
  checks 1 to 4, the token `429` merge, 13 contracts migrated, `openapi.json` regenerated
  (24 `description` lines changed, nothing else).
- **Existing tests changed:**
  - `document.test.ts` "documents the token's 429 on every operation a token may call, and
    nowhere else (WS-083)": a token operation's `429` names `rate_limited` (the token's
    sentence, or the code added to the operation's list); a non-token one never carries the
    token's sentence. Before, it looked for the sentence only, which a listed `429` no
    longer has.
  - `document.test.ts` "keeps an operation's own 429 and adds the token's to it (WS-083,
    WS-165)": the test contract's own `429` lists `problems`, since a prose own `429` on a
    token operation is now refused.
  - `auth.test.ts` (setup `403`, busy-server `429`s), `columns.test.ts` (delete-column
    `409`), `teams.test.ts` (delete-team `409`): deviation 1.
- **Quality gate** (on `835ec9b`, `main` taken in; another two sessions ran their suites on
  the same machine and PostgreSQL throughout):
  - `pnpm check`: typecheck and lint passed; format:check failed once on this file,
    formatted, then clean.
  - `pnpm test`: four full runs failed only on load: 30, 76, 18, then 9 failures, a
    different set each time, all `Test timed out in 5000ms` or deadlocks in test cleanup
    after a timeout. The files that failed passed alone, except `bug-reports` and
    `task-move` integration, which failed the same way on an unchanged `origin/main`
    checkout (6 failures, same timeouts and deadlocks), so not this change. A fifth run
    with `--maxWorkers=2`: 3654 passed, 1 failed (`mcp/src/write-tools.test.ts`, a 5 s
    timeout); that file alone: 26 passed.
  - `pnpm test:e2e`: 168 passed.
- **Quality gate on `5bba7ed`** (`main` taken in again, after WI-166, WI-174, WI-177 and
  WI-178 merged; only `CHANGELOG.md` conflicted, both lines kept; `openapi:generate`
  unchanged):
  - `pnpm check`: passed.
  - `pnpm test --maxWorkers=2`: 3702 passed, 2 failed, both 5 s timeouts
    (`task-restore`, `viewer-writes` integration); those two files alone: 50 passed.
  - `pnpm test:e2e`: 167 passed, 1 failed (`security-headers.spec.ts:72`, the browser's
    CSP report arrived late); that file alone: 5 passed.

## Code review

`/code-review` against `main` (Standards and Spec sub-agents, fresh context each).

- **Fixed** (`5d2c23d`):
  - `otherCodes` listing `version_conflict` was refused only through the duplicate check
    ("listed twice"); it now has its own message naming the rule (spec c1).
  - Test 7 did not pin the versioned writes' codes; the eleven are now rows of the same
    `it.each` (spec a2).
  - `documentedDescription` returned `""` for a missing status, so a `not.toContain` could
    pass vacuously; it throws (standards).
  - `auth.test.ts` imported from `document-testing` twice (standards).
  - Test 7's name described history ("answered … in prose before"); now "%s lists its %s
    codes" (standards).
  - The Files table missed the test helper and three schema tests; added (both).
- **Answered, not changed:**
  - _No prose response names two codes over the real contracts is not its own test (spec
    a1)._ The builder refuses one, so every test that builds the real document (and the
    committed-snapshot test) fails on it; a separate test would repeat that.
  - _`where, status` travel together; data clump (standards)._ Four private functions in one
    module; a type would add more than it removes. The test's `where.split(" ")` stays a
    test-local detail.
  - _`describeCodes` takes `string`, not `ProblemCode` (standards)._ Deliberate: check 1
    exists for a code that is not one (a cast, or JSON), so the runtime type is `string`.
  - _Duplicated document-parsing in tests (standards)._ Each parses a different shape it
    asserts on; shared helpers would hide what each checks.
  - _`teams.test.ts` mixes the contract and the document (standards)._ It checks the
    contract's kind (`problem: true`) and the documented text; both are its subject.
  - _The events `429` lost the "API token" wording (spec c2)._ As the approach decides
    (deviation 3); the catalogue sentence is what WT-19 decision 3 asks for.
  - _`checkProse` sees only backticked codes, and operation-level descriptions are not
    checked (spec c3)._ As specified: codes are written in backticks throughout, and the
    item covers responses.

## Follow-ups

None from implementation. `/retro` is not run yet: it is started only by the owner, so its
proposals are still to be recorded. Worth weighing there: the integration suite times out
under parallel sessions on one machine (5 s per test), even on `main`.
