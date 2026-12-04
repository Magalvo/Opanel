# WI-161 — The MCP server on the contract client

- Status: Done (with WT-17, approved by the owner on 2026-12-03; done on 2026-12-04)
- Work-track: [WT-17](../work-tracks/WT-17-contract-client.md)
- Depends on: WI-159
- Work-spec: [WS-161](../work-specs/WS-161-mcp-contract-client.md)

## What to build

Every MCP tool calls the API through the MCP adapter of the contract client, naming the
endpoint contract instead of building a path. The MCP server's own client is reduced to
that adapter, its hand-written conflict parser is replaced by the parsed `current`, and
every tool answers an agent exactly as before.

## Acceptance criteria

- [x] No MCP file outside tests has a hand-written `/api/v1/` path, and the guard test's
      allow-list holds no MCP file.
- [x] The MCP server's conflict parser is gone, replaced by the parsed `current`.
- [x] A write that got no answer is still reported as possibly made, and never retried.
- [x] An unknown problem code from a newer server is reported, not an error.
- [x] Every existing MCP tool test passes with at most its expected request changed to
      the encoded form.
- [x] Doc 0005 says the MCP server's client is the MCP adapter of the contract client.
- [x] The MCP end-to-end suite passes unchanged.

## Notes

- WT-17 decisions 2, 4, 8 and 9 apply. Can run in parallel with WI-160.
