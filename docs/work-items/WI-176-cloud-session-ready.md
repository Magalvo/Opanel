# WI-176 — A cloud session is ready on its own

- Status: Approved (with WT-21, approved by the owner on 2026-12-05)
- Work-track: [WT-21](../work-tracks/WT-21-dev-environment.md)
- Depends on: WI-175
- Work-spec: [WS-176](../work-specs/WS-176-cloud-session-ready.md)

## What to build

A Claude Code cloud session on this repository can run the full quality gate without a
manual step. The environment's setup script, written in the repository and configured by
the owner in claude.ai, installs dependencies and the browser and pulls the database
image; the session-start hook starts PostgreSQL through Compose and migrates at the start
of every cloud session.

## Acceptance criteria

- [ ] The session-start script, when `CLAUDE_CODE_REMOTE=true`, runs the command to start
      and migrate the database.
- [ ] The command starts Docker's daemon in a cloud session when it is not running.
- [ ] When corepack is missing, the command installs it with npm, and never runs a pnpm
      other than the one `packageManager` names.
- [ ] The exact setup script text is in doc 0009 section 5 and the contributing guide.
- [ ] The new choices have unit tests.
- [ ] After the owner configures the environment, a cloud session runs `pnpm check`,
      `pnpm test` and `pnpm test:e2e` with no manual step (evidence in the work-spec).

## Notes

- WT-21 decisions 7 and 8 apply. The session stops with the setup script ready for the
  owner to configure the cloud environment, then resumes to prove it.
