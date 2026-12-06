# WS-176 — A cloud session is ready on its own

- Status: Approved (within WT-21)
- Work-item: [WI-176](../work-items/WI-176-cloud-session-ready.md)
- Canonical docs: [0009 development environment](../canonical/0009-development-environment.md)
  sections 2, 4 and 5; WT-21 decisions 7 and 8

## Approach

Three pieces on top of WS-174's `scripts/bootstrap.ts` and WS-175's
`scripts/session-start.ts`. The cloud facts below come from the Claude Code docs "Claude
Code on the web" and "Cloud environments" (code.claude.com, read 2026-12-06 for hard rule
13): Ubuntu 24.04; the setup script runs as root with Bash before Claude Code starts, its
files are cached for about seven days when it ends within about five minutes, running
processes are not; Docker (`docker`, `dockerd`, `docker compose`) is installed, and the docs
do not say that the daemon runs; Node.js 22, npm and a global pnpm are installed;
`CLAUDE_CODE_REMOTE=true` in a session; SessionStart hooks run on every session, resumed
ones included, and the docs' own example matches `startup|resume`; the default network
policy allows the npm registry and Docker Hub but not Playwright's browser hosts
(`cdn.playwright.dev`, `playwright.download.prss.microsoft.com`, the two that Playwright
1.63 downloads from). The docs say neither where the repository is cloned nor where the
setup script starts.

### 1. The hook in a cloud session (decision 7)

`decide` gains the cloud branch: with `CLAUDE_CODE_REMOTE=true` and a checkout found, the
hook runs the **plain** `node --run bootstrap` there, whatever the dependencies: every step
is idempotent, so the database is started and migrated, and anything the setup script did
not leave (dependencies, env files, the browser) is done too. Outside a checkout it does
nothing, as locally. The report's first line names the command it ran and why.

Because a cloud session's database process is not kept when its machine pauses and is
restored, the hook's matcher becomes `startup|resume` (decision 8: the hook "runs every
session"). Locally a resumed session costs the same two file checks as a new one.

### 2. The command's new choices (decision 8)

- **Docker's daemon in a cloud session.** The database step decides from three facts:
  whether the `docker` command answers, whether the daemon answers, and whether the session
  is remote. With the command but no daemon in a cloud session, it starts `dockerd`
  detached, its output in `opanel-dockerd.log` in the temporary folder, and waits up to 30
  seconds for the daemon; then goes on as before. If it still does not answer, that is a
  problem naming the log, like "Docker is not running": a failure, or a warning with
  `--if-needed` (deviation 2). Everywhere else the existing messages stand.
- **corepack missing.** The pnpm step installs it with `npm install -g corepack` (shown),
  then goes on as before; if npm fails, the existing next step (`npm install -g corepack`,
  run by hand) stands. It never installs pnpm itself: every pnpm command of the command
  runs as `corepack pnpm`, which runs the version `packageManager` names; the bare `pnpm`
  it runs is `pnpm --version`, only to see whether the shim already is that version.

### 3. The setup script (decision 8)

Its text, in doc 0009 section 5 and `CONTRIBUTING.md`, identical in both (a test compares
them):

1. finds the checkout: `CLAUDE_PROJECT_DIR` when it holds `scripts/run-bootstrap.mjs`, else
   the current folder when it does, else a search of the file system five folders deep
   (deviation 1); with none, it says so and ends (the hook then prepares everything);
2. runs `node --run bootstrap -- --skip-db`: pnpm, dependencies, env files, the browser;
3. starts `dockerd` if the daemon does not answer, and runs `docker compose pull db`, so
   the pinned image is in the cache;
4. always exits 0 (`|| true`): a failing setup script stops the session from starting, and
   the hook redoes whatever it left.

The environment's network access must also allow the two Playwright hosts, else the
browser download fails and `pnpm test:e2e` cannot run; the docs list both settings for the
owner.

## Files

| Path                                                        | Change                                           |
| ----------------------------------------------------------- | ------------------------------------------------ |
| `scripts/session-start.ts`, `scripts/session-start.test.ts` | modify: the cloud branch, the matcher, the setup |
| `scripts/bootstrap.ts`, `scripts/bootstrap.test.ts`         | modify: Docker's daemon, corepack with npm       |
| `.claude/settings.json`                                     | modify: matcher `startup\|resume`                |
| `docs/canonical/0009-development-environment.md`            | modify: sections 2, 4 and 5                      |
| `CONTRIBUTING.md`                                           | modify: cloud sessions                           |
| `CHANGELOG.md`                                              | modify                                           |
| `docs/work-items/WI-176-cloud-session-ready.md`, this spec  | modify: status                                   |

## Data model changes

None.

## API contract

None.

## Seams

- **The hook's decision** (`decide`, `hookReport`): cloud with and without dependencies,
  cloud outside a checkout, local unchanged; the report's line for each. Misses Claude
  Code running it in the cloud.
