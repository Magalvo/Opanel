# WI-203 — One test run at a time per machine

- Status: Done (approved with WS-203 by the owner on 2026-12-09; done on 2026-12-09)
- Work-track: none (a small change)
- Depends on: none
- Work-spec: [WS-203](../work-specs/WS-203-one-gate-run-per-machine.md)

## What to build

Worktrees on one machine share the development PostgreSQL container and the CPU. Their test
databases are their own (WS-095, WS-097), but the container and the CPU run out. On
2026-12-09, during the WI-198 quality gate, four other worktrees ran Vitest or Playwright at
the same time. Unrelated tests then failed: 47, then 101 Vitest failures, and 11 end-to-end
failures (`CONNECTION_ENDED`, 5-second timeouts, `ECONNRESET`). The rule "one worktree at a
time" lived only in one contributor's notes.

After this item, a run that uses the database waits while another worktree on the same
machine holds it, and says which worktree and which command hold it. CI is unchanged.

## Acceptance criteria

- [x] While one worktree runs `pnpm test:e2e`, a second worktree's `pnpm test:e2e` waits
      before it starts its server. It prints the holder's worktree path, command and start
      time, and then starts on its own once the first run ends.
- [x] The same holds for the Vitest runs that use the database (the integration project),
      in either order against an end-to-end run.
- [x] A lock left by a process that is no longer running is taken over at once, and the
      run says so.
- [x] A run interrupted with Ctrl+C or failed releases the lock.
- [x] In CI (`CI` set), nothing waits and no lock is written.
- [x] One documented environment variable skips the wait, for a contributor who chooses to
      run in parallel.

## Notes
