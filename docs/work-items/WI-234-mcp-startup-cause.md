# WI-234 — A failed MCP start-up says its cause where the person setting it up looks

- Status: Draft
- Work-track: none (a small change, from WT-27's exit decision)
- Depends on: none
- Work-spec: [WS-234](../work-specs/WS-234-mcp-startup-cause.md)

## What to build

When the MCP server cannot start (an unbuilt or wrong path, an address ending in `/api/v1`,
nothing listening, a malformed, wrong or revoked token, a disabled agent), Claude Code shows the
same `CONNECTION_CLOSED` for all of them, and only starting the server by hand, with the token
typed into a shell, tells them apart (WS-215, rows 10 to 18). After this item, the person
setting up sees the cause and its fix without starting the server by hand.

## Acceptance criteria

- [ ] To be written with the work-spec.

## Notes

- Source: WT-27's exit decision (owner, 2026-12-11): no setup wizard; the diagnosis step is
  the one place where a tool saves a newcomer real effort.
- Related follow-ups of WS-215, to weigh when this item is specified: a disabled agent's token
  is reported as "rejected", and `OPANEL_TOKEN` is not trimmed.
