# WT-17 — One contract client for the web UI and the MCP server

- Status: Done (2026-12-04, WI-159 to WI-161; approved by the owner on 2026-12-03,
  decision 3 amended on 2026-12-04)
- Canonical docs: [0004 API conventions](../canonical/0004-api-conventions.md),
  [0005 MCP server](../canonical/0005-mcp-server.md)

## Goal

The web UI and the MCP server call every **operation** through one client built from its
**endpoint contract**, so nothing about an operation (path, method, request encoding,
response schema, problem codes, the `current` of a version conflict) is written by hand on
the client side.

## Problem

Since WI-158 the server takes an operation's input from its endpoint contract, but both
clients still restate each operation by hand:

- The web UI has 11 feature modules of client functions, 72 in all, most of which only
  fill in a path and a response schema. The MCP server builds its own paths in its tools.
  There are 92 hand-written `/api/v1/` paths outside tests.
- Following every page of a list is copied 8 times, and the two clients already differ:
  the MCP server encodes path parameters, the web UI does not.
- A failure's problem code is an untyped string, so the 52 comparisons against codes in
  the web UI and the MCP server are never checked against the code list.
- The `current` entity of a version conflict is parsed in four places by hand.

A contributor who adds or changes an operation must find and edit each of these, and
nothing fails when one is missed.

## Solution

One contract client: given an endpoint contract and the operation's typed input, it sends
the request and answers the parsed result. It has a browser adapter, which throws as the
web UI expects, and an MCP adapter, which never throws and keeps the MCP server's rules
for writes. The pass-through client functions go away, and a test stops new hand-written
paths.

## User stories

1. As a contributor, I want to call an operation by naming its endpoint contract, so that
   I never write its path, method or response schema again.
2. As a contributor, I want the input to an operation typed from its contract, so that a
   missing or misspelled parameter fails to compile.
3. As a contributor, I want a failure's problem code typed from the code list, so that a
   comparison against a code that does not exist fails to compile.
4. As a contributor, I want a version conflict's `current` parsed with the contract's
   entity schema, so that I can show the latest entity without a parser of my own.
5. As a contributor, I want one helper that loads every page of a list, so that paging
   behaves the same on every screen and in every tool.
6. As a contributor, I want path parameters always encoded and list query values always
   sent as repeated parameters, so that the clients and `route()` agree on the wire.
7. As a contributor, I want a test to fail when a hand-written `/api/v1/` path appears in
   the web UI or the MCP server, so that the clients cannot drift from the contracts.
8. As a contributor, I want client tests to fake `fetch` only, so that they exercise the
   real client and survive refactors.
9. As a Member, I want the board, backlog and task page to behave exactly as before, so
   that this change is invisible to me.
10. As an agent, I want every MCP tool to answer as before, including a write that got no
    answer being reported as possibly made, so that my retries stay safe.
11. As an agent author, I want an MCP server of one version to keep working with a newer
    Opanel that adds problem codes, so that an unknown code is reported, not a crash.

## Implementation decisions

Settled with the owner on 2026-12-03 (`/improve-codebase-architecture`, candidate 3).

1. **The interface takes the contract object.** A call names the endpoint contract itself
   and passes `{ params, query, body }` typed from its request, as `route()` receives
   them. There is no registry of operation names.
2. **One core, two adapters.** The core builds the request from the contract, encodes it,
   and turns the answer into a result. The browser adapter throws the existing
   `ApiFailure`. The MCP adapter returns the existing `ApiResult`, and keeps its timeout,
   its `User-Agent`, and its rule that a write is sent once and, when unanswered, may have
   been made (doc 0005).
3. **The success response.** The client parses a success with the contract's `2xx` entry
   for the status answered: its schema, or nothing for a `204`. A `2xx` the contract does
   not list is an unexpected response, and a success's type is the union of the contract's
   `2xx` outputs. A guard test makes a contract fail whose `2xx` entries are not all JSON or
   no content (an event stream is not called through the client). Amended by the owner on
   2026-12-04 (WI-159 question 1, option A): it was "the contract's one `2xx` entry", which
   `POST /api/v1/projects/{projectId}/bug-reports` (`200` or `201`) did not fit. Typing a
   handler's response on the server stays the separate WI-158 follow-up.
