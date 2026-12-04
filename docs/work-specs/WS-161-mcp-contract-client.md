# WS-161 — The MCP server on the contract client

- Status: Done (approved within WT-17, 2026-12-04; done on 2026-12-04)
- Work-item: [WI-161](../work-items/WI-161-mcp-contract-client.md)
- Canonical docs: [0004](../canonical/0004-api-conventions.md) sections 5 and 6,
  [0005](../canonical/0005-mcp-server.md) sections 3, 4 and 7

## Approach

The track's decisions 2, 4, 6, 8 and 9 apply as written. WI-159 built the MCP adapter
(`createApiClient` in `mcp/src/api.ts`: `call` and `everyPage`, with the 30 s timeout, the
`User-Agent` and doc 0005's rule for writes). This item moves every caller onto it and
takes the rest away. It also takes the WI-159 follow-up in `docs/README.md`: the path
guard covers `mcp/src` once the relative-path methods are gone.

**The client is the adapter.** `ApiClient` keeps `call` and `everyPage` only; `get`,
`send` and `remove`, their `answer` parser and the `/api/v1` prefix they add go. With no
method left that takes a path, a tool cannot build one: the path guard's literal check
(which never saw the tools' relative `/projects/…` paths) and the type of `ApiClient`
together keep `mcp/src` on the contracts. `ToolFailure` is the contract client's
`Failure` or `unreachable`, as WI-159 left it.

**Every tool names its contract.** Each call becomes `api.call(<contract>, { params,
query, body })`, the tool's input split as the contract's request takes it:

| Tool                       | Contract                                         |
| -------------------------- | ------------------------------------------------ |
| `opanel_whoami`, start-up  | `meContract`                                     |
| `opanel_list_projects`     | `listProjectsContract`                           |
| `opanel_get_board`         | `listTasksContract`, `listColumnsContract`       |
| `opanel_get_task`          | `getTaskContract`, `listCommentsContract`        |
| `opanel_list_teams`        | `listTeamsContract`                              |
| `opanel_find_people`       | `listPeopleContract`                             |
| `opanel_get_backlog`       | `listBacklogContract`                            |
| `opanel_list_labels`       | `listLabelsContract`                             |
| `opanel_list_epics`        | `listEpicsContract`                              |
| `opanel_list_sprints`      | `listSprintsContract`                            |
| `opanel_search_tasks`      | `listAllTasksContract`                           |
| `opanel_get_task_activity` | `listActivityContract`                           |
| `opanel_add_comment`       | `createCommentContract`                          |
| `opanel_create_task`       | `createTaskContract`                             |
| `opanel_update_task`       | `updateTaskContract`                             |
| `opanel_move_task`         | `moveTaskContract`                               |
| `opanel_add_link`          | `addTaskLinkContract`                            |
| `opanel_remove_link`       | `removeTaskLinkContract`, then `getTaskContract` |
| `opanel_submit_bug_report` | `submitBugReportContract`                        |

- **The board keeps its own loop.** `opanel_get_board` follows the cursor through
  `api.call(listTasksContract, …)` with `limit: MAX_PAGE_LIMIT`, as today, and keeps its
  guard of `MAX_BOARD_PAGES` and its "more than this tool loads" error. `everyPage` has no
  such guard, so the board does not use it; its requests are unchanged.
- **The conflict parser goes.** `conflictError` no longer parses `current` with
  `taskSchema`: it takes the failure of `updateTaskContract` or `moveTaskContract`, whose
  `current` the contract client already parsed with the contract's conflict schema (and
  left out when it did not match). Its text is unchanged; a conflict without a matching
  `current` is still a plain `toolError`, as today.
- **Unknown codes.** Through `call`, a problem code the server knows and this package does
  not is `unknown_problem`, its code kept as text. `toolError` already says
  `Opanel answered <status> <code>: <detail>`, so a tool reports it as any problem;
  start-up reports it as `GET /api/v1/me failed: <status> <code>`, as it does any other
  code. Before, such a code made the problem schema fail and was reported as
  `unexpected_response`.
- **Writes.** `call` already sends a write once and reports no answer as a change that may
  have been made (WS-159). `opanel_submit_bug_report` keeps its own no-answer sentence.
- **Start-up's text.** `start.ts` names `GET /api/v1/me` in two messages. They are built
  from `meContract`'s method and path, so the text is unchanged and holds no literal.
- **`opanel_whoami` on a person's token.** The contract answers either account kind;
  the tool answers its tool error for a person's account, which start-up already refuses,
  in start-up's words ("OPANEL_TOKEN is not an agent's: …"). Before, the agent schema
  failed and it was `unexpected_response`.
- **`query()` goes** from `tools/results.ts`: the core builds every query string now
  (repeated list values, `undefined` left out, as `query()` did). The one visible change
  on the wire is the encoding of a space, `%20` where `URLSearchParams` wrote `+`; the
  server reads both alike.

**Docs (decision 9).** Doc 0005 section 7 says the package imports the shared schemas and
the contract client, and that its only client of `/api/v1` is the contract client's MCP
adapter; section 3 points at it. The guard test's allow-list loses its two MCP files.

## Files

| Path                                                 | Change                                        |
| ---------------------------------------------------- | --------------------------------------------- |
| `mcp/src/api.ts`                                     | modify: `get`, `send`, `remove`, `answer` go  |
| `mcp/src/api.test.ts`                                | modify: tests of the adapter, at `fetch`      |
| `mcp/src/contract-call.test.ts`                      | delete: merged into `api.test.ts`             |
| `mcp/src/errors.ts`                                  | modify: `conflictError` takes the parsed task |
| `mcp/src/start.ts`                                   | modify: `meContract`                          |
| `mcp/src/tools/*.ts`                                 | modify: every call names its contract         |
| `mcp/src/tools/results.ts`                           | modify: `query` goes                          |
| `mcp/src/*-tools.test.ts`, `tools.test.ts`           | modify: unknown codes, the `query` test goes  |
| `src/lib/contract-client/hand-written-paths.test.ts` | modify: the MCP files leave the allow-list    |
| `docs/canonical/0005-mcp-server.md`                  | modify: sections 3 and 7                      |
| `CHANGELOG.md`                                       | modify: one line                              |

## Data model changes

None.

## API contract

None. The MCP tools' names, inputs and outputs are unchanged.

## Seams

- **The MCP adapter, at `fetch`** (`api.test.ts`, the shared fake `fetch`): what is sent,
  what is answered, each failure kind. Misses: the server's agreement.
- **The tools, through the SDK's in-memory client, at `fetch`** (the existing tool
  tests): each tool's requests and answers. Misses: the same.
