# WS-234 — A failed MCP start-up names its cause

- Status: Done (approved by the owner on 2026-12-11; done on 2026-12-11)
- Work-item: WI-234
- Canonical docs: [0005 MCP server](../canonical/0005-mcp-server.md) (sections 3, 6 and 8),
  [WT-27](../work-tracks/WT-27-agent-onboarding.md) (exit decision)

## Approach

Today `prepare` (`mcp/src/start.ts`) reads the configuration (`mcp/src/config.ts`), then calls
`GET /api/v1/me`. On any failure it writes one line to stderr (`symdeck-mcp: …`) and
`mcp/src/index.ts` exits with code 1 before serving. The line names the cause well, but Claude
Code does not show stderr: `claude mcp list` says `CONNECTION_CLOSED` for every cause, and the
guide (`docs/mcp.md`, Troubleshooting) asks the person to start the server by hand with the
token in a shell (WS-215 rows 10 to 18, finding 3). Doc 0005 section 3 says the server "stops
with a clear message".

Decided with the owner on 2026-12-11:

1. **Scope.** The start-up failures the server itself detects: `OPANEL_URL` missing or invalid;
   `OPANEL_TOKEN` missing or malformed; Symdeck unreachable; an address that does not answer as
   Symdeck (an address ending in `/api/v1` is one); the token rejected; the agent disabled; a
   person's token. An unbuilt or wrong server path is out: the server's code never runs, and it
   stays a row of the guide's table.
2. **Where the cause appears: a failed state.** On such a failure the server still completes the
   MCP handshake and serves, but offers only `symdeck_whoami`, whose answer is an error
   (`isError`) naming the cause and its fix. The server's `instructions` carry the same
   sentence, so an assistant that reads them can say it unprompted. The same line is still
   written to stderr, so starting by hand keeps working. Accepted cost: `claude mcp list` shows
   `✔ Connected` for a wrong configuration too; the guide's check becomes `symdeck_whoami`,
   which WS-215 already found is the only proof of the agent's identity and permissions.
   Doc 0005 section 3 changes from "stops" to "serves only `symdeck_whoami`, which names the
   problem".
3. **The messages.** One place holds each cause and its fix, used for stderr, the tool's answer
   and the instructions; the sentences are today's, with two changes from WS-215's follow-ups:
   - a rejected token (`401`) names both causes the API answers it for: a wrong, revoked or
     expired token, or its agent disabled (enable it, or create a new token);
   - `OPANEL_TOKEN` is trimmed of surrounding spaces and line breaks before it is checked.
4. **Secrets.** No message, tool answer, instruction or log holds the token's value; everything
   goes through the existing redactor (`mcp/src/redact.ts`, hard rule 7). The failed state
   makes no API call.
