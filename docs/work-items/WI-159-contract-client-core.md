# WI-159 — The contract client, proved on the board

- Status: Done (with WT-17, approved by the owner on 2026-12-03; its criterion 2 amended by
  the owner on 2026-12-04; done on 2026-12-04)
- Work-track: [WT-17](../work-tracks/WT-17-contract-client.md)
- Depends on: none
- Work-spec: [WS-159](../work-specs/WS-159-contract-client-core.md)

## What to build

The contract client and its browser and MCP adapters, with the every-page helper and the
shared fake `fetch`. The board is its first real user: loading the board, loading one
column, creating a task and moving a task all go through the contract client, and the
board behaves exactly as before. The guard test against hand-written `/api/v1/` paths
starts here, allowing every file not yet moved.

## Acceptance criteria

- [x] Calling an operation by its endpoint contract sends the contract's method and path,
      with every path parameter encoded, a list query value as repeated parameters, and a
      JSON body when the contract has one.
- [x] A success is parsed with the contract's `2xx` entry for the status answered, and
      nothing for a `204`; a guard test fails for a contract whose `2xx` entries are not all
      JSON or no content (amended by the owner on 2026-12-04, WT-17 decision 3).
- [x] The browser adapter throws `ApiFailure` with a typed problem code, and a version
      conflict's `current` parsed with the contract's entity schema.
- [x] The MCP adapter returns `ApiResult` with the same typed failure, and keeps its
      timeout, `User-Agent` and unanswered-write rules; an unknown code is kept as text.
- [x] The every-page helper follows the cursor at the largest page size and answers every
      item.
- [x] The board's client functions are built on the contract client; its pass-through
      functions are gone, and its component tests use the fake `fetch`.
- [x] A test fails on a hand-written `/api/v1/` path in the web UI or the MCP server
      outside tests, except in the listed files not yet moved.
- [x] The board's Playwright tests pass unchanged.

## Notes

- WT-17 decisions 1–8 and 10 apply.