4. **Typed failures.** A failure's code is typed as a problem code. A code the client does
   not know (a newer server) is kept as text and typed as unknown, never an error. The
   `current` of a version conflict is parsed with the contract's conflict entity schema,
   replacing the four hand-written parsers.
5. **One every-page helper.** It follows the next-page cursor at the largest page size and
   answers every item. Removing duplicates stays with the caller that needs it (the
   board).
6. **Encoding.** Every path parameter is encoded. A list query value is sent as repeated
   parameters, the mirror of how `route()` reads a query.
7. **Pass-through functions go.** A web UI client function that only fills in a path and a
   schema is deleted, and its callers use the contract client. One that adds behaviour
   (such as the board's full load, which removes duplicates) stays, built on the client.
8. **No new hand-written paths.** A test fails on an `/api/v1/` literal in the web UI or
   the MCP server outside tests. Until the track is done it allows a listed set of files;
   each item shrinks that list, and the last leaves it empty.
9. **Docs.** `CODING_STANDARDS.md` gains the rule that the web UI and the MCP server call
   the API only through the contract client (with WI-160). Doc 0005 says the MCP server's
   client is the MCP adapter of that client (with WI-161).
10. **Rollout.** Three items: the client with the board as its first user, then the rest
    of the web UI and the MCP server in parallel. The old and new styles coexist only
    between these items, and the guard test's allow-list records where.

No schema change, no API contract change, and no new dependency.

## Testing decisions

A good test here goes through the client's interface with a faked `fetch` and checks what
was sent and what was answered, never how the client is built.

- **The contract client, at `fetch`.** One fake `fetch`, shared by the web UI and the MCP
  server (the MCP package's existing fake, moved where both can use it). Catches: paths,
  encoding, methods, bodies, response parsing, typed failures, conflict `current`, paging,
  each adapter's error style. Misses: whether the server agrees, which the end-to-end
  tests cover.
- **Web UI components, at `fetch`.** Component tests that mock a feature client module
  move to the fake `fetch`, so they exercise the real client. Catches: the screen's
  behaviour on real answers and failures. Misses: nothing the old mocks caught.
- **MCP tools, at `fetch`.** Unchanged: they already go through the real client with a
  fake `fetch`.
- **End to end.** The existing Playwright and MCP end-to-end suites, unchanged, check the
  clients against the real server.
- **Guard tests.** Every `2xx` entry of a callable contract is JSON or no content; no hand-written `/api/v1/` path outside
  the allow-list.

Prior art: the MCP package's fake `fetch` and its client tests; `route.test.ts` for
contract-driven behaviour with synthetic contracts.

## In scope

- The contract client, its two adapters, the every-page helper, and their tests.
- Moving every web UI client function and every MCP tool onto it.
- The two guard tests, `CODING_STANDARDS.md` and doc 0005.

## Out of scope

- Typing a handler's response on the server (the WI-158 follow-up).
- Caching, request de-duplication, or a data-fetching library.
- A problem-code catalogue (architecture review candidate 4); this track only types codes
  from the existing list.
- Any change to an operation, its schemas or its responses.

## Work-items

Split by `/to-tickets`. Statuses live in each work-item's own `Status:` line, not here.

| Item   | Title                                         | Depends on |
| ------ | --------------------------------------------- | ---------- |
| WI-159 | The contract client, proved on the board      | none       |
| WI-160 | The rest of the web UI on the contract client | WI-159     |
| WI-161 | The MCP server on the contract client         | WI-159     |

## Exit criteria

- No `/api/v1/` literal in the web UI or the MCP server outside tests, and the guard
  test's allow-list is empty.
- The web UI and the MCP server have no client functions that only fill in a path and a
  schema.
- The full quality gate passes, including the Playwright and MCP end-to-end suites,
  unchanged.
