# WS-177 — A shared preview server configuration

- Status: Done (approved within WT-21; done on 2026-12-05)
- Work-item: [WI-177](../work-items/WI-177-shared-launch-config.md)
- Canonical docs:
  [0009 development environment](../canonical/0009-development-environment.md)
  sections 2.8 and 6; WT-21 decision 9; [WS-095](WS-095-worktree-test-isolation.md) (the
  end-to-end ports); [WS-154](WS-154-claude-setup.md) (the shared `.claude/` files)

## Approach

The Claude desktop app's preview pane starts a dev server from `.claude/launch.json`. Today
each checkout keeps its own untracked copy, and the main checkout's copy runs on port 3100,
the main checkout's end-to-end port (WS-095), whose `next start` then refuses to start, and
whose origin is not the example `APP_URL` (`http://localhost:3000`), so Better Auth refuses
the sign-in.

WT-21 decision 9: commit one configuration, `opanel-dev`, that runs
`corepack pnpm dev --port 3000` with `port: 3000` and `autoPort: false`. Corepack runs the
pnpm that `packageManager` pins, so no global pnpm is needed. It names no folder (no `cwd`,
no `--dir`): the app runs the command in the session's folder. No automatic port: when 3000
is taken the desktop app moves the preview to another port unless `autoPort` is `false`,
and the origin must stay the `APP_URL` origin.

A test in `pnpm test` reads the committed file and fails if it drifts: it must parse and
hold exactly that one configuration (with `autoPort: false`). Two further checks hold even
if that one is loosened: no fixed folder (a path of any kind, `cwd`, `--dir`, `--prefix`,
`-C`, a `worktrees` segment) and no end-to-end port (3100 and 3200, or 20000 to 21999, from
WS-095), as a number or inside a string; and no environment variables (where a secret
would go). Their helpers are tested on their own cases.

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
  a port that may move, an env block, a malformed file. Misses whether the desktop app
  honours the file, which the by-hand check covers.
- **By hand, recorded below and in doc 0009 section 6:** the preview pane in the main
  checkout and in a worktree session.

## Test plan (written first, in this order)

| #   | Level  | Test                                                                                                            | Covers criterion |
| --- | ------ | --------------------------------------------------------------------------------------------------------------- | ---------------- |
| 1   | unit   | `.claude/launch.json` holds exactly `opanel-dev`: `corepack pnpm dev --port 3000`, port 3000, `autoPort: false` | 1                |
| 2   | unit   | the file names no fixed folder (absolute path, `worktrees`, `cwd`, `--dir`), no `env`                           | 1, 2             |
| 3   | unit   | no number in the file is an end-to-end port (3100, 3200, 20000 to 21999)                                        | 2                |
| 4   | unit   | `.prettierignore` formats `.claude/launch.json` (WS-154 test 8)                                                 | 1                |
| 5   | manual | the preview in the main checkout opens the sign-in page on 3000; signing in works                               | 3                |
| 6   | manual | the preview in a worktree session: which folder it serves                                                       | 4                |
| 7   | manual | port 3000 taken: the preview does not move to another port                                                      | 1                |

## Risks and open questions

- Only one dev server can hold port 3000. Two sessions previewing at once collide; the
  second preview does not start (test 7). Out of scope (WT-21: two dev servers at once).
- The by-hand checks depend on the desktop app's behaviour today, which may change.

## Deviations

- **`autoPort: false`, where the brief said "no autoPort".** Test 7 showed that without the
  key the desktop app moves a preview whose port is taken to the next free one (3001) and
  rewrites `--port` to match, so the origin leaves `APP_URL`. WT-21 decision 9 says "No
  automatic port"; `autoPort: false` is how the file says it. Within the track's decision,
  so not asked; the text above is corrected. Commit `71c53cd` turned the check red first.
- **Test 5 ran in this worktree, not in the main checkout.** The main checkout keeps an
  untracked `.claude/launch.json` on port 3100 and serves a dev server from it, and this
  session does not edit the main checkout. The worktree ran the same file with a throwaway
  `.env.local` (`APP_URL=http://localhost:3000`, a generated secret, the `opanel_test`
  database), deleted afterwards. In the main checkout only the folder and its env files
  differ; the owner repeats test 5 there after the merge (Merge Danger in the PR).

## Implementation record

- **Reproduced first:** the main checkout's untracked file (port 3100) copied in fails
  tests 1 and 3 (`3100: expected true to be false`).
- **Red:** `c10e0c3`, 4 failing (the file missing, and WS-154 test 8 without the Prettier
  exception); then `71c53cd`, 1 failing (test 1).
- **Existing tests changed:** `scripts/agent-skills.test.ts`, "ignores the personal
  settings, and formats the shared ones" (WS-154 test 8): it also expects
  `!.claude/launch.json` in `.prettierignore`.
- **Quality gate** (Windows, one machine shared with other sessions' builds and tests):
  - `ef7c86b`: `pnpm check` passed; `pnpm test` 3613 passed, 1 failed (`docs-index`
    timed out at 12 s against 5 s; it passed alone).
  - `7b18481` (`main` taken in): `pnpm check` failed on Prettier for WS-177, edited during
    the run, fixed in `741128f`; `pnpm test` 44 failed, all timeouts or a dropped
    database connection, in files this change does not touch.
  - `741128f`: `pnpm check` passed; `pnpm test` 3606 passed, 8 failed, every one a 5 s
    timeout with the processor at 100%, a different set from the run before.
  - `pnpm test:e2e` not run: this change touches no app code, and the brief runs it only
    when no other worktree does. CI runs the whole gate on the pull request.
- **By hand, 2026-12-05, Claude desktop app on Windows, in this worktree:**
  - Test 6: with no env file, the preview ran `next dev --port 3000` in
    `.claude/worktrees/wizardly-bouman-c65e10` (pnpm prints the folder) and exited with
    "Invalid environment configuration: APP_URL, BETTER_AUTH_SECRET, DATABASE_URL
    required". It read the worktree's committed file: the main checkout's says 3100.
  - Test 5: with the throwaway `.env.local`, `/` led to first-run setup on
    `http://localhost:3000`; creating a test administrator signed in; signing out led to
    `/sign-in`; signing in again reached the home page.
  - Test 7: with a stand-in server on 3000, the preview without `autoPort` started on 3001
    (`next dev "--port" "3001"`); with `autoPort: false` nothing started, and the app named
    the process on port 3000.

## Follow-ups

From `/code-review` and the retrospective (run inline: the `retro` skill is user-invoked
only); none is in this item's scope:

1. **A flaky docs-index check (automated checks).** `scripts/docs-index.test.ts`, "lists
   every doc once, and every doc has a status of its own", timed out at 12 s against
   Vitest's 5 s default in the first full `pnpm test` here, on a loaded machine (lint took
   509 s), and passed alone. It reads every doc from disk; give it an explicit timeout, as
   other file-reading checks may need. Run, not only read.
2. **The main checkout's untracked `.claude/launch.json` (one-time).** It blocks the pull
   of this change until deleted; the pull request's Merge Danger says so. No change needed
   after that.
3. **A worktree previews only with env files.** Doc 0009 section 6 records it; WI-175's
   `.worktreeinclude` closes it. No new item.
