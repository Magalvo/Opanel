# WS-234 — A failed MCP start-up names its cause

- Status: Approved (approved by the owner on 2026-12-11)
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

## Implementation record

## Follow-ups