- **The command's decisions** (`dockerAction`, `pnpmAction` in `bootstrap.ts`): each
  combination of the facts. Miss real Docker, npm and corepack.
- **Committed text**: the hook's matcher; the setup script identical in doc 0009 and
  `CONTRIBUTING.md`, running the command with `--skip-db` and pulling the image, ending in
  success; `bootstrap.ts` runs bare `pnpm` only for `--version` and never installs pnpm.
- **By hand, by the owner's environment**: a cloud session on this branch runs the gate.

## Test plan (written first, in this order)

| #   | Level | Test                                                                                                        | Covers criterion  |
| --- | ----- | ----------------------------------------------------------------------------------------------------------- | ----------------- |
| 1   | unit  | `decide`: cloud runs the plain command with or without dependencies; outside a checkout nothing; local same | hook in the cloud |
| 2   | unit  | `hookReport`: the cloud line names `node --run bootstrap`; the local line unchanged                         | hook in the cloud |
| 3   | unit  | the committed hook matches `startup\|resume`                                                                | hook in the cloud |
| 4   | unit  | `dockerAction`: ready; no command; no daemon locally; no daemon in the cloud starts `dockerd`               | Docker's daemon   |
| 5   | unit  | `pnpmAction`: corepack missing installs it with npm; the shim's version; another version enables corepack   | corepack          |
| 6   | unit  | `bootstrap.ts` runs bare `pnpm` only with `--version`, and never `npm install -g pnpm`                      | corepack          |
| 7   | unit  | the setup script is the same in doc 0009 and `CONTRIBUTING.md`, runs `--skip-db`, pulls `db`, never fails   | setup script text |
| 8   | hand  | the hook script with `CLAUDE_CODE_REMOTE=true` in this worktree: plain command, database already done       | hook in the cloud |
| 9   | hand  | the owner's environment: a cloud session on this branch runs `pnpm check`, `pnpm test`, `pnpm test:e2e`     | no manual step    |

## Risks and open questions

- **The cloud proof needs the owner** (WI-176 notes): the setup script, the network hosts
  and a cloud session on this branch. Until then the cloud pieces are proved by parts
  (tests 1 to 8). The work-item stays open until test 9 is recorded here.
- **Unknowns the proof settles:** where the setup script starts and whether the clone is
  there yet (the script searches, then leaves it to the hook); whether hooks run as root,
  which `dockerd` needs; whether the cloud's Node.js 22 is 22.18 or later, which the
  `.ts` scripts need (the shims report an older one).
- `corepack enable pnpm` may fail beside the image's global pnpm; that is already a
  warning, and every command of the command still runs through `corepack pnpm`.

## Deviations

1. **The setup script searches the whole file system, five folders deep** (approach part
   3 said "a search of the usual home folders"). The docs name no clone folder, so a list
   of home folders would be a guess; the search starts at `/`, prunes `/proc`, `/sys`,
   `node_modules` and `.git`, and takes the first checkout it finds. It runs only when
   neither `CLAUDE_PROJECT_DIR` nor the current folder holds the checkout, in that order
   (found by `/code-review`: the first text tried the current folder only when
   `CLAUDE_PROJECT_DIR` was unset).
2. **A daemon that will not start is a problem like the others** (found by `/code-review`).
   The first text threw at once, so under `--if-needed` the env files were not copied; it
   now takes the same path as "Docker is not running": a failure for the plain command, a
   warning and `skipped` with `--if-needed`.

### Review answers (`/code-review` against `origin/main`, 2026-12-06)

Fixed in the review commit: the two deviations above; the log file's descriptor is closed
once `dockerd` has its own copy; the daemon is asked only when the `docker` command
exists; the Windows shim list is a module constant; doc 0009's pnpm row names the npm
install; long lines rewrapped. Answered, not changed:

