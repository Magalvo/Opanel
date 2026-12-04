# WS-159 — The contract client, proved on the board

- Status: Done (approved within WT-17; question 1 answered by the owner on 2026-12-04,
  option A; done on 2026-12-04)
- Work-item: [WI-159](../work-items/WI-159-contract-client-core.md)
- Canonical docs: [0004](../canonical/0004-api-conventions.md) sections 4 to 6,
  [0005](../canonical/0005-mcp-server.md) section 5

## Approach

The track's decisions 1 to 8 and 10 apply as written. This spec settles the shape of the
code they leave open.

**One core, no `fetch` of its own.** `src/lib/contract-client/core.ts` knows the wire and
nothing about transport:

- `requestOf(contract, input)` answers `{ method, path, body? }`: the method upper-cased,
  the path with each `{name}` replaced by `encodeURIComponent` of its parameter, the query
  appended in the input's key order (each name and value through `encodeURIComponent`, as
  the web UI does, so a space is `%20`; a list value as repeated parameters, `undefined`
  left out), and the body as JSON text when the contract declares one. `pathOf(contract,
params)` is the path alone, for the one caller that cannot use `fetch` (the board's
  `EventSource`, WI-160).
- `answerOf(contract, response)` reads a `Response` into an `Outcome`
  (`{ ok: true, value } | { ok: false, error: Failure }`) and the raw body:
  - a `2xx` is parsed with the contract's entry for the status answered
    (`successResponses(contract)`, which throws for a contract with none); `null` for a
    `204`; a `2xx` the contract does not list, or a body that does not match, is
    `unexpected_response`;
  - a problem with a code of `PROBLEM_CODES` is `kind: "problem"`, its `code` typed
    `ProblemCode`; with `version_conflict`, its `current` is parsed with the `conflictOf`
    schema of the contract's entry for that status, and left out when it does not match;
  - a problem with any other code is `kind: "unknown_problem"`, its `code` kept as text
    (a newer server);
  - anything else is `unexpected_response`, as the MCP client answers today.
- `collectPages(page)` follows `nextCursor`, calling `page(cursor)` until it is `null`,
  and answers every item, or the first failure.

The types come from the contract literal (contracts are written with `satisfies`):
`ContractInput<C>` is `{ params, query?, body }`, each the `z.input` of its schema and
present only when the contract declares it (the argument may be left out when nothing is
required); `SuccessOf<C>` is the union of the `z.output` of each `2xx` schema, or `null`
for a `204`;
`ConflictOf<C>` is the `z.output` of the contract's `conflictOf` schema.
`versionConflictResponse` becomes generic so the entity's type survives into the contract
(a type-only change; nothing in the document changes).

**The browser adapter** (`src/lib/api-client.ts`, the home of `ApiFailure`):

- `callApi(contract, input)` sends with the global `fetch` and the relative path, and
  answers the parsed success or throws `ApiFailure`. A network error is thrown as `fetch`
  throws it, as today.
