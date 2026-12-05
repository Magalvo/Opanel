# WI-177 — A shared preview server configuration

- Status: Done (with WT-21, approved by the owner on 2026-12-05; done on 2026-12-05)
- Work-track: [WT-21](../work-tracks/WT-21-dev-environment.md)
- Depends on: none
- Work-spec: [WS-177](../work-specs/WS-177-shared-launch-config.md)

## What to build

The desktop app's preview opens the app of the checkout the session is in: a committed
`.claude/launch.json` runs the dev server on port 3000, the origin of the example
`APP_URL`, so signing in works and the main checkout's end-to-end port (3100) stays free.

## Acceptance criteria

- [x] `.claude/launch.json` is committed, runs the dev server with the pinned pnpm on port
      3000, holds no secret and names no worktree.
- [x] A check fails if it names a fixed folder or the end-to-end port.
- [ ] In the main checkout the preview opens the sign-in page and signing in works (by
      hand, recorded in the work-spec). Checked in a worktree; the owner repeats it in the
      main checkout after the merge (WS-177 Deviations).
- [x] How the preview behaves in a worktree session (which folder it serves) is checked
      and written in doc 0009 section 6.

## Notes

- WT-21 decision 9 applies.