- **Test 6 reads the source of `bootstrap.ts`** ("tests check behaviour through the public
  interface"). The rule is about what the command may run, which no pure decision shows;
  `scripts/*.test.ts` checks committed files this way already (WS-175 test 9, WS-174
  test 12). A refactor that renames `run` fails it loudly, not silently.
- **The daemon start is written twice** (`startDaemon`, and the setup script in bash). The
  setup script cannot import TypeScript before the dependencies exist; both use the same
  log file name, and the hook's copy is the one every session runs.
- **`CLAUDE_CODE_REMOTE === "true"` in two scripts.** Each is a separate entry point that
  runs before dependencies, and the check is one comparison; a shared module would be a
  third file for one line.
- **`hookReport`'s `session` defaults to `"local"`**, so WS-175's tests read as before.

## Implementation record

- **Reproduced first:** on `origin/main` (3ba9c1d) the hook did nothing when
  `CLAUDE_CODE_REMOTE=true` (`decide` returned `none`, WS-175 test 7 asserted it), the
  matcher was `startup` only, the command failed at once without corepack, and doc 0009
  section 5 had no setup script.
- **Red:** 20627b3. 13 failed: `bootstrap.test.ts` 6 (`dockerAction`, `pnpmAction` did not
  exist; test 6 found no npm install), `session-start.test.ts` 7 (the local decision's new
  `session`, the cloud branch, `bootstrapArgs`, the matcher, the setup script missing from
  both docs).
- **Existing tests changed:** `session-start.test.ts`, WS-175 test 7: "prepares a local
  checkout without dependencies" expects the decision's new `session: "local"`; "leaves a
  cloud session alone (WI-176 prepares it)" became "treats only CLAUDE_CODE_REMOTE=true as
  a cloud session", since WI-176 is that change. WS-175 test 9 expects the matcher
  `startup|resume` (decision 8).
- **By hand, test 8** (Windows 11, Node.js 24, shared container on 5433), at 98da416: the
  hook script fed `{"cwd": "<this worktree>", "source": "resume"}` with
  `CLAUDE_CODE_REMOTE=true` printed the cloud line, ran the plain command (pnpm, the
  dependencies, the database on 5433, both env files and the browser `already done`; the
  migrations `done`, drizzle reporting them up to date) and exited 0 in 25 s. The shared
  container's start time (2026-12-05 13:58:29 UTC) did not change. The setup script passes
  `bash -n`, and its `find` expression, run on a small tree, skipped `node_modules` and
  `.git` and found the checkout.
- **Quality gate** (on `origin/main` 3ba9c1d, which this branch starts from; three other
  sessions ran their own gates on the machine at the same time):
  - 98da416: `pnpm check` passed (typecheck, lint, format:check).
  - c93f74e (review fixes): `pnpm check` passed. `pnpm test`, run right after it: 184 of
    3793 failed, all but a handful "Test timed out in 5000ms" in UI and integration files
    this branch does not touch. Run again alone: 3774 of 3793 passed, the 19 failures again
    timeouts (14 files); those 14 files run together: 265 of 266 passed, and the one left,
    `interface-language.test.tsx` "takes up a language changed in another tab", passed
    alone (6 of 6). `scripts/` alone: 254 of 254. `pnpm test:e2e` (no other worktree's
    end-to-end port listening): 167 passed, 3 failed (two 30-second timeouts,
    `accessibility.spec.ts:798` and `links-flow.spec.ts:70`, and `search-flow.spec.ts:50`
    reading the URL before the sort reached it); the three alone: passed. This branch
    changes only `scripts/`, `.claude/settings.json` and docs, which no UI, integration or
    end-to-end test runs. CI runs the whole gate on the pull request.
  - 12c3f7a (`origin/main` e80d494 taken in, docs only: WT-23 and its items): `scripts/`
    254 of 254, `pnpm format:check` passed.
- **Statuses:** WI-176 and this work-spec stay `Approved` until test 9 is recorded; the
  last criterion needs the owner's environment.
- **Not run: test 9**, the owner's cloud environment (Risks).

## Follow-ups

- **Prove the cloud session (test 9).** The owner configures the environment as doc 0009
  section 5 says (network: Limited with package managers, plus `cdn.playwright.dev` and
  `playwright.download.prss.microsoft.com`; the setup script), starts a cloud session on
  this branch, and records here that `pnpm check`, `pnpm test` and `pnpm test:e2e` pass
  with no manual step, and the unknowns: where the setup script started, whether the
  hook ran as root, the cloud's Node.js version. WI-176 is `Done` only then.
- **The hook's report puts the command's stderr after its summary** (seen in test 8:
  "Migrations are up to date." after the "Ready" line). Cosmetic; interleaving stdout and
  stderr in order would fix it. (Run.)
- **The migrations step reported `done` when drizzle found nothing to apply** (test 8),
  so its count of applied migrations disagreed with the journal on the shared database;
  worth a look in WS-174's check. (Run, not diagnosed.)

Retro, written by hand (the repository's `retro` skill is not offered as a skill in this
session; its steps were followed). Proposals for the environment, most severe first:

- **Information access: the cloud facts the docs leave out.** Where the setup script
  starts, whether the repository is cloned by then, whether hooks run as root and which
  Node.js 22 the image has decided three choices here, and the Claude Code docs answer
  none. The first cloud session (follow-up 1) should print them (`pwd`, `id -u`,
  `node --version`, `echo $CLAUDE_PROJECT_DIR`) into doc 0009 section 5, so the next
  change to the setup script starts from facts.
- **Tool economy: shell heredocs that carry backslashes or exact text, again.** WS-175's
  retro proposed a line in `docs/agents/`; it was not written, and this session lost two
  calls the same way (a Python heredoc's escapes, then an assertion on indentation). The
  line belongs in `docs/agents/` now: edits with backslashes or multi-line exact matches
  go through the Edit or Write tools.
- **Automated checks: `docs-index` times out under a parallel run** (WS-177's first
  follow-up), seen again here in a `scripts/` run while `pnpm check` ran beside it, and
  passing alone. A longer timeout for that one test, or reading the docs once per file,
  would end the noise.