5. **Tests.** Unit tests per cause through an in-memory MCP client: the handshake succeeds, the
   only tool is `symdeck_whoami`, its answer is the cause, the instructions say it, stderr has
   the same line, and the token's value appears nowhere. A test that a correct start is
   unchanged. One case in the MCP end-to-end suite (`mcp/e2e/mcp.spec.ts`): a wrong token, the
   tool list, the answer. A short rehearsal with Claude Code from a fresh configuration, as in
   WS-215 (the desktop app's binary, `CLAUDE_CONFIG_DIR` empty, Symdeck on `localhost`): a
   wrong token and an address ending in `/api/v1`, recorded in the implementation record.
6. **A small change:** this work-item and work-spec, approved by the owner. Doc 0005,
   `docs/mcp.md` (Your first read, Troubleshooting), `mcp/src/guide.test.ts` and one line in
   `CHANGELOG.md`.

The interface, roughly: `prepare` answers either the ready server's parts or a failure with its
message; `buildServer` (or a sibling) builds the failed state's server from that message. The
exact shape is settled test-first.

## Files

| Path                                   | Change                                                     |
| -------------------------------------- | ---------------------------------------------------------- |
| `mcp/src/start.ts`, `start.test.ts`    | modify (a failure carries its message; the 401 sentence)   |
| `mcp/src/config.ts`, `config.test.ts`  | modify (trim `OPANEL_TOKEN`)                               |
| `mcp/src/index.ts`                     | modify (serve the failed state instead of exiting)         |
| `mcp/src/tools.ts` or a new module     | modify or create (the failed state's server)               |
| `mcp/src/tools.test.ts` or a new test  | modify or create                                           |
| `mcp/e2e/mcp.spec.ts`                  | modify (a wrong token: only `symdeck_whoami`, its answer)  |
| `docs/mcp.md`, `mcp/src/guide.test.ts` | modify (the check is `symdeck_whoami`; Troubleshooting)    |
| `docs/canonical/0005-mcp-server.md`    | modify (section 3: the failed state; section 8: its tests) |
| `CHANGELOG.md`                         | modify (one line under Unreleased)                         |

## Data model changes

None.

## API contract

None. The MCP server is a client of `/api/v1`; its tool list changes only when it cannot start.

## Seams

- **The MCP protocol, in memory** (the SDK's client against the built server). Catches the
  handshake, the tool list, the answer and the instructions for each cause. Misses what Claude
  Code shows.
- **`prepare` and `readConfig`** (pure, with a fake fetch). Catch each cause's sentence and the
  trimming. Miss the server around them.
- **The MCP end-to-end suite** (the real app, the SDK's client over stdio). Catches a wrong
  token against a real Symdeck.
- **The rehearsal** (Claude Code from a fresh configuration). Catches what a person sees in
  `claude mcp list`, `claude mcp get` and the tool's answer. Run by hand, recorded.

## Test plan (written first, in this order)

| #   | Level     | Test                                                                                                   | Covers criterion |
| --- | --------- | ------------------------------------------------------------------------------------------------------ | ---------------- |
| 1   | unit      | `config.test.ts`: a token with spaces or a line break around it is accepted, trimmed                   | 4                |
| 2   | unit      | `start.test.ts`: a `401` names a wrong, revoked or expired token and a disabled agent                  | 3                |
| 3   | unit      | per cause, in memory: the handshake succeeds, only `symdeck_whoami`, its error names the cause and fix | 1                |
| 4   | unit      | same: the instructions and stderr carry the same sentence; the token's value is nowhere                | 1, 2, 5          |
| 5   | unit      | a correct start offers the same tools as today                                                         | 6                |
| 6   | e2e       | `mcp.spec.ts`: a wrong token, only `symdeck_whoami`, its answer                                        | 1                |
| 7   | unit      | `guide.test.ts`: the guide's check and its Troubleshooting rows                                        | 8                |
| 8   | rehearsal | Claude Code from a fresh configuration: a wrong token, an address ending in `/api/v1`                  | 7                |
| 9   | gate      | `pnpm check`, `pnpm test`, `pnpm test:e2e`                                                             | 9                |

## Risks and open questions

- **`✔ Connected` for a wrong configuration** (decision 2's accepted cost). A person who stops
  at `claude mcp list` sees success; the guide moves the check to `symdeck_whoami`, and the
  instructions name the problem to an assistant that reads them.
- **An assistant that never calls `symdeck_whoami`** sees one tool and may not report it. The
  instructions and the tool's description say the server is not configured.
- **What Claude Code shows of `instructions`** is not ours; the rehearsal records it.

## Deviations

- **`mcp/README.md` changed too**, though the Files table does not list it: its paragraph said
  the server "stops at once" on each start-up failure, which would contradict doc 0005.
- **The fix is one shared tail, not a new fix per sentence.** Decision 3 keeps today's
  sentences; some name a fix (the token, the agent) and some only the cause (an address ending
  in `/api/v1`, an unexpected answer). The tool's answer and the instructions wrap the same
  sentence as `Symdeck's MCP server could not start, so it offers only symdeck_whoami. <the
sentence> After fixing it, restart the MCP server; the Troubleshooting section of docs/mcp.md
explains each message.`, and the guide's table gives each sentence's fix.

## Implementation record

- **Shape** (settled test-first). `prepare` (`mcp/src/start.ts`) answers
  `{ ok: false; message }`, the sentence it wrote to stderr, already redacted. `serverFor`
  (same file) builds either the agent's server or the failed state, `buildFailedServer`
  (`mcp/src/failed.ts`): one `symdeck_whoami`, without an output schema, answering `isError`
  with `failedStateText(message)`, which is also the server's `instructions`. `index.ts` now
  always serves. A correct start has no `instructions`, as before.
- **The 401 sentence:** `OPANEL_TOKEN was rejected: it is wrong, revoked or expired, or its
agent account is disabled. Create a new token for the agent in Symdeck, or ask an Admin to
enable the agent.` The `403 agent_disabled` branch stays, for a server that answers it.
- **Trimming:** `z.string().trim()` before the token pattern; the redactor gets the trimmed
  token, so the value is still replaced wherever it appears.
- **Tests:** `failed.test.ts` (tests 3 to 5: ten causes, each through the in-memory client,
  and a correct start; plus no API call from the failed state), `config.test.ts` (test 1),
  `start.test.ts` (test 2, and each failure answers the line it wrote to stderr),
  `guide.test.ts` (test 7), `mcp/e2e/mcp.spec.ts` E3 (test 6: a revoked token, which the API
  answers `401` like a wrong one, now gives the failed state instead of exit code 1).

### Rehearsal (test 8, 2026-12-11)

`corepack pnpm mcp:build`, then `next dev` on port 3234 over the bootstrap database. Claude
Code was the desktop app's own binary, 2.1.345, with a new, empty `CLAUDE_CONFIG_DIR` and a new,
empty folder, `OPANEL_URL` and `OPANEL_TOKEN` unset in the shell first. The wrong token was a
well-formed `opk_…` that no agent holds, kept in a file and replaced in every output. The
folder was trusted as accepting `claude`'s prompt records it. As in WS-215, the session's own
calls were made with the SDK's client over stdio, with the same command and environment:
a fresh configuration has no sign-in to start a session with.

| #   | Done                                                   | Answer                                                                                                                                                                                                                                                                                                                                              |
| --- | ------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | `claude mcp add symdeck --scope user …`, a wrong token | Added to the user config                                                                                                                                                                                                                                                                                                                            |
| 2   | `claude mcp list`, folder not trusted                  | ``Not checked (folder not trusted; run `claude` here)``, as in WS-215                                                                                                                                                                                                                                                                               |
| 3   | `claude mcp list`, folder trusted                      | `✔ Connected` (decision 2's accepted cost; WS-215 row 15 was `CONNECTION_CLOSED`)                                                                                                                                                                                                                                                                   |
| 4   | `claude mcp get symdeck`                               | `Status: ✔ Connected`, the token in plain text (as the guide warns)                                                                                                                                                                                                                                                                                 |
| 5   | `tools/list`, the instructions, `symdeck_whoami`       | Only `symdeck_whoami`; the instructions and the `isError` answer both: `Symdeck's MCP server could not start, so it offers only symdeck_whoami. OPANEL_TOKEN was rejected: it is wrong, revoked or expired, or its agent account is disabled. Create a new token … or ask an Admin to enable the agent. After fixing it, restart the MCP server; …` |
| 6   | `OPANEL_URL` ending in `/api/v1`: `list`, `get`        | `✔ Connected` (WS-215 row 11 was `CONNECTION_CLOSED`)                                                                                                                                                                                                                                                                                               |
| 7   | The same: `symdeck_whoami`                             | Only `symdeck_whoami`; its answer and the instructions: `… could not start, so it offers only symdeck_whoami. GET /api/v1/me failed: 404 not_found (request …). After fixing it, …`                                                                                                                                                                 |
| 8   | The token, in every output of rows 5 and 7             | Nowhere (tools, instructions, answer, stderr)                                                                                                                                                                                                                                                                                                       |

Stderr carried the same sentence after `symdeck-mcp:` in both cases. Not rehearsed: what a
signed-in Claude Code session shows of the instructions, and the `/mcp` panel (Risks).

### Quality gate (test 9)

After `main` was taken in (nothing new), with no other test run on the machine:
`pnpm check` passed; `pnpm test` 4524 tests in 315 files passed; `pnpm test:e2e` 193 passed,
E3 of `mcp/e2e/mcp.spec.ts` (the failed state against the real app) among them.

### Code review (`/code-review` against `origin/main`)

Standards: no hard violations. Spec: no blocking findings. Fixed in `1a36c69`:

- The failure carries its redactor (decision 4: "everything goes through the existing
  redactor"): `index.ts`'s `onerror` used the identity in the failed state, even after a
  valid token was read. `start.test.ts` covers it.
- The failed state duplicated `symdeck_whoami`'s name, title and annotations, the server's
  name and version, and `messageError`'s result shape: it now shares `WHOAMI`
  (`tools/whoami.ts`), `SERVER_INFO` (`tools.ts`) and `messageError`.
- The guide's step 2 did not say that a lone `symdeck_whoami` means a failed start, and the
  wrong-path paragraph said the server writes `symdeck-mcp:` lines (Node.js does, not the
  server). Both fixed.

Answered, not changed:

- The `text` helper of `failed.test.ts` is the sixth copy of `textOf` in the package's tests.
  Each test file keeps its own today; moving them all is outside this item (Follow-ups).
- The cause table's tuples and `serverFor` living in `start.ts`: judgement calls, kept at
  this size.
- The shared fix tail rather than a fix per sentence is a recorded Deviation: decision 3 kept
  today's sentences, and the guide gives each one's fix (Follow-ups).

## Follow-ups

- WS-215's follow-ups on a disabled agent's token reported as "rejected" and on
  `OPANEL_TOKEN` not trimmed are settled here (decision 3).
- To `/triage`: two start-up sentences name the cause but not its fix in the server's own
  words: an address ending in `/api/v1` (`GET /api/v1/me failed: 404 not_found`) and
  `does not look like a Symdeck server`. In the failed state the assistant reads only the
  shared tail ("the Troubleshooting section of docs/mcp.md explains each message"). A
  sentence per cause, for example "remove `/api/v1` from `OPANEL_URL`", would make the answer
  self-sufficient. Run, in the rehearsal (row 7).
- `/retro`: Docker Desktop 4.96 would not start: its Secrets Engine could not rename a stale
  `%LOCALAPPDATA%\docker-secrets-engine\engine.sock` ("The file cannot be accessed by the
  system"), and `bootstrap` reported only "Docker is not running". A sibling
  `docker-secrets-engine.stale` folder shows it happened before. Moving the folder aside fixed
  it (with the owner's approval). Proposal: `bootstrap`'s warning names the last
  `backend crashed` line of Docker's log when there is one. Run.
- `/retro`: rehearsing the MCP route again needed a throwaway helper (the SDK client over stdio
  with the same command, and a script to mark the scratch folder trusted). It repeats WS-215's
  proposal of a note on rehearsing the guide; a committed helper under `mcp/` would make it
  one command. Run.
- `/retro`: six MCP test files each define the same `textOf(result)`; `mcp/src/testing.ts`
  could hold one. Read, not run.
