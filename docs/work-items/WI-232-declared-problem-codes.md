# WI-232 — An operation answers only the problem codes its contract declares

- Status: Approved (with WS-232, approved by the owner on 2026-12-11)
- Work-track: none (a small change)
- Depends on: none
- Work-spec: [WS-232](../work-specs/WS-232-declared-problem-codes.md)

## What to build

Each endpoint contract declares the problem codes its operation can answer, and the OpenAPI
document agents rely on is generated from them, but `route()` sends any thrown problem as it
is, so an operation can answer a code its document never announces. After this item, the
codes an operation declares are computed once, from the same rules the document uses; an
undeclared code fails the test that provokes it; in production it is answered as today and
logged; and every code the test suite finds undeclared today is declared, or raised with
the owner.

## Acceptance criteria

- [ ] One function answers the problem codes an operation declares, and the OpenAPI
      document is built from the same rules: a code the document lists for an operation is
      declared, and a declared code is in the document.
- [ ] A problem response written in prose declares the one code it names, or, naming none,
      its status's base code (doc 0004 section 4); a listed response declares its codes; a
      version conflict declares `version_conflict` and its other codes; the responses the
      document adds itself (`401` and `403` on non-public operations, `400`, `413` and
      `415` from the request's shape, the token's `429 rate_limited`) declare theirs; every
      operation declares `500 internal_error`.
- [ ] Outside production, an operation that throws a problem whose code it does not declare
      fails with an error naming the operation and the code, so the test that provoked it
      fails.
- [ ] In production, the same problem is answered exactly as today, and a warning names the
      operation, the status and the code, with nothing of the request.
- [ ] The full test suite passes with the check on: each code found undeclared today is
      declared in its contract (the OpenAPI document regenerated), or raised with the owner
      when answering it looks like a bug.
- [ ] Doc 0004 section 4 states the rule.
- [ ] The quality gate passes.

## Notes

- Source: the architecture review of 2026-12-10, candidate 4, narrowed by the owner on
  2026-12-11 (collapsing the factories in `errors.ts` was dropped). Symdeck task SYMDK-212.
- Declaring a code that an operation already answers is not a breaking API change: the
  answers do not change, only the document says more.
