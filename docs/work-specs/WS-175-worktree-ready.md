# WS-175 — A new worktree is ready on its own

- Status: Done (approved within WT-21; done on 2026-12-06)
- Work-item: [WI-175](../work-items/WI-175-worktree-ready.md)
- Canonical docs: [0009 development environment](../canonical/0009-development-environment.md)
  sections 2 and 4; WT-21 decisions 5 to 7

## Approach

Three pieces, each on top of WS-174's `scripts/bootstrap.ts`.

### 1. Env files reach a new worktree (decision 5)

A committed `.worktreeinclude` (gitignore syntax) lists `.env` and `.env.test.local`. Claude
Code copies into every worktree it creates the files that match it **and** are ignored by
git (Claude Code docs, "Worktrees", read 2026-12-06 for hard rule 13); `.gitignore`'s
`.env*` ignores both.

A worktree made by hand gets them from the command. The dev-env and test-env steps of
`node --run bootstrap` first look for a main checkout: when the checkout's `.git` is a
file `gitdir: <dir>` and `<dir>/commondir` exists, the checkout is a linked worktree and
its main checkout is the folder that holds the common `.git` directory. A missing env
file is then copied from the main checkout when it exists there (status `done`, detail
`copied from the main checkout`), and generated as before only when it does not. A copied
file is checked against the port like any existing one, so a mismatch is a warning, never
a change. The copy never overwrites (`COPYFILE_EXCL`).

### 2. `--if-needed` (decision 6)

A new option of the command, for the session-start hook:

- **dependencies** are installed only when `node_modules/.pnpm/lock.yaml` is missing (the
  plain command also reinstalls when it differs from the lockfile);
- **database**: a running container is left alone, a stopped one is started with
  `docker start`, and with no container Compose creates one on the **recorded port**: the
  `OPANEL_DB_PORT` of the checkout's `.env`, else the port of its `DATABASE_URL`, else the
  main checkout's `.env` read the same way; only when nothing is recorded does the port
  follow decision 4. It never recreates the container. Docker missing or not running is a
  warning and the step is `skipped`, so the env files are still copied: a hook must not
  stop at the database;
- **migrations** and **browser** are `skipped`: the track gives `--if-needed` only the two
  jobs above, a session start must not change the shared development database's schema
  under the other worktrees, and the browser is a large download Playwright keeps per
  user anyway. The summary shows them as `skipped`, and the plain command does them.

### 3. The session-start hook (decision 7)

`.claude/settings.json` gains a `SessionStart` hook, matcher `startup`, that runs
`node ${CLAUDE_PROJECT_DIR}/scripts/run-session-start.mjs` in exec form (`node` is a real
executable on Windows too, so no shell decides how the path is quoted), with a timeout of
600 seconds for a first install. Like `run-bootstrap.mjs`, the shim checks the Node.js
version and calls `main` of `scripts/session-start.ts`, which uses only Node.js built-ins and
erasable TypeScript, like `bootstrap.ts`, because it runs before dependencies exist.

`scripts/session-start.ts` has a pure, exported `decide` and an effectful `main`:

1. Reads the hook's JSON from stdin; its `cwd` is the session's folder (it follows the
   session into its worktree, while `CLAUDE_PROJECT_DIR` may name the main checkout).
   With no stdin, `process.cwd()`.
2. In a cloud session (`CLAUDE_CODE_REMOTE=true`) it does nothing yet: WI-176 adds the
   cloud branch to this same script.
3. Finds the checkout: the nearest folder upwards from `cwd` with
   `scripts/run-bootstrap.mjs`. None: nothing to do.
4. Dependencies present (`node_modules/.pnpm/lock.yaml` exists): returns at once, no
   output. This is the common case and costs two file checks.
5. Otherwise runs `node --run bootstrap -- --if-needed` in that checkout, captures its
   output, and prints only the summary (from `Bootstrap summary:`) plus one line on what
   the hook did. A SessionStart hook's stdout reaches the session as context, so the agent
   reads what happened and the next step of a failure. It always exits 0: a hook that
   fails shows the user a notice and the agent nothing.

`AGENTS.md` section 5 gains two sentences: a new worktree prepares itself at its first
session, and by hand it is `node --run bootstrap`. Doc 0009 section 4 describes the three
pieces.

## Files

| Path                                                        | Change                                      |
| ----------------------------------------------------------- | ------------------------------------------- |
| `.worktreeinclude`                                          | create: `.env`, `.env.test.local`           |
| `scripts/bootstrap.ts`, `scripts/bootstrap.test.ts`         | modify: worktree copy, `--if-needed`        |
| `scripts/run-session-start.mjs`                             | create: Node.js check, then the `.ts`       |
| `scripts/session-start.ts`, `scripts/session-start.test.ts` | create: the hook's script and its decisions |
| `.claude/settings.json`                                     | modify: the `SessionStart` hook             |
| `scripts/agent-skills.ts`                                   | modify: the settings schema reads the hooks |
| `AGENTS.md`                                                 | modify: section 5, two sentences            |
| `docs/canonical/0009-development-environment.md`            | modify: section 4                           |
| `CONTRIBUTING.md`                                           | modify: worktrees line                      |
| `CHANGELOG.md`                                              | modify                                      |
| `docs/work-items/WI-175-worktree-ready.md`, this work-spec  | modify: status                              |

