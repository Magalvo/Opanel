# WI-214 — Verify and document REST agent setup

- Status: Approved (with WT-27, approved by the owner on 2026-12-10)
- Work-track: [WT-27](../work-tracks/WT-27-agent-onboarding.md)
- Depends on: none
- Work-spec: WS-214 (during implementation)

## What to build

Make first-time REST setup reproducible from a fresh install through the first authorized read.

## Acceptance criteria

- [ ] The revised guide covers prerequisites, agent creation, role, scopes, project access,
      credential handling, identity verification and a successful project read.
- [ ] The rehearsal reproduces invalid-token and insufficient-permission failures and shows how
      to recover from each.
- [ ] The evidence records steps and any remaining blockers without exposing a real credential.

## Notes

Provide the REST evidence for the setup-wizard decision at the track exit.
