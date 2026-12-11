# WS-215 — Verify and document Claude Code MCP setup

- Status: Done (approved within WT-27; done on 2026-12-11)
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

- **Test 3 also checks the tool counts** the repaired guide quotes (14 for a `qa_agent`, 19
  for a `worker_agent`, every scope held), computed from the server's own `offeredTools`, so
  the numbers cannot drift from the server.

## Implementation record

### Rehearsal 1: the guide as it is on `main` (2026-12-11, `main` at `e8608da`)

A fresh database (`opanel_rehearsal_wi215`, all migrations), `next dev` on port 3215, the first
Admin through `POST /api/v1/setup`, projects SHOP and OPS, then the agent "Claude Code bot"
(`qa_agent`, the four default scopes, only SHOP) and a 30-day token. The Agents page journey
was rehearsed by WS-214; here the same calls were made with `curl`. `corepack pnpm mcp:build`
built the server. Claude Code was the desktop app's own binary, 2.1.345, run with a new,
empty `CLAUDE_CONFIG_DIR` and in a new, empty folder: a fresh install. The token stayed in a
file outside the repository; every output below had it replaced.

| #   | Done, as the guide says                                                    | Answer                                                                                  |
| --- | -------------------------------------------------------------------------- | --------------------------------------------------------------------------------------- |
| 1   | `claude` from a terminal                                                   | `command not found`: the desktop app installs no `claude` on `PATH`                     |
| 2   | `claude mcp add symdeck --scope user -e … -e … -- node <absolute path>`    | Added to the user config                                                                |
| 3   | `claude mcp list`                                                          | ``- Not checked (folder not trusted; run `claude` here)``, not `✔ Connected`            |
| 4   | The folder trusted (as accepting `claude`'s prompt records it), `list`     | `✔ Connected`                                                                           |
| 5   | `claude mcp get symdeck`                                                   | The config, the token in plain text (as the guide warns)                                |
| 6   | `tools/list`, as Claude Code asks it (SDK client)                          | 14 tools, those of a `qa_agent`                                                         |
| 7   | `symdeck_whoami`                                                           | `You are "Claude Code bot", a Symdeck qa_agent with: … Projects: 1`                     |
| 8   | `symdeck_list_projects`                                                    | `1 project: "Shop" (SHOP)`                                                              |
| 9   | `symdeck_get_board` for OPS, not the agent's project                       | `403 forbidden`                                                                         |
| 10  | The server's path not built (`C:/nowhere/mcp/dist/index.js`)               | `list`: `✘ Failed to connect — CONNECTION_CLOSED`; by hand: `Error: Cannot find module` |
| 11  | `OPANEL_URL` ending in `/api/v1`                                           | `list`: the same; by hand: `GET /api/v1/me failed: 404 not_found (request …)`           |
| 12  | The name after `-e` (`claude mcp add --scope user -e … -e … symdeck -- …`) | `Invalid environment variable format: symdeck`; nothing added                           |
| 13  | A port with nothing on it                                                  | `list`: the same; by hand: `Symdeck is unreachable at …`                                |
| 14  | The token cut to 40 characters                                             | `list`: the same; by hand: `OPANEL_TOKEN is missing or not a Symdeck agent token`       |
| 15  | A well-formed but wrong token                                              | `list`: the same; by hand: `OPANEL_TOKEN was rejected: it is wrong, revoked or expired` |
| 16  | The token with a line break after it                                       | By hand: `OPANEL_TOKEN is missing or not a Symdeck agent token`                         |
| 17  | `projects:read` removed from the agent                                     | `✔ Connected`; 10 tools, no `symdeck_list_projects` or `symdeck_get_board`              |
| 18  | The agent disabled                                                         | `list`: the same failure; by hand: `OPANEL_TOKEN was rejected`, not "disabled"          |
| 19  | `.mcp.json` as the guide shows, neither variable set                       | `Missing environment variables: OPANEL_URL, OPANEL_TOKEN`                               |
| 20  | `.mcp.json`, both set                                                      | ``⏸ Pending approval (run `claude` to approve)``                                        |
| 21  | `OPANEL_URL` with a trailing `/`; a Windows path with `\` in PowerShell    | Both start                                                                              |

Findings for the guide:

1. **The prerequisites missed three things:** the `claude` command (1; the desktop app section
   said so, but not the list of what you need), a project before the agent, and that the
   address is Symdeck's own without `/api/v1`.
2. **`claude mcp list` checks nothing in an untrusted folder** (3), which every new folder and
   a fresh install is. The guide said it shows `✔ Connected`.
3. **Every start-up failure looks the same in Claude Code** (10, 11, 13 to 15, 18):
   `CONNECTION_CLOSED`. The guide said `✘ Failed to connect` alone. Starting the server by hand,
   as the guide says, told each cause apart.
4. **Two failures were missing from the table:** an unbuilt or wrong path (10), which is
   Node.js's error, not the server's, and an address ending in `/api/v1` (11), whose message
   matched none of the rows.
5. **A disabled agent reads as a rejected token** (18). The table's "disabled" row is never
   shown with today's API (a disabled agent's token answers `401`), and the "rejected" row sent
   the Admin to create a new token instead of enabling the agent.
6. **`✔ Connected` proves the token only** (17): an agent without `projects:read` connects,
   and its project tools are simply absent. `symdeck_whoami` tells the two permission failures
   apart (17, 9), as `GET /api/v1/me` does for REST (WS-214).
7. **A `.mcp.json` takes the token from whatever environment starts Claude Code.** In this
   rehearsal the shell already held an `OPANEL_TOKEN` from elsewhere, and 19 warned only for
   `OPANEL_URL` until it was cleared. `symdeck_whoami` shows which agent the token is.

Not rehearsed: the steps inside a Claude Code session (`/mcp`, a prompt), for the reason in
Approach step 2. Rows 6 to 9 are what such a session receives. Approving a project's server
(20) needs an interactive `claude`.

- **Red:** `c83a97e`, five guide-check tests failing on the guide as it was (the section's
  name, the prerequisites, the first-read steps, the `/api/v1` address, the wrong path).
- **Existing tests changed:** `mcp/src/guide.test.ts`, "exists, with the sections of WS-106 in
  order": `SECTIONS` has "Your first read" in the place of "Checking it works".
- **Quality gate**, on `bcea556` (`main` at `ee66c6f` taken in): `pnpm check` passed;
  `pnpm test` passed, 314 files and 4494 tests; `pnpm test:e2e` failed 6 of 193, all in UI
  specs this item does not touch (accessibility, bugs, links-flow, live-board, projects),
  while this session's rehearsal dev server was still running beside it (stopping its task
  left the `next dev` process alive; lint alone took 185 s). The server was stopped and the
  end-to-end suite run again on `b8852b3` (after the review fixes), with nothing else
  running: `pnpm check` passed, `pnpm test` passed (314 files, 4494 tests), `pnpm test:e2e`
  failed 5 of 193 (accessibility avatars twice, links-flow, live-board, projects), each a
  30-second timeout. The four spec files run alone failed 4 of 65, a different set (four
  accessibility tests; links-flow, live-board and projects passed). The failures move from run
  to run, touch nothing this item changes, and `main`'s CI passed the same suite at `ee66c6f`,
  the commit taken in: local timing, not this change. The pull request's CI run is the
  end-to-end evidence.
- **`/code-review`** (standards and spec, 2026-12-11). Fixed: the `symdeck_whoami` answer
  quoted whole; the guide's header no longer says the in-session steps were rehearsed in a
  session; the "disabled" row notes that today's Symdeck rejects the token instead; the
  option-order failure of `claude mcp add` added to the guide (and to test 5), and rehearsal 2
  extended to show each wrong configuration recovering to `✔ Connected`; test 3 names its
  position helper `positionOf` and places `symdeck_get_board` after `symdeck_list_projects`.
  Answered, not changed: the repeated `toContain` loops of tests 2, 3 and 5 follow the file's
  existing pattern.

### Rehearsal 2: the repaired guide (2026-12-11)

The same install and agent, with a new, empty Claude Code configuration again, following "Your
first read" and Troubleshooting:

| Step or row                                   | Done                                                      | Answer                                                    |
| --------------------------------------------- | --------------------------------------------------------- | --------------------------------------------------------- |
| Step 1, untrusted folder                      | `claude mcp list`                                         | `Not checked (folder not trusted; …)`                     |
| Step 1, trusted                               | The folder trusted, `claude mcp list`                     | `✔ Connected`                                             |
| Step 2, the tools                             | `tools/list`                                              | 14, as the guide says for a `qa_agent`                    |
| Step 3, `symdeck_whoami`                      | As written                                                | The agent, its scopes, 1 project                          |
| Step 4, `symdeck_list_projects`, then a board | As written, SHOP                                          | `1 project: "Shop" (SHOP)`; SHOP's board                  |
| `Error: Cannot find module`                   | A path not built; then the built server's absolute path   | As in the table; then `✔ Connected`                       |
| `GET /api/v1/me failed: 404 not_found`        | `OPANEL_URL` ending in `/api/v1`; then without it         | As in the table; then `✔ Connected`                       |
| The name after `-e`                           | `claude mcp add` out of order; then in the guide's order  | `Invalid environment variable format`; then `✔ Connected` |
| Token malformed                               | Cut short, a space before it; then the whole token        | As in the table, both; then `✔ Connected`                 |
| Token rejected, the agent disabled            | Disabled, then enabled on the agent as the table says     | Rejected, then `✔ Connected`                              |
| A tool is missing                             | `projects:read` removed; `symdeck_whoami`; scope restored | 10 tools, the scope gone; then 14                         |
| `403 forbidden`                               | `symdeck_get_board` for OPS; OPS added to the agent       | `403`, then OPS's board                                   |

### The MCP evidence for the wizard decision (track exit)

- **Every step worked from the guide once it was repaired**, with no code change. What stopped
  a newcomer was again documentation: the missing prerequisites, a health check that silently
  does nothing in an untrusted folder, and failures with one face.
- **The recurring blocker is diagnosis, not setup.** Adding the server is one command; but
  Claude Code shows one answer, `CONNECTION_CLOSED`, for each of the six causes rehearsed, and only
  starting the server by hand, with the token typed into a shell, tells them apart. That is the
  step most likely to need live help, and the one a wizard or a check command would replace.
- **Second recurring blocker: permissions look like success.** `✔ Connected` with tools
  missing, or a `403` on one project. `symdeck_whoami` settles both, as `/me` does for REST.
- **Rough edges left, each a follow-up below:** a disabled agent's token is reported as
  "rejected", with advice to create a new token; a token with a stray line break is refused as
  malformed rather than trimmed.
- **For the owner:** with WS-214's REST evidence (no reason for a wizard there), the MCP route
  does not need a wizard to succeed, but its diagnosis step is the one place where a tool would
  save a newcomer real effort: something smaller than a wizard, such as the server checking its
  own configuration and printing the cause where Claude Code shows it, may be enough. The
  decision is the owner's, at the track's exit.

## Follow-ups

- **A disabled agent's token is reported as "rejected".** The MCP server's start-up message for
  a `401` says to create a new token; for a disabled agent, enabling it is the fix, and the
  server's "disabled" message (for `403 agent_disabled`) is never reached, because the API
  answers `401` for a disabled agent's token. Proposal: triage whether the message should name
  both causes. Run, in both rehearsals.
- **A token with a stray space or line break is refused as malformed.** Copying from a file or
  a password manager can add one. Proposal: triage whether `OPANEL_TOKEN` should be trimmed.
  Run, in rehearsal 1 (row 16) and 2.
- **Retro: the guide's quoted tool answers are not checked.** Review found the
  `symdeck_whoami` answer quoted short; the guide check verifies tool names and start-up
  messages, but not a tool's answer. Proposal: the guide check renders `symdeck_whoami` and
  `symdeck_list_projects` with the test fixtures and expects the guide's quoted opening. Only
  read, not run.
- **Retro: rehearsing the MCP route needs a Claude Code nobody else uses.** The desktop app
  puts no `claude` on `PATH`, and the owner's own settings must stay untouched. This session
  ran the app's bundled binary with a throwaway `CLAUDE_CONFIG_DIR` and a trusted throwaway
  folder (Implementation record). Proposal: a short "Rehearsing the guide" note in
  `docs/mcp.md`'s neighbourhood (or `docs/operations.md`) for the next rehearsal, and naming
  it in WT-27's exit. Run, here.
