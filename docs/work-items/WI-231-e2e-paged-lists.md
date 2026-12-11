# WI-231 — Journeys load every page of a paged list

- Status: Draft
- Work-track: none (a small change)
- Depends on: none
- Work-spec: [WS-231](../work-specs/WS-231-e2e-paged-lists.md)

## What to build

Playwright journeys that look for a row in a paged list (`/projects`, `/people`, pages of 50)
pass alone and fail in the full run once the shared end-to-end database holds more than 50
rows, and their absence checks pass for the wrong reason. The helpers that load every page
are private to two spec files. After this item, one shared module in `tests/e2e/` loads every
page of these lists, and the journeys that look for a row use it.

## Acceptance criteria

- [ ] To be written with the work-spec.

## Notes
