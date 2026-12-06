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
  seconds for the daemon; then goes on as before. If it still does not answer, the step
  fails and names the log. Everywhere else the existing messages stand.
- **corepack missing.** The pnpm step installs it with `npm install -g corepack` (shown),
  then goes on as before; if npm fails, the existing next step (`npm install -g corepack`,
  run by hand) stands. It never installs pnpm itself: every pnpm command of the command
  runs as `corepack pnpm`, which runs the version `packageManager` names; the bare `pnpm`
  it runs is `pnpm --version`, only to see whether the shim already is that version.

### 3. The setup script (decision 8)

Its text, in doc 0009 section 5 and `CONTRIBUTING.md`, identical in both (a test compares
them):

1. finds the checkout: `CLAUDE_PROJECT_DIR` when it holds `scripts/run-bootstrap.mjs`, else
   the current folder, else a search of the usual home folders; with none, it says so and
   ends (the hook then prepares everything);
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

## Implementation record

## Follow-ups
