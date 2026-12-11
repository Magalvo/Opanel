# WS-232 — An operation answers only the problem codes its contract declares

- Status: Done (approved by the owner on 2026-12-11)
- Work-item: WI-232
- Canonical docs: [0004 API conventions](../canonical/0004-api-conventions.md) (sections 4
  and 7), [0005 MCP server](../canonical/0005-mcp-server.md) (agents read the document)

## Approach

Each `EndpointContract` (`src/lib/openapi/contract.ts`) declares its error responses per
status in one of three ways: prose (`problem: true`, which may name one code in
backticks), a list (`problems: [...]`, WT-19), or a version conflict
(`versionConflictResponse`, with its `otherCodes`). The OpenAPI document
(`src/lib/openapi/document.ts`) adds the rest itself: `401` and `403` on non-public
operations, `400` on every operation and `413` and `415` on one with a body (WS-158), and
the token's `429 rate_limited` (WS-083). `route()` (`src/server/http/route.ts`) sends any
thrown `ApiError` as it is (`withSharedBehaviour`), and nothing compares its code with any
of this. Checked on `main` on 2026-12-11: about 80 contracts, 72 prose problem responses,
13 listed, 11 version conflicts.

Decided with the owner on 2026-12-11:

1. **Scope.** Every `/api/v1` operation built with `route()`. The catch-all for unknown
   paths has no contract and is out, as are the MCP server and the add-ons, which are
   clients.
2. **What is declared.** One function, beside the document's builder and used by it, so the
   two cannot disagree. Per operation:
   - a listed response: its codes;
   - a version conflict: `version_conflict` and its `otherCodes`;
   - a prose response: the one code it names (`checkProse` already refuses more), or,
     naming none, its status's **base code** from doc 0004 section 4 (`400