- `everyPage(contract, input)` asks every page at `MAX_PAGE_LIMIT` (`limit` first, then
  the caller's query, then `cursor`) and answers every item.
- `ApiFailure.code` is typed `ProblemCode | null`: `null` when there is no problem body or
  the code is unknown. `ApiFailure` gains `current` (the parsed `current`, else
  `undefined`) and `contract` (the contract it came from, else `null`).
  `conflictCurrent(contract, failure)` answers the `current` typed as `ConflictOf<C>`
  when `failure` is that contract's `version_conflict`, else `null`; WI-160 uses it in
  place of the hand-written parsers. `call`, `callNoContent`, `failureOf` and `jsonBody`
  stay until WI-160 removes their last caller.

**The MCP adapter** (`mcp/src/api.ts`): the `ApiClient` gains `call(contract, input)` and
`everyPage(contract, input)`, answering `ApiResult<SuccessOf<C>, ConflictOf<C>>`. They go
through the client's existing `request()`, so they keep its timeout, `Authorization`,
`Accept` and `User-Agent`, and its rule that a write (any method but `GET`) that got no
answer is the `unanswered` failure, never retried. `ToolFailure` becomes the core's
`Failure` plus `unreachable`; the tool error's sentence treats `unknown_problem` as a
problem. `get`, `send` and `remove` stay for the tools until WI-161 moves them.

**The shared fake `fetch`.** The MCP package's `fakeFetch`, `jsonResponse` and
`problemResponse` move to `src/lib/contract-client/fake-fetch.ts`; `mcp/src/testing.ts`
re-exports them, so the MCP tests do not change. `fakeFetch` keeps a relative URL as it
was given, so the web UI's `fake-api.ts` builds its `installFetch` on it and every
component test keeps its keys.

**The board.** `src/components/board/api.ts` keeps the two functions that add behaviour,
`listAllTasks` and `listColumnTasks` (every page, then `uniqueTasks`), built on
`everyPage`. `createTask`, `moveTask` and the re-exported `listColumns` are deleted: the
board, the new-task dialog and the backlog's two calls of them use `callApi` with
`createTaskContract`, `moveTaskContract` and `listColumnsContract`.

**The guard against hand-written paths.**
`src/lib/contract-client/hand-written-paths.test.ts` reads every non-test `.ts` and `.tsx`
file of the web UI (`src/app` without `src/app/api`, `src/components`, `src/hooks`) and of
`mcp/src`, and fails on a string or template literal holding `/api/v1` (found with the
TypeScript parser, so comments do not count), except in the allow-listed files. A test
file, `fake-api.ts` and `mcp/src/testing.ts` are not checked. An allow-listed file that no
longer has such a literal also fails, so the list only shrinks.

## Files

| Path                                                 | Change                                     |
| ---------------------------------------------------- | ------------------------------------------ |
| `src/lib/contract-client/core.ts`                    | create                                     |
| `src/lib/contract-client/fake-fetch.ts`              | create (moved from `mcp/src/testing.ts`)   |
| `src/lib/contract-client/browser.test.ts`            | create                                     |
| `src/lib/contract-client/success-responses.test.ts`  | create                                     |
| `src/lib/contract-client/hand-written-paths.test.ts` | create                                     |
| `src/lib/api-client.ts`                              | modify: `callApi`, `everyPage`, typed code |
| `src/lib/openapi/responses.ts`                       | modify: generic `versionConflictResponse`  |
| `mcp/src/api.ts`, `mcp/src/errors.ts`                | modify: `call`, `everyPage`, `Failure`     |
| `mcp/src/contract-call.test.ts`                      | create                                     |
| `mcp/src/testing.ts`                                 | modify: re-export the moved fake           |
| `mcp/src/boundaries.test.ts`                         | modify: allow the contract client          |
| `src/components/fake-api.ts`                         | modify: built on `fakeFetch`               |
| `src/components/board/api.ts`                        | modify                                     |
| `src/components/board/use-board.ts`                  | modify                                     |
| `src/components/board/new-task-dialog.tsx`           | modify                                     |
| `src/components/backlog/use-backlog.ts`              | modify: its two board calls                |
| `src/components/sprints/messages.test.ts`            | modify: a typed code                       |
| `CHANGELOG.md`                                       | modify                                     |

## Data model changes

None.

## API contract

None. `versionConflictResponse` keeps its output; only its TypeScript type is narrower.

## Seams

From the track's testing decisions:

- **The contract client, at `fetch`.** Each adapter is called with a synthetic contract
  (prior art: `route.test.ts`) and real ones, against the shared fake `fetch`. Catches
  paths, encoding, methods, bodies, parsing, typed failures, the parsed `current`, paging,
  each adapter's error style, and the MCP adapter's headers, timeout and unanswered
  writes. Misses whether the server agrees, which the end-to-end suites cover.
- **The board's components, at `fetch`.** The existing `board.test.tsx` and
  `use-board.test.tsx` already go through `fake-api.ts`; they stay unchanged and now
  exercise the contract client.
- **Guard tests.** Every contract of `contracts` has `2xx` entries that are all JSON or no
  content, or all an event stream (not called through the client); no hand-written
  `/api/v1` outside the allow-list.

## Test plan (written first, in this order)

| #   | Level | Test                                                                                               | Covers criterion |
| --- | ----- | -------------------------------------------------------------------------------------------------- | ---------------- |
| 1   | unit  | browser: method and path, path parameters encoded, list query as repeated parameters, JSON body    | 1                |
| 2   | unit  | browser: a `2xx` parsed with its status's schema; `null` for a `204`; unlisted or mismatch fails   | 2                |
| 3   | unit  | every contract's `2xx` entries are JSON or no content, or all a stream; none makes it throw        | 2                |
| 4   | unit  | browser: `ApiFailure` with the typed code; unknown code is `null`; `conflictCurrent` parsed/`null` | 3                |
| 5   | unit  | MCP: `call` sends with the token, `User-Agent` and a timeout signal; typed problem; parsed current | 4                |
| 6   | unit  | MCP: an unknown code is `unknown_problem` with its text; no answer to a write is `unanswered`      | 4                |
| 7   | unit  | browser and MCP: `everyPage` asks `limit=100`, follows the cursor and answers every item           | 5                |
| 8   | unit  | guard: an `/api/v1` literal outside tests fails unless allow-listed; stale entries fail            | 7                |
| 9   | ui    | the existing board and backlog component tests, unchanged, on the contract client                  | 6                |
| 10  | e2e   | the board's Playwright tests, unchanged                                                            | 8                |

## Risks and open questions

### Question 1 for the owner: an operation with two successes (answered)

The guard of test 3 found one contract with two `2xx` entries, which WT-17 decision 3
did not foresee: `POST /api/v1/projects/{projectId}/bug-reports` answers `200` when the
report is counted on an open bug (`bugReportDeduplicatedSchema`) and `201` when a bug is
created (`bugReportCreatedSchema`). The MCP server's `opanel_submit_bug_report` tool calls
it (WI-161). Changing the operation is an API contract change, which the track excludes.

- **Recommended: parse a success by the status answered.** The client parses a `2xx`
  with the contract's entry for that status; a `2xx` the contract does not list is
  `unexpected_response`. `SuccessOf<C>` is the union of the `2xx` outputs (here
  distinguished by `outcome`). The guard of test 3 changes to: every `2xx` entry of a
  contract the client can call has a JSON schema or no content (a stream is not callable),
  and `successResponse` becomes `successResponses`. Decision 3's text changes from "one
  `2xx` entry" to "the `2xx` entry of the status answered".
- **Alternative: keep one `2xx`, with this contract the one listed exception** in the
  guard, and the client parses it with the union of its two schemas. Keeps decision 3 for
  every other operation, but leaves an exception the track would carry.

**Answer (owner, 2026-12-04): option A**, parse a success by the status answered. WT-17
decision 3 is amended to say so; the approach and test plan above follow it.

- **`query` is typed from the schema's input.** A coerced field such as `limit` has the
  input type `unknown` in Zod 4, so it is not checked at compile time; the server checks
  it. Typing it from the output instead would make defaulted fields required. Settled
  here: input.
- **An unknown code in the browser is `null`.** The web UI only branches on known codes;
  `ApiFailure.body` keeps the text. The MCP adapter keeps it as `unknown_problem`, since
  an agent is shown the code (user story 11).
- **A success that does not match its schema** was a thrown `ZodError` in the browser; it
  is now an `ApiFailure` with code `null`. Every caller catches both alike.

## Deviations

- **WT-17 decision 3 amended** (owner, 2026-12-04, question 1, option A): a success is
  parsed with the `2xx` entry of the status answered, not the contract's one `2xx` entry;
  the guard checks that every `2xx` entry of a callable contract is JSON or no content.
  Its test is `success-responses.test.ts`, not `one-success.test.ts`.
- **A query value is encoded with `encodeURIComponent`, not `URLSearchParams`.** The
  board's unchanged test `follows nextCursor until it is null` keys its second page as
  `cursor=c%202`: the web UI has always written a space as `%20`, and `URLSearchParams`
  writes `+`. Both mean a space to the server; the client keeps the web UI's form so every
  component test keeps its keys.
- **Two existing tests changed.** `mcp/src/boundaries.test.ts` lets the MCP package import
  `@/lib/contract-client/` beside the schemas and their OpenAPI helpers (WT-17 decision 2
  puts the core there; doc 0005's boundary is unchanged: no database, no server code).
  `src/components/sprints/messages.test.ts` passed a plain string as a code, which
  `ApiFailure.code` no longer accepts; it now passes a `ProblemCode`.
- **The path guard also skips `*/test-data.ts`**, the component tests' fixtures, which are
  test files under another name. The spec named only the test files, `fake-api.ts` and
  `mcp/src/testing.ts`.
- **`fake-api.ts` keys a call by the `Request`'s method**, which the Fetch standard
  upper-cases for `get`, `post`, `put` and `delete` but not `patch`. Every web UI call
  passes an upper-case method, so every key is as before.

## Implementation record

- **Shared fake:** `3ac6821` moved the MCP package's fake `fetch` to
  `src/lib/contract-client/fake-fetch.ts`; every existing test passed unchanged on it.
- **Red:** `da50893`, 26 failing: the browser adapter, the MCP adapter and both guards (no
  `callApi`, `everyPage`, `call`; the board's `api.ts` not allow-listed). After question 1,
  `ab2eff4`, 7 failing: a success parsed by its status, an unlisted `2xx`, the guard of
  test 3 and `successResponses`.
- **Green:** `4e87261` (core and both adapters), `0d5e1ea` (parse by status), `6e25a66`
  (the board, the new-task dialog and the backlog on `callApi` and `everyPage`).
- **Code review** (`/code-review` against `origin/main` `43f14c1`). Standards: no hard
  violation; seven judgement calls. Fixed in `c4e59ac`: the paging both adapters repeated
  is `everyPageOf` in the core; the two problem kinds share one `ProblemFields` type; the
  MCP `request` takes `ContractRequest["method"]` and names its path `pathFromOrigin`.
  Answered, not changed: the legacy `call`/`failureOf` (browser) and `get`/`send`/`remove`
  with `answer` (MCP) still read answers their own way, so an unknown code through them is
  not `unknown_problem`; WI-160 and WI-161 move their callers and remove them (WT-17).
  `callApi(listColumnsContract, ...)` and `callApi(moveTaskContract, ...)` repeated at their
  call sites are what criterion 6 asks ("its pass-through functions are gone"). The
  `ApiFailure` constructor's six positional parameters keep its existing callers; WI-160
  can revisit it once they all go through `callApi`. Spec: nothing wrong; it found the files-table and deviation gaps recorded above, and that a caller's own `limit` replaced the largest page in `everyPage`, against decision 5 ("at the largest page size"): fixed test-first (red `a3f82ee`, green `fae4f13`), `limit` now always the largest, still first in the query string.
- **Quality gate** on `6e25a66`: `pnpm check` passes; `pnpm test` 3527 passed;
  `pnpm test:e2e` 161 passed, 2 failed: `live-board.spec.ts` (archive message within 2 s)
  and `search-flow.spec.ts` (the list's sort in the URL), neither touched by this item;
  both passed when run again alone (11 passed). After the review, on `2f34d1f` with these
  statuses: see the last line.
- **Quality gate** on `812b6cf` (the code of `2f34d1f` with the Done statuses), on top of
  `origin/main` `43f14c1`: `pnpm check` passes; `pnpm test` 3528 passed; `pnpm test:e2e` 163
  passed (6.1 min), run alone.

## Follow-ups

From the work and `/retro`, most severe first:

1. **Check a track decision's claim about every existing contract before approval.**
   Decision 3 ("one `2xx` per contract") was false for one operation, found only by the
   guard during the build, which stopped the item for the owner. `to-spec` could say: when a
   decision asserts something of every existing contract (or route, or schema), run a
   one-off script over `contracts` and quote its result in the track.
2. **`code-review` against `main` reviewed a stale local `main`.** The local branch was 34
   commits behind `origin/main`, so the first diff held other items' merged work. The skill's
   step 1 could fetch and use `origin/<branch>` when a remote branch of that name exists.
3. **WI-161: the path guard misses the MCP tools' relative paths.** `client.get("/projects/…")`
   holds no `/api/v1`, so the guard cannot see it until WI-161 removes `get`, `send` and
   `remove`; until then an unknown code through them is `unexpected_response`, not
   `unknown_problem`. WI-161 also updates doc 0005's package boundary to name
   `@/lib/contract-client/`.
4. **WI-160: `ApiFailure`'s six positional parameters.** Once every web UI call goes
   through `callApi`, `failureOf`, `call`, `callNoContent` and `jsonBody` go, and the
   constructor can take one object.
5. **`live-board.spec.ts` and `search-flow.spec.ts` failed once in a full run** (a 2 s live
   message; the list's sort in the URL) and passed alone. The live board's is the known
   load failure; `search-flow`'s is new to the list of flaky specs.
