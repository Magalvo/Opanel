# WS-215 — Verify and document Claude Code MCP setup

- Status: Approved (within WT-27)
- Work-item: [WI-215](../work-items/WI-215-mcp-agent-onboarding.md)
- Canonical docs: [0005](../canonical/0005-mcp-server.md) (the MCP server, its variables and
  start-up checks); [0001](../canonical/0001-ai-qa-agents-and-triage.md) (agents, roles, scopes,
  tokens); [WT-27](../work-tracks/WT-27-agent-onboarding.md) (implementation and testing
  decisions); [WS-214](WS-214-rest-agent-onboarding.md), the REST sibling this follows

## Approach

WT-27 decides the route, and WS-214 is the model: rehearse from a fresh install on the guide as
it is on `main`, record where it stops a newcomer, repair the guide, rehearse again, and keep the
evidence for the owner's wizard decision. No application code or MCP server code changes; the
guide is `docs/mcp.md`, checked by `mcp/src/guide.test.ts`.

1. **Rehearse first, on the guide as it is on `main`.** A fresh database, the app on it, the
   first Admin, two projects, then a `qa_agent` restricted to one of them and its token. Claude
   Code is the desktop app's own binary run with a **new, empty configuration folder**
   (`CLAUDE_CONFIG_DIR`), which is what a fresh install has, in a new, empty project folder.
   Follow "Claude Code on the command line" and "Sharing with a team" as written, then
   "Checking it works". The track's three failures: a wrong configuration (the server's path,
   the address, the order of `claude mcp add`'s options), an invalid token (cut short, wrong but
   well-formed) and insufficient permissions (a scope removed, a project not the agent's, the
   agent disabled). Each is diagnosed as Troubleshooting says, by starting the server by hand.
2. **What the assistant sees.** Tool discovery and the first read are rehearsed through the MCP
   protocol with the SDK's own client (`@modelcontextprotocol/client`, as `mcp/e2e/agent.ts`
   does): the same `tools/list` and `tools/call` Claude Code makes. A model session (`/mcp`, a
   prompt) is not run: it needs a signed-in Claude account, and the task allows only a local
   host. The evidence says so.
3. **Repair the guide.** "Checking it works" becomes "Your first read", in the same place: from
   `claude mcp list` to the agent's identity (`symdeck_whoami`), the tools it offers, and one
   project read (`symdeck_list_projects`, then `symdeck_get_board`), each with what a good answer
   looks like. "What you need" names every prerequisite the rehearsal needed. Troubleshooting
   gains the failures the rehearsal met that it lacks. Other sections change only where the
   rehearsal found them wrong.
4. **Re-run the rehearsal on the repaired guide**, start to finish, and record what remains a
   blocker. That and step 1 are the MCP evidence for the track exit.

## Files

| Path                                             | Change |
| ------------------------------------------------ | ------ |
| `docs/mcp.md`                                    | modify |
| `mcp/src/guide.test.ts`                          | modify |
| `docs/work-specs/WS-215-mcp-agent-onboarding.md` | create |
| `docs/work-items/WI-215-mcp-agent-onboarding.md` | modify |

No `CHANGELOG.md` line: the owner decided on 2026-12-10 that docs-only items add none, as
`CONTRIBUTING.md` says, for WI-214 and WI-215 (WS-214, Risks).

## Data model changes

None.

## API contract

None. The guide describes the existing MCP server and API.

## Seams

- **The guide check, `mcp/src/guide.test.ts`.** Already catches a section that goes missing or
  moves, a start-up failure of the server that the guide does not name in its own words, a tool,
  role, scope or variable the server lacks, a token value, and a `claude mcp add` with its
  options out of order. Misses whether the prose is followable: that is what the rehearsal is
  for.
- **The existing end-to-end tests, `mcp/e2e/*.spec.ts`.** Already start the built server over
  stdio with a real token and read through it, and prove that the tools follow the agent's
  scopes. They stay as they are and run in the quality gate.
- **The rehearsal.** A person's run of the guide with Claude Code against a running app.
  Recorded, not automated: the track's testing decisions ask for a recorded rehearsal.

## Test plan (written first, in this order)

| #   | Level | Test                                                                                                       | Covers criterion |
| --- | ----- | ---------------------------------------------------------------------------------------------------------- | ---------------- |
| 1   | unit  | The guide's sections are WS-106's, with "Your first read" in the place of "Checking it works"              | 1                |
| 2   | unit  | "What you need" names a running Symdeck, an Admin, a project, Node.js, the build and the `claude` command  | 1                |
| 3   | unit  | "Your first read" names `claude mcp list`, the folder's trust, `/mcp`, `symdeck_whoami` and a project read | 1                |
| 4   | unit  | Troubleshooting names, in the server's own words, the address that ends in `/api/v1` (`404 not_found`)     | 2                |
| 5   | unit  | Troubleshooting names an unbuilt or wrong path (`Cannot find module`), a missing tool and `403 forbidden`  | 2                |

The existing test "names every start-up failure of the server" already covers the invalid
token, cut short or rejected, and stays as it is.

## Risks and open questions

- The rehearsal runs on a development server (`next dev`) over plain `http` on `localhost`, not
  the production image over `https`. The MCP journey is the same; `https` is already in the
  guide and not rehearsed here.
- The step inside a Claude Code session (`/mcp`, asking the assistant who it is) is not run, for
  the reason in step 2; what the session receives is rehearsed at the protocol level.
- A finding that needs a code change (in the MCP server or the API) is out of scope: it becomes a
  follow-up, and the evidence says so.

## Deviations

## Implementation record

## Follow-ups
