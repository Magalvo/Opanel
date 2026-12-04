# WI-161 — The MCP server on the contract client

- Status: Approved (with WT-17, approved by the owner on 2026-12-03)
- Work-track: [WT-17](../work-tracks/WT-17-contract-client.md)
- Depends on: WI-159
- Work-spec: [WS-161](../work-specs/WS-161-mcp-contract-client.md)

## What to build

Every MCP tool calls the API through the MCP adapter of the contract client, naming the
endpoint contract instead of building a path. The MCP server's own client is reduced to
that adapter, its hand-written conflict parser is replaced by the parsed `current`, and
every tool answers an agent exactly as before.

## Acceptance criteria

- [ ] No MCP file outside tests has a hand-written `/api/v1/` path, and the guard test's
      allow-list holds no MCP file.
- [ ] The MCP server's conflict parser is gone, replaced by the parsed `current`.
- [ ] A write that got no answer is still reported as possibly made, and never retried.
- [ ] An unknown problem code from a newer server is reported, not an error.
- [ ] Every existing MCP tool test passes with at most its expected request changed to
      the encoded form.
- [ ] Doc 0005 says the MCP server's client is the MCP adapter of the contract client.
- [ ] The MCP end-to-end suite passes unchanged.

## Notes

- WT-17 decisions 2, 4, 8 and 9 apply. Can run in parallel with WI-160.
