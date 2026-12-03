# WI-158 — Operations take their input from the endpoint contract

- Status: Done (approved by the owner on 2026-12-03, with WS-158; done on 2026-12-03)
- Work-track: none (small change)
- Depends on: none
- Work-spec: [WS-158](../work-specs/WS-158-route-input.md)

## What to build

Each **endpoint contract** already states an operation's path parameters, query and body,
but every route handler validates them a second time by hand, with a schema it names
itself (102 `readParams`, `readQuery` and `readJson` calls across 49 route files).
Nothing checks that a handler validates what its contract documents. The `400`, `413` and
`415` responses that follow from the request's shape are also written by hand in each
contract (`PAYLOAD_TOO_LARGE` 33 times, a `415` 33 times), then policed by guard-rail
tests.

After this item, `route()` validates the path, query and body from the contract and gives
the handler typed input. The OpenAPI document derives the `400`, `413` and `415` entries
from the contract's request, as it already derives `401`, `403` and `429`. Callers of the
API see no change: the same status codes, problem codes, field errors and order of checks.

Found by `/improve-codebase-architecture` on 2026-12-03 (candidate 1), and settled with the
owner the same day (WS-158 decisions 1–11).

## Acceptance criteria

- [x] `route()` validates path parameters, then query, then body, from the contract,
      after its access checks, and the first failure answers as today (`400`, `413`, `415`
      with today's details and field errors).
- [x] A handler receives `{ params, query, body, request }` typed from its contract and the
      caller's `auth`; no route file names a request schema or calls a reader.
- [x] `readParams`, `readQuery` and `readJson` are no longer exported from
      `src/server/http/route.ts`.
- [x] The OpenAPI document gives every operation with a body `413` and `415`, and every
      operation with a path, a query, a body or no declared query a `400`, unless the
      contract lists its own `400` description; contracts never list `413` or `415`.
- [x] A test checks that each contract's path placeholders and its params schema keys are
      the same set.
- [x] `docs/api/openapi.json` changes only in response descriptions.
- [x] Doc 0004 sections 3 and 7 and `CODING_STANDARDS.md` describe the new handler shape.

## Notes

- Typing a handler's response against the contract's responses is out of scope (WS-158
  decision 11), recorded as a follow-up.
