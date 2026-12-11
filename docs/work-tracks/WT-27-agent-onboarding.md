# WT-27 — Agent onboarding through REST and MCP

- Status: Done (2026-12-11, WI-214 and WI-215; approved by the owner on 2026-12-10)
- Priority: High (4 of 9)
- Canonical docs: [0001](../canonical/0001-ai-qa-agents-and-triage.md), [0004](../canonical/0004-api-conventions.md), [0005](../canonical/0005-mcp-server.md)
- Product decisions: [PR #243](https://github.com/Magalvo/Symdeck/pull/243), decisions 4 and 22 in the [index](../README.md#follow-ups)

## Goal

A person can follow the relevant guide on a fresh install and make an authorized first read as
an external agent.

## Problem

The API and MCP guides describe setup, but an omitted prerequisite, wrong token or incorrect
permission can leave someone unable to tell what went wrong.

## Solution

Rehearse the full REST and Claude Code MCP journeys, repair the guides where people get stuck
and use the evidence to decide whether a setup wizard would help.

## User stories

1. As an Admin, I want to know what role, scopes and projects the agent needs, so that its first
   read succeeds.
2. As an agent operator, I want a working REST example and a way to verify identity, so that I
   can diagnose a credential or permission problem.
3. As a Claude Code user, I want setup steps and a meaningful check after connecting, so that I
   can finish without live help.
4. As the owner, I want concrete evidence of recurring setup blockers, so that I can decide
   whether a wizard would help.

## Implementation decisions

- Start from a fresh install for each route. Cover prerequisites, creating an agent, choosing
  scopes and projects, setting the credential and completing one authorized read.
- Use Claude Code as the reference MCP client. Keep practical guidance for wrong credentials,
  missing project access and invalid configuration. Examples use placeholders for secrets.
- Record repaired steps and any blockers that remain after documentation changes. The owner uses
  the evidence from both items to decide whether to propose a wizard.

## Testing decisions

- Use the running application's public REST operations and the existing stdio MCP server. Reuse
  the current API and MCP documentation checks and existing end-to-end startup and read paths.
- Record a fresh-install rehearsal with a REST client and a separate one with Claude Code,
  including a failed configuration or credential followed by a successful read.

## In scope

- The existing REST and Claude Code MCP setup paths, documentation and evidence for the wizard
  decision.

## Out of scope

- Building a setup wizard, changing agent roles, or hosting or scheduling external agents.

## Work-items

| Item                                                    | Title                                     | Depends on |
| ------------------------------------------------------- | ----------------------------------------- | ---------- |
| [WI-214](../work-items/WI-214-rest-agent-onboarding.md) | Verify and document REST agent setup      | None       |
| [WI-215](../work-items/WI-215-mcp-agent-onboarding.md)  | Verify and document Claude Code MCP setup | None       |

## Exit criteria

- [x] Both documented journeys succeed from a fresh install and include recovery steps supported
      by the rehearsal (WS-214 for REST, WS-215 for Claude Code MCP).
- [x] The owner has evidence to decide whether a setup wizard is needed (WS-214, and WS-215's
      "The MCP evidence for the wizard decision").

## Exit decision

The owner decided on 2026-12-11: **no setup wizard.** Setup is one command on either route,
and the repaired guides got a fresh install to a first authorized read with no code change.
What stops a newcomer is diagnosis on the MCP route: Claude Code shows `CONNECTION_CLOSED` for
each of the six start-up failures rehearsed, and only starting the server by hand tells them
apart. That becomes one small change, [WI-234](../work-items/WI-234-mcp-startup-cause.md): a
failed MCP start-up says its cause where the person setting it up looks.
