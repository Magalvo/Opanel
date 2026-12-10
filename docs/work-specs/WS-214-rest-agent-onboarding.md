# WS-214 — Verify and document REST agent setup

- Status: Approved (within WT-27)
- Work-item: [WI-214](../work-items/WI-214-rest-agent-onboarding.md)
- Canonical docs: [0001](../canonical/0001-ai-qa-agents-and-triage.md) (agents, roles, scopes,
  tokens); [0004](../canonical/0004-api-conventions.md) (errors and the problem catalogue);
  [WT-27](../work-tracks/WT-27-agent-onboarding.md) (implementation and testing decisions)

## Approach

WT-27 decides the route: start from a fresh install, follow the guide as written, record where
it stops a newcomer, repair the guide, and keep the evidence for the owner's wizard decision.
No application code changes; the guide is `docs/agents.md`, which already explains tokens,
scopes, `GET /api/v1/me` and the error codes, but in reference order, not as one journey.

1. **Rehearse first, on the guide as it is on `main`.** A fresh database, the app started on it,
   `/setup` for the first Admin, a project, then the agent and its token through the Agents page,
   and a REST client (`curl`) that holds only the token. Record each step, where the guide was
   missing or ambiguous, and the answers to two failures the track asks for: an invalid token and
   an insufficient permission (a restricted agent reading a project that is not its own, and a
   missing scope). The record goes in the implementation record below, with placeholders for every
   token.
2. **Repair the guide.** Add one section, "Your first read", after "Knowing yourself": the
   prerequisites, then the steps in order (create the agent: role, scopes, projects; create the
   token; keep it in an environment variable; `GET /api/v1/me`; `GET /api/v1/projects`), each
   with what a good answer looks like. Then "When the first read fails": a table of what the
   client sees, why, and how to recover, holding the failures the rehearsal produced. Other
   sections change only where the rehearsal found them wrong.
3. **Re-run the rehearsal on the repaired guide**, start to finish, and record what remains a
   blocker. That and step 1 are the REST evidence for the track exit.

## Files

| Path                                             | Change |
| ------------------------------------------------ | ------ |
| `docs/agents.md`                                 | modify |
| `scripts/agents-guide.test.ts`                   | modify |
| `docs/work-specs/WS-214-rest-agent-onboarding.md` | create |
| `docs/work-items/WI-214-rest-agent-onboarding.md` | modify |
| `CHANGELOG.md`                                   | modify |

## Data model changes

None.

## API contract

None. The guide describes existing operations only.

## Seams

- **The guide check, `scripts/agents-guide.test.ts`.** Catches a section that goes missing or
  moves, an endpoint the API lacks, an error code outside the catalogue or with the wrong status,
  and a token value that is not a placeholder. Misses whether the prose is followable: that is
  what the rehearsal is for.
- **The existing end-to-end tests, `tests/e2e/agent-flow.spec.ts` and `tests/e2e/agents.spec.ts`.**
  Already prove the journey the guide describes (UI setup, token alone, `/me`, `403` outside the
  agent's projects, `401` after revoking). They stay as they are and run in the quality gate.
- **The rehearsal.** A person's run of the guide against a running app. Recorded, not automated:
  the track's testing decisions ask for a recorded rehearsal.

## Test plan (written first, in this order)

| #   | Level | Test                                                                                                 | Covers criterion |
| --- | ----- | ---------------------------------------------------------------------------------------------------- | ---------------- |
| 1   | unit  | The guide has the section "Your first read", between "Knowing yourself" and "Errors and limits"      | 1                |
| 2   | unit  | That section names `GET /api/v1/me` and a project read, and the role, scopes and projects to choose  | 1                |
| 3   | unit  | Its failure table has a row for `401 unauthenticated` and for `403 forbidden`, each with a recovery  | 2                |
| 4   | unit  | No token value in the guide or in this work-spec is anything but a placeholder (`opk_…`, a variable) | 3                |

## Risks and open questions

- The rehearsal runs on a development server (`next dev`), not the production image. The REST
  journey is the same; the production-only step, `SETUP_TOKEN` for `/setup`, is already in the
  operations guide and is named in the prerequisites, not rehearsed here.
- A finding that needs a code change (for example an unclear error answer) is out of scope: it
  becomes a follow-up, and the evidence says so.

## Deviations

## Implementation record

### Rehearsal 1: the guide as it is on `main` (2026-12-10, `main` at `ff456f6d`)

A fresh database (`opanel_rehearsal_wi214`, all migrations), `next dev` on port 3214, `/setup`
for the first Admin, projects SHOP and OPS, then the agent "QA bot" (`qa_agent`, the four
default scopes, only SHOP) and a 30-day token, both through the Agents page. A `curl` client
held only the token, as `$OPANEL_AGENT_TOKEN`.

| #   | Request                                                             | Answer                           |
| --- | ------------------------------------------------------------------- | -------------------------------- |
| 1   | `GET /api/v1/me`, as the guide shows                                | `200`, the agent, its scopes     |
| 2   | `GET /api/v1/projects?limit=100`                                    | `200`, SHOP only                 |
| 3   | `GET /api/v1/projects/SHOP` (by key)                                | `200`                            |
| 4   | `GET /api/v1/projects/SHOP/tasks`                                   | `200`, empty                     |
| 5   | `GET /api/v1/projects/OPS`, a project not the agent's               | `403 forbidden`                  |
| 6   | `GET /api/v1/me` with a wrong token                                 | `401 unauthenticated`            |
| 7   | `GET /api/v1/me` without `Bearer `                                  | `401 unauthenticated`            |
| 8   | `GET /api/v1/me` with no `Authorization` header                     | `401 unauthenticated`            |
| 9   | trailing space after the token                                      | `200`                            |
| 10  | `bearer` in lower case                                              | `200`                            |
| 11  | `GET /me`, the `/api/v1` prefix left out                            | `307` to `/sign-in?next=%2Fme`   |
| 12  | `GET /api/v1/me` after removing `projects:read`                     | `200`, the scope gone from the list |
| 13  | `GET /api/v1/projects` without `projects:read`                      | `403 forbidden`                  |
| 14  | `GET /api/v1/projects/SHOP` without `projects:read`                 | `403 forbidden`                  |
| 15  | `GET /api/v1/projects/SHOP/tasks` without `projects:read`           | `200` (`tasks:read` is enough)   |

Findings for the guide:

1. **No prerequisites.** The guide does not say that a running install, an Admin and at least one
   project come first; a restricted agent cannot be scoped without a project.
2. **`401` has more causes than the guide lists.** A missing header and a missing `Bearer `
   prefix answer exactly like a wrong token (6, 7, 8).
3. **`403` has two causes with one answer.** A missing scope (13, 14) and a project outside the
   agent's list (5) are the same body. `GET /api/v1/me` tells them apart: `permissions` and
   `projectIds` (12). The guide should say to check `/me` first.
4. **A wrong path is not JSON.** Leaving out `/api/v1` answers `307` to the sign-in page (11).
5. **A project read takes a key.** `/api/v1/projects/SHOP` works; the guide only shows
   `{projectId}`.

Still to do: write the tests (test plan 1–4, red first), repair `docs/agents.md` from these
findings, run rehearsal 2 on the repaired guide, then the quality gate.

## Follow-ups