invalid_request`, `401 unauthenticated`, `403 forbidden`, `404 not_found`, `409
conflict`, `413 payload_too_large`, `415 unsupported_media_type`, `429 rate_limited`,
     `500 internal_error`);
   - the responses the document derives (`CREDENTIAL_RESPONSES`, `derivedRequestResponses`,
     `withTokenLimit`), read by the same rule;
   - `500 internal_error` on every operation.
     To get there, the document's assembly of an operation's responses (today inside
     `toOperation`) becomes a function both use.
3. **Enforcement.** In `withSharedBehaviour`, an `ApiError` whose code the operation does
   not declare: outside production, is answered as `internal_error`, and the check logs
   (`logError`) the request id, the operation, the status and the code, nothing of the
   request, so the test fails (deviation 3); in production, is answered exactly as today, and a warning is logged
   with the operation, the status and the code, nothing of the request. Which mode applies
   is a `route()` option, read from `NODE_ENV` by default, so tests can drive both.
4. **Today's mismatches.** Found by running the full suite with the check on. Each is
   fixed by declaring the code in its contract, regenerating the document
   (`pnpm openapi:generate`). One that looks like a bug in the service (a code the
   operation should never answer) is raised with the owner, not declared. The list, each
   with its fix, goes in the implementation record.
5. **Tests.** Unit tests of the declared-codes function; `route()` tests for a declared
   code, an undeclared code outside production and in production; a document test that
   every code the document lists for an operation is declared and the reverse. The 44 test
   files that call route handlers are the net. Limit accepted: only codes some test
   provokes through a route are caught.
6. **A small change:** this work-item and work-spec, approved by the owner.

The interface, roughly: `declaredProblemCodes(contract): ReadonlySet<ProblemCode>` in
`src/lib/openapi/`, and the responses function it shares with the document. The exact
shape is settled test-first.

## Files

| Path                                        | Change                                                         |
| ------------------------------------------- | -------------------------------------------------------------- |
| `src/lib/openapi/declared-problems.ts`      | create (the declared codes, from an operation's responses)     |
| `src/lib/openapi/declared-problems.test.ts` | create                                                         |
| `src/lib/openapi/document.ts`               | modify (an operation's responses in one function, shared)      |
| `src/lib/openapi/document.test.ts`          | modify (document and declared codes agree)                     |
| `src/server/http/route.ts`, `route.test.ts` | modify (the check, its two modes)                              |
| `src/lib/schemas/*.ts`                      | modify (each contract that answers a code it does not declare) |
| `docs/api/openapi.json`                     | regenerate (`pnpm openapi:generate`)                           |
| `docs/canonical/0004-api-conventions.md`    | modify (section 4: the rule)                                   |
| `CHANGELOG.md`                              | modify (one line under Unreleased)                             |

## Data model changes

None.

## API contract

No change to what any operation answers. The document gains each code an operation
already answers and did not declare; adding a documented response is not a breaking change
(hard rule 9 holds: the contracts change, the document stays generated).

## Seams

- **`declaredProblemCodes`** (in-process). Catches a wrong reading of a contract: a prose
  response's base code, a list, a conflict, the derived responses. Misses what services
  throw.
- **`route()`** with a fake handler that throws (`route.test.ts`). Catches the check and
  its two modes. Misses which codes real services throw.
- **The document test.** Catches the document and the declared codes drifting apart.
- **The existing route-level tests** (44 files, unit and integration). With the check on,
  catch each code a tested path answers undeclared. Miss untested paths.

## Test plan (written first, in this order)

| #   | Level       | Test                                                                                                                                       | Covers criterion |
| --- | ----------- | ------------------------------------------------------------------------------------------------------------------------------------------ | ---------------- |
| 1   | unit        | `declared-problems.test.ts`: a listed response, a conflict with other codes, prose naming a code, prose naming none (base code per status) | 2                |
| 2   | unit        | same file: the derived responses (non-public, public, with a body, token or session), and `internal_error` always                          | 2                |
| 3   | unit        | `document.test.ts`: for every contract, the document's codes equal the declared codes                                                      | 1                |
| 4   | unit        | `route.test.ts`: a declared code is answered as today                                                                                      | 3, 4             |
| 5   | unit        | `route.test.ts`: an undeclared code outside production fails, naming the operation, the status and the code                                | 3                |
| 6   | unit        | `route.test.ts`: an undeclared code in production is answered as today, with one warning and nothing of the request                        | 4                |
| 7   | integration | the full suite with the check on; each mismatch declared or raised (implementation record)                                                 | 5                |
| 8   | gate        | `pnpm check`, `pnpm test`, `pnpm test:e2e`                                                                                                 | 7                |

## Risks and open questions

- **A public state-changing operation refused by the same-origin check.** `route()` answers
  `403 forbidden` before the handler, but public operations get no derived `403` in the
  document. If the suite finds it, the document's derived responses gain it (a fix of the
  document, by rule 2), rather than each public contract listing it.
- **How many mismatches.** Unknown until the suite runs with the check on. If they are many,
  or some look like service bugs, the implementation stops and reports them to the owner
  before declaring them in bulk.
- **Prose that means another code than its status's base code** (a `409` in prose that is in
  fact `project_archived`). The check finds it, since the base code is then the only one
  declared; the fix is to name or list the real code.

## Deviations

1. **The document lists `500 internal_error` on every operation** (owner, 2026-12-11,
   option A). Decision 2 declares `internal_error` on every operation and criterion 1 asks
   that a declared code be in the document; the document had no `500`. The shared
   responses function (`operationResponses`) now adds a prose `500` to each operation,
   whose base code is `internal_error`, so the document and the declared codes agree
   exactly. Every operation in `docs/api/openapi.json` gains a `500`; no answer changes.
2. **A public operation that changes state declares the same-origin `403`** (risk 1, as the
   risk decided: a fix of the document's derived responses). Today the three such
   operations (`POST /auth/sign-in`, `/setup`, `/account-links/accept`) each list their own
   `403`, which wins, so the document did not change.
3. **In `fail` mode the check writes its own log line** (owner, 2026-12-11, option A).
   Decision 3 had an undeclared code replaced by a thrown `Error` that the existing path
   logs, but that path logs only `describeError()` (the class name, WS-042), so the line
   would not have named the operation or the code. The check logs through `logError` the
   request id, the operation, the status and the code, nothing of the request, and answers
   `internal_error`; decision 3 is corrected to say so. The two modes are a `route()`
   option, `undeclaredProblems` (`UndeclaredProblemMode`), with `logWarning` beside
   `logError`; the default is read from `getNodeEnv()` only when an undeclared code is
   thrown.
4. A prose problem response under a status with no base code (none today) is refused by
   `declaredProblemCodes` with an error naming the operation and status.

## Implementation record

- **Function:** `src/lib/openapi/declared-problems.ts`: `operationResponses` (moved from
  `toOperation` with the derived responses), `declaredProblemCodes`, `operationName`,
  `codesNamedIn` (shared with the document's `checkProse`). `route()` computes the declared
  set once, when first needed.
- **Red:** written before the code, each run and seen failing: test plan row 1-2 (module
  missing), the same-origin `403` cases (4 failing), rows 5-6 in `route.test.ts` (2
  failing), row 3 in `document.test.ts` (failing on `internal_error` only, until option A).
  The red and green steps landed in one commit, `a7b60fe`.
- **Mismatches (test plan row 7):** the full Vitest suite (311 files, 4464 tests) ran with
  the check on and a temporary, uncommitted recorder of every undeclared code. It recorded
  **none in a real contract**: the only two records were the new `route.test.ts` cases that
  throw an undeclared code on purpose. No contract needed a code declared, and none was
  raised as a service bug.
- **Existing tests changed:**
  - `src/server/http/route.test.ts`: `publicThing` now declares the `404`, the
    `version_conflict` and the `429` its tests throw; "rejects a state-changing request from
    another origin" routes a contract whose method is the request's, so its `403` is
    declared.
  - `src/lib/openapi/document.test.ts` (5 tests asserting exact status lists) and
    `src/lib/schemas/comments.test.ts` ("with the documented responses"): gain `"500"`
    (deviation 1).
- **Quality gate:** the sweep run above (before option A) failed only on row 3's 77
  `internal_error` cases, fixed by option A, and on `scripts/docs-index.test.ts`, a 5 s
  timeout under load that passes alone. The full gate on `46e8350` (`main` taken in by
  `3bfda3e`, no file change from it): `pnpm check` green; `pnpm test` 311 files, 4465 tests
  green; `pnpm test:e2e` 189 passed, 2 failed (`live-pages.spec.ts:150`, a renamed column
  not yet visible; `search-flow.spec.ts:50`, the list URL's `sort` still empty), both green
  when run again alone, and the server logged no undeclared code. Only WS-232's text changed
  after the gate (`9dace82`).
- **`main` taken in again** (`227cdcd`, WI-207 and WI-208): `document.ts` and `route.ts`
  conflicted on WI-208's session-only permission operations (`sessionOnly`,
  `requiresSession`). `tokenMayCall` now reads `requiresSession`, so they declare no token
  `429`, as the document gives them (a new test, red first). The document, regenerated, has
  82 operations, each with its `500`; the five new ones (team grants, access recovery)
  already declare the codes they answer. The full gate on `227cdcd`, which is also the sweep
  for them (the check fails a test outside production): `pnpm check` green; `pnpm test` 313
  files, 4485 tests green; `pnpm test:e2e` 192 passed, 1 failed
  (`accessibility.spec.ts:799`, the board's card not yet showing its avatar, the board-load
  case of the WI-231 follow-up), green when run again alone; no undeclared code logged.

- **`/code-review`** against `origin/main` (both axes). Standards: no hard violation. Fixed:
  the state-changing methods, written twice, are one `changesState()` that `route()` and the
  derived `403` share; the mode is one type, `UndeclaredProblemMode`; `checkedProblem` is
  `problemToSend`, which always returns the problem to send; the route tests share one
  `throwing()` helper; the mode reads `getNodeEnv()` rather than the whole configuration.
  Answered: the module keeps its name `declared-problems.ts` (the Files table above), though
  it also holds the responses the document derives, because their one purpose here is to be
  read by both; `document.test.ts` keeps its own copy of the base codes, as an oracle
  independent of the code it checks. Spec: no requirement missing. Fixed: doc 0004 said an
  operation "answers only" its declared codes, which production does not enforce; it now
  says the contract declares every code the operation answers. Raised with the owner: the
  fail mode's form, kept (deviation 3). Left as a follow-up: the latent gap below.

## Follow-ups

1. **An own `401` or `403` can drop a base code `route()` answers itself.** A non-public
   contract's own `403` that lists codes without `forbidden` replaces the derived `403`, so
   `route()`'s own permission or origin refusal would become undeclared (the test "lets an
   own 403 replace the derived one's base code" shows the reading). No contract does so
   today (`/setup` lists `forbidden`; the other own `401`/`403` responses are prose). A guard
   in `operationResponses`, refusing such a contract, would close it. Read, not run.

From `/retro` (2026-12-11), in order of severity:

2. **An undeclared code is hard to see in a failing test** (automated checks). Most route
   tests pass a silent `logError` (`quiet`), so a test that provokes an undeclared code
   fails only as `expected 404, received 500`, without the operation or the code. Finding
   the mismatches took a temporary, uncommitted recorder in `route.ts`. Proposal: a Vitest
   setup that records each fail-mode line whatever `logError` is, and prints it with the
   failing test, or makes the test fail with it.
3. **The gate under load gives false failures** (automated checks). Here:
   `scripts/docs-index.test.ts` timed out at 5 s inside the full suite, and
   `tests/e2e/live-pages.spec.ts:150` and `tests/e2e/search-flow.spec.ts:50` failed, all
   green alone. Proposal: a timeout for the docs-index test sized to the whole tree, and
   the e2e pair added to the load cases WI-199 (the gate lock) covers.
4. **A work-spec decision can contradict a logging rule** (coding standards, review).
   Decision 3 had the fail mode's line logged through the existing path, which by WS-042
   never logs a message, so it could not name the code (deviation 3). Proposal: the
   `to-spec` and `implement` guidance says that a decision about a log line names the
   function that writes it, checked against WS-042.
