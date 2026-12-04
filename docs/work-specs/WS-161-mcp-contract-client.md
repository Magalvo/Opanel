# WS-161 — The MCP server on the contract client

- Status: Approved (within WT-17, 2026-12-04)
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

## Implementation record

## Follow-ups
