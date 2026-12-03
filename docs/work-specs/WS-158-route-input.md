# WS-158 — Operations take their input from the endpoint contract

- Status: Approved (approved by the owner on 2026-12-03, with decisions 1 to 11 as written)
- Work-item: [WI-158](../work-items/WI-158-route-input.md)
- Canonical docs: [0004](../canonical/0004-api-conventions.md) sections 3, 4 and 7

## Approach

`route()` already receives the **endpoint contract** and enforces its `access`. It now
also enforces its `request`: it validates the path parameters, query and body against the
contract's schemas and hands the handler the typed result. The readers that do this today
(`readParams`, `readQuery`, `readJson`) keep their behaviour and become private to
`route.ts`. The OpenAPI generator derives the `400`, `413` and `415` entries from the
request's shape, so contracts stop restating them.

The interface of an operation shrinks to: its contract, and a handler that calls a
service and shapes the answer. Request knowledge lives once, in the contract.

### Decisions (settled with the owner on 2026-12-03)

1. **Handler shape.** `route(contract, async ({ params, query, body, request }, auth) =>
…)`. `params`, `query` and `body` are the parsed output of the contract's schemas, and
   are absent from the type when the contract has no such part. `request` stays for the
   four handlers that pass headers to Better Auth (sign-in, sign-out, setup,
   account-links/accept). The `Context` type parameter and each file's
   `interface Context { params: Promise<unknown> }` are removed; the exported route still
   takes `(request, context)` as Next.js calls it.
2. **Order, first failure wins.** After the access checks, in today's order: an
   undeclared query is refused (WS-083), then path parameters, then the declared query,
   then the body (`415`, then `413`, then `400`). Errors are not merged across parts. No
   response changes. (No operation has both a query and a body today.)
3. **Derived responses.** `document.ts` adds `413` and `415` to every operation with a
   body, and a contract may not list them. It adds a `400` to every operation with
   params, a query, a body or no declared query, with a description built from the parts
   ("The path or the body is not valid."; "… or names a query parameter this operation
   does not take."). A contract that lists its own `400` keeps its description, as listed
   `401` and `403` do today, because services also answer `400` for domain reasons.
4. **No escape hatch.** `readParams`, `readQuery` and `readJson` are not exported. No
   handler needs a raw body.
5. **One item, all at once.** All 49 route files and the contracts move in this item; the
   two styles never coexist on `main`.
6. **Guard tests replaced.** `routes.test.ts` "documents 413 on every operation that
   documents 415, and the reverse (WS-044)" and "documents 400 on every operation that
   takes no query, which refuses one (WS-083)" are retired, replaced by generator tests in
   `document.test.ts` that prove the derivation (owner approval under hard rule 3).
7. **Glossary.** `GLOSSARY.md` is created with **Operation** and **Endpoint contract**.
8. **Docs.** Doc 0004 sections 3 and 7 and `CODING_STANDARDS.md` line 12 say that
   `route()` validates the request from the contract and handlers never validate it
   themselves.
9. **Path placeholders.** A new `routes.test.ts` rule: each contract's `{name}`
   placeholders and its params schema keys are the same set, and a path without
   placeholders has no params schema.
10. **Non-breaking.** The generated document changes only in description text, so this
    stays in v1 (hard rule 9).
11. **Out of scope.** Typing a handler's response against the contract's responses: a
    follow-up.

## Files

| Path                                     | Change                                                                   |
| ---------------------------------------- | ------------------------------------------------------------------------ |
| `src/server/http/route.ts`               | modify: parse input from the contract; readers private; new handler type |
| `src/server/http/route.test.ts`          | modify: reader tests go through `route()`                                |
| `src/lib/openapi/contract.ts`            | modify: document the derived responses; forbid `413`/`415` in the type   |
| `src/lib/openapi/responses.ts`           | modify: remove `PAYLOAD_TOO_LARGE`, `UNKNOWN_QUERY`, `BAD_PATH`          |
| `src/lib/openapi/document.ts`            | modify: derive `400`, `413`, `415`                                       |
| `src/lib/openapi/document.test.ts`       | modify: derivation tests                                                 |
| `src/lib/openapi/routes.test.ts`         | modify: retire two rules (decision 6), add one (decision 9)              |
| `src/lib/schemas/*.ts`                   | modify: drop listed `413`/`415`, `NOT_JSON`, derivable `400`s            |
| `src/app/api/v1/**/route.ts` (49 files)  | modify: new handler shape                                                |
| `docs/api/openapi.json`                  | regenerate                                                               |
| `docs/canonical/0004-api-conventions.md` | modify: sections 3 and 7                                                 |
| `CODING_STANDARDS.md`                    | modify: line 12                                                          |
| `GLOSSARY.md`                            | create                                                                   |
| `CHANGELOG.md`                           | modify: one line under Unreleased                                        |

## Data model changes

None.

## API contract

No operation, status code, problem code or schema changes. Response descriptions in
`docs/api/openapi.json` change where a hand-written `400`, `413` or `415` text is replaced
by the derived one.

## Seams

- **`route(contract, handler)`**, tested in `route.test.ts` with synthetic contracts and a
  handler that records its input. Catches: parsing, typing, order of checks, the body
  budget, the error details. Misses: whether each real contract names the right schemas
  (the route integration tests cover that per operation).
- **`buildOpenApiDocument(contracts)`**, tested in `document.test.ts` with synthetic
  contracts. Catches: which responses are derived and their text, and that a listed `400`
  wins. Misses: nothing about runtime behaviour.
- **The route files against a real PostgreSQL** (existing integration tests), unchanged:
  they show the API answers as before.

## Test plan (written first, in this order)

| #   | Level       | Test                                                                                          | Covers criterion |
| --- | ----------- | --------------------------------------------------------------------------------------------- | ---------------- |
| 1   | unit        | `route()` hands the handler parsed params, query and body from the contract                   | 1, 2             |
| 2   | unit        | `route()` answers `400` for a bad path before reading the query or body                       | 1                |
| 3   | unit        | `route()` keeps the body checks' order and budget (the `readJson` tests, moved behind it)     | 1                |
| 4   | unit        | `route()` gives a declared query as today (the `readQuery` tests, moved behind it)            | 1                |
| 5   | unit        | `route()` does not run the handler when any part fails                                        | 1                |
| 6   | unit        | the document derives `413` and `415` for an operation with a body, never without one          | 4                |
| 7   | unit        | the document derives a `400` from the request's parts, and keeps a listed `400`'s description | 4                |
| 8   | unit        | `routes.test.ts`: path placeholders match the params schema                                   | 5                |
| 9   | unit        | the `route.ts` module exports no reader (type-level check in `route.test.ts`)                 | 3                |
| 10  | integration | the existing route integration tests pass unchanged                                           | 1, 2             |
| 11  | unit        | the snapshot test against the regenerated `docs/api/openapi.json`                             | 6                |

## Risks and open questions

- **Type of `params` from Next.js.** Next.js passes `params` as a promise; `route()`
  awaits it. Hard rule 13: read `node_modules/next/dist/docs/` for the installed
  version's route-handler context before writing the type.
- **A mechanical change across 49 files** can hide a slip, such as a handler losing a
  field. Test 10 and the type checker catch it: input types come from the contract, so a
  handler that reads a field its contract lacks does not compile.
- **Merge conflicts** with branches in flight that add or change a route file. The
  pattern is mechanical to reapply when taking in `main` (AGENTS.md section 8).

## Deviations

## Implementation record

## Follow-ups

- Type a handler's response against the contract's declared responses (decision 11).