## Data model changes

None.

## API contract

None.

## Seams

- **The command's decisions** (`scripts/bootstrap.ts` exports), with plain inputs: the
  main checkout of a worktree from the text of `.git` and `commondir`, the recorded port
  from an env file, the port with a recorded one, the steps and options with
  `--if-needed`, whether dependencies count as installed. Catch the logic. Miss Git's and
  Docker's real behaviour.
- **The hook's decision** (`decide` in `scripts/session-start.ts`): cloud or local, the
  checkout found or not, dependencies present or not; and the summary it prints from the
  command's output. Misses Claude Code running the hook.
- **Committed files**, read from disk: `.worktreeinclude` lists the two files and both
  are ignored by `.gitignore`; `.claude/settings.json` has exactly one `SessionStart`
  command hook that runs the script; the WS-154 checks still pass.
- **By hand**: a fresh `git worktree add` of this branch given the main checkout's env
  files as the desktop app would, prepared by the hook script fed a session's JSON; and a
  second one with no env files, prepared by the command.

## Test plan (written first, in this order)

| #   | Level | Test                                                                                                                                                   | Covers criterion |
| --- | ----- | ------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------- |
| 1   | unit  | `.worktreeinclude` lists `.env` and `.env.test.local`, and `.gitignore` ignores both                                                                   | include file     |
| 2   | unit  | main checkout: `.git` dir gives none; `gitdir:` with `commondir` gives the main folder; no `commondir`                                                 | copy             |
| 3   | unit  | env source: copy from main when it has the file; generate when not; keep an existing file                                                              | copy             |
| 4   | unit  | `--if-needed` parsed; steps: migrations and browser skipped; with `--skip-db` too                                                                      | `--if-needed`    |
| 5   | unit  | dependencies installed: lock missing, equal, different, with and without `--if-needed`                                                                 | `--if-needed`    |
| 6   | unit  | recorded port: `OPANEL_DB_PORT`, else `DATABASE_URL`'s port, else none; port choice prefers the container, then the recorded port                      | `--if-needed`    |
| 7   | unit  | hook decision: cloud does nothing; no checkout nothing; dependencies present nothing; else run                                                         | hook             |
| 8   | unit  | hook output: the summary only, from the command's output; a line when no summary                                                                       | hook             |
| 9   | unit  | `.claude/settings.json`: one `SessionStart` `startup` command hook running `scripts/run-session-start.mjs`                                             | hook, WS-154     |
| 10  | hand  | fresh worktree, env files copied as `.worktreeinclude` says, no `node_modules`: the hook script with a session's JSON prepares it; `pnpm check` passes | new worktree     |
| 11  | hand  | the hook script again: returns at once, prints nothing                                                                                                 | hook             |
| 12  | hand  | `git worktree add` in a scratch folder, `node --run bootstrap -- --skip-browsers`: `.env` copied                                                       | copy             |

## Risks and open questions

- **A new desktop worktree session is proved by parts.** The real path needs this branch on
  `main`: the desktop app makes a worktree from the main checkout, whose
  `.claude/settings.json` and `.worktreeinclude` do not have the change until the merge.
  Test 10 runs the same script with the same JSON in a fresh worktree; the first
  new worktree after the merge confirms it (follow-up).
- Node.js 22.0 to 22.17 cannot run the `.ts` hook; the hook then fails with a notice and
  the session goes on. `.nvmrc` installs a newer 22.
- `${CLAUDE_PROJECT_DIR}` in `args` is expanded by Claude Code (the hooks page's own
  example does this for a PowerShell script); test 10 runs the script by its path.

## Deviations

1. **A shim runs the hook** (found by `/code-review`). The plan ran `session-start.ts`
   directly, with an entry guard comparing `import.meta.url` with `process.argv[1]`. On
   Windows a lowercase drive letter, a short 8.3 name or a junction in the path makes them
   differ, and the hook would then do nothing, silently. `scripts/run-session-start.mjs`
   always calls `main`, and reports an old Node.js in the session's context. Its name
   differs from the module's (WS-174's lesson).
2. **The command is stopped after 540 seconds** (found by `/code-review`), before Claude
   Code stops the hook at 600, so the session reads that it did not finish.
3. **One `prepareEnvFile`** serves both env-file steps (found by `/code-review`), so
   `envSource` decides keep, copy or generate in one place.

## Implementation record