- **The path guard** (`hand-written-paths.test.ts`) and the package boundary test.
- **The MCP end-to-end suite**, unchanged, against the real server.

## Test plan (written first, in this order)

| #   | Level | Test                                                                                                                                                   | Covers criterion |
| --- | ----- | ------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------- |
| 1   | unit  | Path guard: the MCP files leave the allow-list, and no MCP file holds an `/api/v1` literal                                                             | 1                |
| 2   | unit  | `createApiClient` answers a client of `call` and `everyPage` only                                                                                      | 1, 2             |
| 3   | unit  | A read and a write tool each report an unknown problem code as `unknown_problem`, its code and detail in the text                                      | 4                |
| 4   | unit  | `opanel_update_task` and `opanel_move_task` answer the current task of a conflict, and a plain tool error when it does not match (existing, unchanged) | 2                |
| 5   | unit  | A write tool that got no answer says the change may have been made, and sent once (existing, unchanged)                                                | 3                |
| 6   | unit  | Start-up reports an unknown code as `GET /api/v1/me failed: … <code>`                                                                                  | 4                |
| 7   | unit  | The adapter tests of `get`, `send` and `remove` that `call` does not cover yet move to `call`                                                          | 2, 3             |
| 8   | e2e   | The MCP end-to-end suite, unchanged                                                                                                                    | 7                |

Criterion 5 is every existing tool test, run as is; criterion 6 is the doc change.

## Risks and open questions

None for the owner: the track settles each choice, and the one visible change (a space
sent as `%20`) is the encoding decision 6 names. The board's page guard is kept as it is,
so the board does not use `everyPage`.

## Deviations

None changes behaviour, scope or an existing test's expectation.

1. **`done` is sent as text by a helper.** A tool's input is the query schema's output, in
   which `done` is a boolean; the contract's query takes its input, `"true"` or
   `"false"`. `query()` stringified it; `doneQuery()` in `tools/results.ts` now does, for
   `opanel_search_tasks` and `opanel_get_backlog`. The request is unchanged. No tool test
   sent `done` (only the deleted `query()` test did), so one was added: "sends done as
   the text the query takes". The `/code-review` Standards axis suggested it belongs by
   the query schema; it stays with the tools, the only callers that hold the output form.
