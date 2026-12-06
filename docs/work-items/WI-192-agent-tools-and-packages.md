# WI-192 — An agent sees Symdeck tools, and the packages take the name

- Status: Done (with WT-23, approved by the owner on 2026-12-06; done on 2026-12-06)
- Work-track: [WT-23](../work-tracks/WT-23-product-name.md)
- Depends on: none
- Work-spec: [WS-192](../work-specs/WS-192-agent-tools-and-packages.md)

## What to build

An agent is offered each current tool under `symdeck_<verb>_<thing>`, and the old prefix
is not offered. The OpenAPI document is titled Symdeck API and its description names
Symdeck. The app package is `symdeck`, the MCP package is `@symdeck/mcp`, and the bin is
`symdeck-mcp`. Doc 0005 names the tools, the bin, and the product that way. The vendor
field `x-opanel-permission`, **problem codes**, and the `OPANEL_` environment prefix stay.

## Acceptance criteria

- [x] Every tool the MCP server offers is named `symdeck_<verb>_<thing>`, and no offered
      tool keeps the old prefix (WT-23 seam 2).
- [x] The OpenAPI document's title is Symdeck API, and its description names Symdeck. A
      sentence in that document that mentions the session cookie keeps the cookie's
      name.
- [x] `x-opanel-permission` is still on the operations that declare it. **Problem codes**
      are unchanged.
- [x] The app package is named `symdeck`, the MCP package `@symdeck/mcp`, and the bin
      `symdeck-mcp`.
- [x] Doc 0005 records the tool prefix, the bin, and the product name as doc 0011
      decisions 4 and 5. The environment variables it tells an operator to set keep the
      `OPANEL_` prefix.
- [x] No new API version, and no migration.

## Notes

Doc 0011 is the decision. This item may run beside WI-191. It owns doc 0005, so WI-193
does not edit that doc. The living-record guard waits until this item has merged.
