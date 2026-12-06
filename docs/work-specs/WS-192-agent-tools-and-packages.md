# WS-192 — An agent sees Symdeck tools, and the packages take the name

- Status: Approved (within WT-23, by the implementing session on 2026-12-06)
- Work-item: [WI-192](../work-items/WI-192-agent-tools-and-packages.md)
- Canonical docs: [0011](../canonical/0011-product-name.md),
  [0005](../canonical/0005-mcp-server.md)

## Approach

Doc 0011 decisions 1, 3, 4 and 5 apply to what an agent reads; decision 6 lists what
stays. Everything here is a rename of text an agent or an agent author reads, with no
behaviour change.

1. **Tools.** Each tool name `opanel_<verb>_<thing>` becomes `symdeck_<verb>_<thing>`,
   with the same verb and thing. No alias keeps the old name (WT-23 user story 13). The
   tool titles, descriptions and the server's messages (errors, start-up sentences, the
   `whoami` answer) name Symdeck: "Get an Opanel task" becomes "Get a Symdeck task".
   The MCP server introduces itself as `symdeck`, its stderr prefix and `User-Agent` are
   the bin's name, `symdeck-mcp`. The names stay literal strings in each tool file, so a
   search for a tool name finds its code. The MCP package may import from the app only
   its schemas, OpenAPI helpers and contract client (`mcp/src/boundaries.test.ts`), so
   it spells Symdeck itself rather than reading `src/lib/product-name.ts`.
2. **Packages.** The root package is `symdeck`, the MCP package `@symdeck/mcp`, its bin
   `symdeck-mcp`, and its description names Symdeck. The lockfile keys workspaces by path,
   so it does not change.
3. **OpenAPI.** The title is `Symdeck API`. Every sentence in the document that names the
   product says Symdeck: the description, the `/openapi.json` operation, the bug report
   fingerprint, and the session cookie sentence, which keeps the cookie's name
   `opanel.session_token`. `x-opanel-permission` and **problem codes** are untouched.
   `docs/api/openapi.json` is regenerated.
4. **Doc 0005** names the tools `symdeck_<verb>_<thing>`, the bin `symdeck-mcp` and the
   product Symdeck, and keeps `OPANEL_URL` and `OPANEL_TOKEN`.
5. **Identifiers in the guides.** `docs/mcp.md`, `mcp/README.md`, `docs/agents.md` and
   `README.md` name tools, the bin and the assistant's server key. Existing drift tests
   (`mcp/src/guide.test.ts`, `scripts/agents-guide.test.ts`) check those against the code,
   so those identifiers change with it; the assistant's server key in the examples becomes
   `symdeck`, so an assistant shows `mcp__symdeck__symdeck_whoami`. The prose of those
   guides that names the product is WI-193's (WT-23 implementation decisions), and stays
   here.

Stays, per decision 6: `OPANEL_URL`, `OPANEL_TOKEN` and every `OPANEL_` variable, the
cookie, `x-opanel-permission`, `OPANEL_VERSION`, database, Compose and image names. A test
fixture project named Opanel, key `OPA`, and the fixture URL `https://opanel.example.com`
stay (decision 9: they are not asserting the product's name).

## Files

| Path                                                                                          | Change                                                |
| --------------------------------------------------------------------------------------------- | ----------------------------------------------------- |
| `mcp/src/tools/*.ts`, `mcp/src/tools.ts`                                                      | modify: tool names, titles, descriptions, server name |
| `mcp/src/api.ts`, `errors.ts`, `start.ts`, `config.ts`, `index.ts`                            | modify: messages, `User-Agent`, stderr prefix         |
| `mcp/package.json`, `package.json`                                                            | modify: names, bin, description                       |
| `src/lib/openapi/document.ts`, `src/lib/schemas/openapi.ts`, `src/lib/schemas/bug-reports.ts` | modify: sentences that name the product               |
| `docs/api/openapi.json`                                                                       | regenerate                                            |
| `docs/canonical/0005-mcp-server.md`                                                           | modify: tool prefix, bin, product name                |
| `docs/mcp.md`, `mcp/README.md`, `docs/agents.md`, `README.md`                                 | modify: tool names, bin, server key only              |
| MCP unit and end-to-end tests, `scripts/agents-guide.test.ts`                                 | modify: expect the new names                          |
| `CHANGELOG.md`                                                                                | modify: one Unreleased line                           |

## Data model changes

None. No migration.

## API contract

No endpoint, schema or status changes and no new version. The OpenAPI document's `info`
title and description, and the descriptions above, change their wording.

## Seams

WT-23 seam 2, what an agent is offered: the tool list `TOOLS` and an in-memory MCP client
(`mcp/src/testing.ts`), the generated OpenAPI document (`buildOpenApiDocument`), and the
two package manifests. Catches the prefix, the agent-facing wording, the document's name,
`x-opanel-permission` still present, the packages and the bin. Misses a real assistant's
configuration file, and the prose of the living documents (seam 3, WI-193).

## Test plan (written first, in this order)

| #   | Level | Test                                                                                                                                                                     | Covers criterion |
| --- | ----- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------- |
| 1   | unit  | Every offered tool is `symdeck_<verb>_<thing>`; none keeps the old prefix; titles and descriptions name Symdeck, never Opanel                                            | Tools            |
| 2   | unit  | `whoami`, errors, start-up messages and `User-Agent` name Symdeck and `symdeck-mcp`                                                                                      | Tools            |
| 3   | unit  | OpenAPI title `Symdeck API`, description names Symdeck; the document has no other Opanel than `x-opanel-permission` and the cookie name, which the cookie sentence keeps | OpenAPI          |
| 4   | unit  | Package `symdeck`, `@symdeck/mcp`, bin `symdeck-mcp`; guides' `claude mcp add symdeck` and server key                                                                    | Packages         |
| 5   | unit  | Doc 0005 lists exactly the offered tools, names the prefix `symdeck_<verb>_<thing>` and `symdeck-mcp`, and keeps `OPANEL_URL` and `OPANEL_TOKEN`                         | Doc 0005         |
| 6   | e2e   | The MCP end-to-end journeys call the tools by their new names                                                                                                            | Tools            |

Problem codes and `x-opanel-permission` on operations are already covered by
`document.test.ts` and the problem catalogue tests, which stay unchanged.

## Risks and open questions

None for the owner: doc 0011 and WT-23 decide every name here. An assistant configured
with the old tool names (an allow-list such as `mcp__opanel__opanel_get_task`) must be
reconfigured; there is no release yet (doc 0007), and the changelog line says so.

## Deviations

## Implementation record

## Follow-ups