- **Reproduced first:** this very worktree, made by the desktop app on 2026-12-06 before the
  change, had no `node_modules`, no `.env` and no `.env.test.local`; the main checkout had a
  `.env`. Nothing prepared it: the session installed by hand.
- **Red:** bfa47aa. `bootstrap.test.ts`: 14 failed (2 existing tests, whose expected
  options gained `ifNeeded`, and 12 new); `session-start.test.ts`: the module did not exist.
- **Existing tests changed:** `bootstrap.test.ts`, WS-174 test 2 ("no option prepares
  everything", "reads --skip-db, --skip-browsers and --help"): the parsed options gained
  `ifNeeded: false`; WS-174 test 3 builds its options from one `NONE` constant. Same
  assertions otherwise.
- **By hand (tests 10 to 12), Windows 11, Node.js 24, Docker, shared container on 5433:**
  - Test 10, at f23a030 and again at 716cb09 through the shim, by a lowercase-drive path:
    a `git worktree add` of the branch in a scratch folder, given the main checkout's
    `.env` as `.worktreeinclude` would, no `node_modules`. The hook script fed
    `{"cwd": "<worktree>"}` installed the dependencies, found the database
    `already done, port 5433`, kept `.env`, wrote `.env.test.local` on 5433, skipped the
    migrations and the browser, and printed only the summary (82 s, exit 0). Then
    `pnpm check` passed there: typecheck, lint, format:check.
  - Test 11: the script again in that worktree: no output, exit 0, 0.4 s.
  - Test 12: a second scratch worktree with no env files: `node --run bootstrap --
--skip-browsers` reported `.env copied from the main checkout`, wrote
    `.env.test.local` on 5433, found 30 of 30 migrations applied.
  - The shared container's start time (2026-12-05 13:58:29 UTC) did not change across all
    runs. The main checkout's `.env` predates WI-174, so every run warned that it has no
    `OPANEL_DB_PORT` (WS-174 follow-up 1).
  - This worktree was then prepared by `node --run bootstrap` alone (`.env` copied).
- **Quality gate:**
  - f23a030: lint, typecheck and the four changed test files passed; `pnpm test`'s
    `scripts` project had one failure, `docs-index` "lists every doc once" timing out at
    8.5 s, which passed alone (WS-177's first follow-up). The full run was stopped to
    apply the review fixes.
  - e831453 (review fixes, on `origin/main` 3fe9a2d, which this branch starts from):
    `pnpm check` passed; `pnpm test` 3737 of 3737 passed; `pnpm test:e2e` 169 of 169
    passed, run when no end-to-end port of another worktree was listening.
- **Not tried:** a new desktop-app worktree session with the hook, which needs this branch
  on `main` (Risks).

## Follow-ups

- **Confirm the hook in a real new desktop worktree.** After the merge, the first worktree
  session the desktop app creates should start with `.env` and `.env.test.local` and the
  hook's summary in its context; record it in doc 0009 section 4. (Not run: needs `main`.)
- **The shared settings still allow `Bash(docker compose up -d)`** (WS-154). That is the
  command that recreated the shared container on 2026-12-05 when run from another
  checkout. Replace the allowance with `Bash(node --run bootstrap)` and
  `Bash(node --run bootstrap *)`? WS-154 decided the list, so it is the owner's call.
  (Read, not run.) This item's `AGENTS.md` line already points at the command instead.
- **The main checkout's `.env` has no `OPANEL_DB_PORT`** (it predates WI-174), so every
  worktree that copies it warns. Adding `OPANEL_DB_PORT=5433` there by hand ends that; the
  question of reading the port from `DATABASE_URL` is WS-174's first follow-up. (Run: the
  warning showed in every by-hand test.)

Retro, written by hand (the repository's `retro` skill is not offered as a skill in this
session; its steps were followed). Proposals for the environment, most severe first:

- **Automated checks: entry guards on Windows.** `import.meta.url ===
pathToFileURL(process.argv[1]).href` decides whether a script runs; on Windows a
  lowercase drive, an 8.3 name or a junction makes it false and the script does nothing,
  silently. `/code-review` caught it here, for a script a tool launches. A
  `scripts/*.test.ts` check could require every script that a hook or `package.json` runs
  to be either a `.mjs` shim or to call `main` unconditionally.
- **Information access: is an end-to-end run active?** The coordinator's rule is to wait
  for other worktrees' Playwright runs, but listing processes was refused by the
  permission classifier. Listening ports (3100, 3200, 20000 to 21999) answered instead. A
  `node --run e2e:busy` script, or a line in CONTRIBUTING "One full gate at a time"
  naming the ports to check, would make the rule cheap to follow.
- **Tool economy: backslashes through Git Bash.** Six calls went to repairing a `\r?\n`
  that a Python heredoc turned into a carriage return inside a TypeScript regex. Edits
  with backslashes belong in the Edit or Write tools, not shell scripts; a line in the
  agents' notes (`docs/agents/`) would save the next session the loop.