2. **`NOT_AN_AGENT` moved to `errors.ts`,** shared by start-up and `opanel_whoami`, so the
   tool answers in start-up's words as the approach says. A test was added for it
   ("answers a person's account as a tool error, in start-up's words").
3. **`conflictError` checks the code and the parsed `current`.** The code check is kept
   though the core sets `current` only on a `version_conflict` (review, Spec axis).

## Implementation record

- **Reproduced first:** the unknown-code cases (tests 3 and 6) failed on the old code: the
  tools and start-up reported `unexpected_response`.
- **Red:** `3d36d22`, 5 failing tests: the guard (MCP files off the allow-list), the
  client's two methods, the two tool cases of an unknown code, start-up's unknown code.
- **Existing tests changed:**
  - `mcp/src/contract-call.test.ts` is merged into `mcp/src/api.test.ts`; the old
    `api.test.ts` cases of `get`, `send` and `remove` are rewritten on `call` (field
    errors, a non-JSON body and a non-problem error, `current` kept with
    `version_conflict` only, `DELETE` with its query and no body, a `DELETE` sent once).
    The unreachable case keeps a token in the thrown message.
  - `planning-search-tools.test.ts`, "query (WS-132 test 1)": deleted with `query()`; the
    core's own tests cover the query string (WS-159), and the new `done` test the one
    conversion left.
  - No tool test's expectation changed: every request is as before, but a space is now
    `%20`, which no test compared.
- **Quality gate:**
  - `0f0ac61` (green): `mcp/src` and the contract client, 204 passed.
  - `79d18d9`: `pnpm check` passed; `pnpm test` 275 files, 3526 passed.
  - `dfc1d35` (review fixes): `mcp/src` and the contract client, 206 passed.
    `pnpm check` passed. `pnpm test:e2e` 155 passed, every MCP spec among them; 8
    web UI specs (dark-mode accessibility, labels, links) timed out under load and passed
    when run again alone (`--last-failed`, 10 passed). Two runs of `pnpm test` each had
    a few failures, in different files each time and none in `mcp/` (9 in
    `setup-form.test.tsx` on 5 s timeouts, then 6 in the sprint routes' integration
    tests); each file passed run alone. This branch changes no web UI or server code;
    other sessions were running their gates on the machine (each worktree has its own
    databases, WS-095), so these are load, not this change.
  - `origin/main` had not moved when the pull request opened (`93a350f`). WI-160 (#172)
    merged first, so `main` (`5cd6b4c`) was taken in by merge `cc543be`. It conflicted
    in `CHANGELOG.md` (both lines kept) and the guard's allow-list, which ends empty
    (WT-17's exit criterion). No schema or contract changed on either side, so no
    `openapi:generate`. On `cc543be`, with nothing else running: `pnpm test` 275
    files, 3528 passed; `pnpm test:e2e` 163 passed; typecheck and lint passed.
    `format:check` failed on two working-copy files left with CRLF endings by the
    conflict fix (the commit held LF); Prettier rewrote them, with no change to commit,
    and `format:check` then passed.

## Follow-ups

- The board keeps its own cursor loop beside `everyPage`, for its `MAX_BOARD_PAGES` guard
  (`/code-review`, Standards axis). An every-page helper with a page limit would remove
  it; read, not run. Small, for a later item if wanted.
- Retro (automated check): the move left 16 tools importing twice from one module, which
  lint passed and only the review caught. ESLint's own `no-duplicate-imports` (or
  `import/no-duplicates`) makes it a lint error; read, not run.
- Retro (automated check): with several sessions running their gates at once, the full
  `pnpm test` failed in different files on each run (5 s timeouts, quick integration
  failures) and `pnpm test:e2e` timed out 8 web UI specs; each passed alone. The test
  databases are already per worktree (WS-095); the machine is not. A machine-wide lock
  around `pnpm test:e2e` (a lock file in the OS temporary folder, waited on), and fewer
  Vitest workers when another gate holds it, would make a parallel run queue rather than
  flake. Here a hand-made lock note in the sessions' shared folder stood in for it.
- Retro (navigation): a fresh worktree has no `node_modules`, and `npx prettier` then
  quietly used a global Prettier. CONTRIBUTING's "Several worktrees at once" could say
  to run `corepack pnpm install` first.
