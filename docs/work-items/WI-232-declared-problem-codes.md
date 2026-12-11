# WI-232 — An operation answers only the problem codes its contract declares

- Status: Draft
- Work-track: none (a small change)
- Depends on: none
- Work-spec: [WS-232](../work-specs/WS-232-declared-problem-codes.md)

## What to build

Each endpoint contract declares the problem codes its operation can answer, and the OpenAPI
document agents rely on is generated from them, but `route()` sends any thrown problem as it
is, so an operation can answer a code its document never announces. After this item, an
undeclared code fails the test that provokes it, and in production it is logged.

## Acceptance criteria

- [ ] To be written with the work-spec.

## Notes
