# WI-234 — A failed MCP start-up names its cause

- Status: Approved (with WS-234, approved by the owner on 2026-12-11)
- Work-track: none (a small change, from WT-27's exit decision)
- Depends on: none
- Work-spec: [WS-234](../work-specs/WS-234-mcp-startup-cause.md)

## What to build

When the MCP server cannot start (an address that is missing, wrong or not Symdeck's, nothing
listening, a malformed, wrong or revoked token, a disabled agent, a person's token), Claude Code
shows the same `CONNECTION_CLOSED` for all of them, and only starting the server by hand, with
the token typed into a shell, tells them apart (WS-215, rows 10 to 18). After this item, the
server starts anyway in a failed state that offers only `symdeck_whoami`, and its answer is the
cause and its fix: the person setting up sees it in `/mcp` or by asking the assistant, without
starting anything by hand.

## Acceptance criteria

- [ ] For each start-up failure the server detects (the address missing or invalid, the token
      missing or malformed, Symdeck unreachable, an address that is not Symdeck's, the token
      rejected, the agent disabled, a person's token), the server completes the MCP handshake,
      offers only `symdeck_whoami`, and `symdeck_whoami` answers an error naming the cause and
      its fix. The server's instructions carry the same sentence.
- [ ] The same sentence is written to stderr, beginning `symdeck-mcp:`, as today.
- [ ] A rejected token's message names both causes the API answers `401` for: a wrong, revoked
      or expired token, and a disabled agent.
- [ ] Spaces and line breaks around `OPANEL_TOKEN` are removed before it is checked.
- [ ] No message, tool answer or log contains the token's value.
- [ ] A server that starts correctly is unchanged: the same tools, by the same permissions.
- [ ] A rehearsal with Claude Code from a fresh configuration shows the cause through
      `symdeck_whoami` for a wrong token and for an address ending in `/api/v1`.
- [ ] Doc 0005 and `docs/mcp.md` describe the failed state, and the guide's check passes.
- [ ] The quality gate passes.

## Notes

- Source: WT-27's exit decision (owner, 2026-12-11): no setup wizard; the diagnosis step is
  the one place where a tool saves a newcomer real effort.
- Folds in two follow-ups of WS-215: a disabled agent's token reported as "rejected", and
  `OPANEL_TOKEN` not trimmed.
- An unbuilt or wrong server path is out of scope: the server's code never runs, so it stays a
  row of the guide's troubleshooting table.
