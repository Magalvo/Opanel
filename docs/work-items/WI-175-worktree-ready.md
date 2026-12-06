# WI-175 — A new worktree is ready on its own

- Status: Done (with WT-21, approved by the owner on 2026-12-05; done on 2026-12-06)
- Work-track: [WT-21](../work-tracks/WT-21-dev-environment.md)
- Depends on: WI-174
- Work-spec: [WS-175](../work-specs/WS-175-worktree-ready.md)

## What to build

A worktree the Claude desktop app creates receives the main checkout's env files, and the
first session in it installs dependencies and makes sure the shared database is up on its
recorded port, without recreating it. A worktree made by hand with `git worktree add` gets
the same result from `node --run bootstrap`, which copies the env files from the main
checkout.

## Acceptance criteria

- [ ] A committed `.worktreeinclude` lists the dev env file and `.env.test.local`.
- [ ] In a linked worktree the command copies those files from the main checkout when they
      exist there, and generates them only when they do not.
- [ ] `--if-needed` installs dependencies only when missing and starts the database only
      when it is down, on the recorded port, never recreating the container.
- [ ] A committed SessionStart hook runs one session-start script that, outside the cloud,
      checks the session's folder and runs the command with `--if-needed` only when
      dependencies are missing; with dependencies present it returns at once.
- [ ] The script's choices have unit tests, and the shared-settings checks of WI-154 pass
      with the hook added.
- [ ] A new Claude worktree session runs `pnpm check` with no manual step (by hand,
      recorded in the work-spec).
- [ ] `AGENTS.md` says that a new worktree prepares itself, and how to run the command by
      hand; doc 0009 section 4 describes them.

## Notes

- WT-21 decisions 5 to 7 apply. Start after WI-154 is done: it governs the shared Claude
  settings this item changes.
