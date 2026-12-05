# WS-177 — A shared preview server configuration

- Status: Approved (within WT-21)
- Work-item: [WI-177](../work-items/WI-177-shared-launch-config.md)
- Canonical docs: [0009 development environment](../canonical/0009-development-environment.md)
  sections 2.8 and 6; WT-21 decision 9; [WS-095](WS-095-worktree-test-isolation.md) (the
  end-to-end ports); [WS-154](WS-154-claude-setup.md) (the shared `.claude/` files)

## Approach

The Claude desktop app's preview pane starts a dev server from `.claude/launch.json`. Today
each checkout keeps its own untracked copy, and the main checkout's copy runs on port 3100,
the main checkout's end-to-end port (WS-095), whose `next start` then refuses to start, and
whose origin is not the example `APP_URL` (`http://localhost:3000`), so Better Auth refuses
the sign-in.

WT-21 decision 9: commit one configuration, `opanel-dev`, that runs
`corepack pnpm dev --port 3000` with `port: 3000`. Corepack runs the pnpm that
`packageManager` pins, so no global pnpm is needed. It names no folder (no `cwd`, no
`--dir`): the app runs the command in the session's folder. No `autoPort`: the origin must
stay the `APP_URL` origin.

A test in `pnpm test` reads the committed file and fails if it drifts: it must parse, hold
exactly that one configuration, name no fixed folder (an absolute path, a `worktrees`
segment, `cwd` or `--dir`), name no end-to-end port (3100 and 3200, or 20000 to 21999, from
WS-095), and carry no environment variables (where a secret would go).

`.claude/*` is ignored by Prettier except `settings.json` (WS-154); `launch.json` is added
to the exceptions so the shared file is formatted like the rest.

The preview's behaviour is checked by hand in the main checkout (sign-in page on 3000 and
signing in) and in a worktree session (which folder it serves), and the finding is written
in doc 0009 section 6.

## Files

| Path                                             | Change                                    |
| ------------------------------------------------ | ----------------------------------------- |
| `.claude/launch.json`                            | create                                    |
| `scripts/launch-config.test.ts`                  | create: the check                         |
| `.prettierignore`                                | modify: format `.claude/launch.json`      |
| `scripts/agent-skills.test.ts`                   | modify: WS-154 test 8 names the exception |
| `docs/canonical/0009-development-environment.md` | modify: section 6                         |
| `CHANGELOG.md`                                   | modify: one line                          |

## Data model changes

None.

## API contract

None.

## Seams

- **The committed file, read by a Vitest check** (prior art: `scripts/*.test.ts` checks
  of committed files). Catches a fixed folder, an end-to-end port, a second configuration,
  `autoPort`, an env block, a malformed file. Misses whether the desktop app honours the
  file, which the by-hand check covers.
- **By hand, recorded below and in doc 0009 section 6:** the preview pane in the main
  checkout and in a worktree session.

## Test plan (written first, in this order)

| #   | Level  | Test                                                                                                 | Covers criterion |
| --- | ------ | ---------------------------------------------------------------------------------------------------- | ---------------- |
| 1   | unit   | `.claude/launch.json` holds exactly `opanel-dev`: `corepack pnpm dev --port 3000`, port 3000         | 1                |
| 2   | unit   | the file names no fixed folder (absolute path, `worktrees`, `cwd`, `--dir`), no `env`, no `autoPort` | 1, 2             |
| 3   | unit   | no number in the file is an end-to-end port (3100, 3200, 20000 to 21999)                             | 2                |
| 4   | unit   | `.prettierignore` formats `.claude/launch.json` (WS-154 test 8)                                      | 1                |
| 5   | manual | the preview in the main checkout opens the sign-in page on 3000; signing in works                    | 3                |
| 6   | manual | the preview in a worktree session: which folder it serves                                            | 4                |

## Risks and open questions

- Only one dev server can hold port 3000. Two sessions previewing at once collide; the
  second preview fails to start. Out of scope (WT-21: two dev servers at once).
- The by-hand checks depend on the desktop app's behaviour today, which may change.

## Deviations

## Implementation record

## Follow-ups
