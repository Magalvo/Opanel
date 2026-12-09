# Contributing to Symdeck

Thank you for helping. This page is a summary; the rules themselves live in
[AGENTS.md](AGENTS.md), which applies equally to people and to AI contributors. If this
page and `AGENTS.md` ever disagree, `AGENTS.md` wins — and please report the mismatch.

Setup is one command, `node --run bootstrap`, described in the
[README](README.md#getting-started) and in [Local database](#local-database), which also
lists the manual steps it takes.

## How a change happens

Symdeck is spec-driven. Nothing is implemented until its plan has been written down and
approved by the project owner. The full description is in `AGENTS.md`, section 4.

1. **Read** `AGENTS.md`, the index in [docs/README.md](docs/README.md), and the canonical
   docs in [docs/canonical/](docs/canonical/) that relate to your change.
2. **Plan it.** A feature is a work-track ([template](docs/work-tracks/_TEMPLATE.md)), the
   spec, split into work-items ([template](docs/work-items/_TEMPLATE.md)): vertical slices
   that each fit one session. A small change is one work-item with its work-spec
   ([template](docs/work-specs/_TEMPLATE.md)). Each doc gets its number reserved on `main`
   by an index pull request before its branch starts (`AGENTS.md` section 4). If you are not
   the owner or the coordinator, propose it in an issue or a pull request, and the owner
   reserves its number.
3. **Wait for approval.** The owner approves a work-track together with its work-items, or
   a small change's work-spec. An item of an approved track gets its work-spec written
   before any code, and goes back to the owner when it needs what the track did not decide.
4. **Implement with TDD** (below), at the seams the plan agreed. Do not widen the scope.
5. **Review** the change on two axes, against `CODING_STANDARDS.md` and against its plan,
   before the pull request.
6. **Update the docs**: the `Status:` lines of the work-item and work-spec, and any
   canonical doc whose content your change affects. A branch never edits the index,
   `docs/README.md`: it changes only by index commits, each in a pull request of its own
   (`AGENTS.md` section 4).

## Test-driven development

For every change, in this order:

1. **Red** — write a test that fails for the right reason, and watch it fail.
2. **Green** — write the minimum code that makes it pass.
3. **Refactor** — tidy up with every test still passing.

There are three levels of test:

| Level       | Tool       | Where                                    | Notes                                          |
| ----------- | ---------- | ---------------------------------------- | ---------------------------------------------- |
| Unit        | Vitest     | `*.test.ts(x)` next to the code          | Pure logic, schemas, components.               |
| Integration | Vitest     | `*.integration.test.ts` next to the code | Runs against a real PostgreSQL. Never mocked.  |
| End-to-end  | Playwright | [tests/e2e/](tests/e2e/)                 | Drives the production build in a real browser. |

Unit tests run in two Vitest projects (WS-097): `unit` runs the `.ts` files in Node, and
`ui` runs the `.tsx` files under jsdom, a browser-like environment. A `.ts` test that needs
the DOM is listed in `DOM_TEST_FILES` in `vitest.config.ts`. `pnpm test:unit` runs both.

`node --run bootstrap` installs the end-to-end browser. By hand:

```bash
pnpm exec playwright install chromium
```

## Local database

`node --run bootstrap` prepares a checkout (doc
[0009](docs/canonical/0009-development-environment.md) section 3). Its steps, which you can
also take by hand:

1. `corepack enable pnpm`, for the pnpm that `packageManager` names.
2. `pnpm install --frozen-lockfile`.
3. PostgreSQL: `docker compose up -d --wait` on the chosen port, or `docker start` for an
   existing, stopped container. An existing container is never recreated.
4. `.env`: `.env.example` with a random `BETTER_AUTH_SECRET`, the port as `OPANEL_DB_PORT`
   and in `DATABASE_URL`.
5. `.env.test.local`: `DATABASE_URL` and `E2E_DATABASE_URL` on the port.
6. `pnpm db:migrate`.
7. `pnpm exec playwright install chromium`.

`--skip-db` leaves out steps 3 and 6, `--skip-browsers` step 7. An existing env file is
never changed: when it lacks the port or names another one, the summary says which line to
change.

`docker compose up -d` starts one PostgreSQL server, the Compose project `opanel-dev`, its
data in the volume `opanel-dev_db-data`. The example production install is the project
`opanel` (`compose.production.yaml`), so the two never share data on one host (WS-152). The
server holds three databases:

| Database          | Used by           | Notes                                |
| ----------------- | ----------------- | ------------------------------------ |
| `opanel`          | `pnpm dev`        | Your development data.               |
| `opanel_test`     | Integration tests | The template of the workers' copies. |
| `opanel_e2e_test` | End-to-end tests  | The database of the app under test.  |

Integration test files run in parallel on 4 workers (WS-097). Each run migrates
`opanel_test`, then each worker copies it to a database of its own, `opanel_w1_test` to
`opanel_w4_test`, emptied before every test and dropped at the end of the run. These
copies skip waiting for the disk on commit (`synchronous_commit = off`): a crash may lose
their last commits, which no test needs. Emptying them turns off triggers for a moment,
which needs a superuser: the `opanel` user of `compose.yaml` is one.

The test harnesses refuse to run against any database whose name does not end in `_test`,
so tests cannot erase development data. They create their database when it is missing and
migrate it, so a new name never needs `docker compose down -v`.

**A new worktree** shares the main checkout's env files. Claude Code copies them into the
worktrees it creates (`.worktreeinclude`), and the first session there installs the
dependencies and starts the database if it is down (a session-start hook running
`node --run bootstrap -- --if-needed`). In a worktree made with `git worktree add`, run
`node --run bootstrap`: it copies the env files from the main checkout. See doc
[0009](docs/canonical/0009-development-environment.md) section 4.

**A Claude Code cloud session** prepares itself too. The environment's setup script, which
is cached, installs everything but the database; the same session-start hook, in every
cloud session, runs `node --run bootstrap`, which starts Docker's daemon if needed, starts
PostgreSQL through Compose and migrates. To configure the environment at claude.ai/code,
choose Limited network access with "Allow package managers", add the allowed domains
`cdn.playwright.dev` and `playwright.download.prss.microsoft.com` (the end-to-end browser),
and paste this setup script (doc
[0009](docs/canonical/0009-development-environment.md) section 5 explains it):

<!-- cloud-setup-script -->

```bash
#!/bin/bash
# Symdeck: Claude Code cloud environment setup (doc 0009 section 5). Its files are cached;
# the session-start hook starts and migrates the database in every session.
repo=""
for folder in "${CLAUDE_PROJECT_DIR:-}" "$PWD"; do
  if [ -n "$folder" ] && [ -f "$folder/scripts/run-bootstrap.mjs" ]; then
    repo="$folder"
    break
  fi
done
if [ -z "$repo" ]; then
  marker=$(find / -maxdepth 5 \( -path /proc -o -path /sys -o -name node_modules -o -name .git \) -prune -o -path '*/scripts/run-bootstrap.mjs' -print -quit 2>/dev/null)
  repo="${marker%/scripts/run-bootstrap.mjs}"
fi
if [ -z "$repo" ]; then
  echo "Symdeck checkout not found: the session-start hook prepares it."
  exit 0
fi
cd "$repo" || exit 0
node --run bootstrap -- --skip-db || true
if ! docker info >/dev/null 2>&1; then
  (dockerd >/tmp/opanel-dockerd.log 2>&1 &)
  for _ in $(seq 30); do docker info >/dev/null 2>&1 && break; sleep 1; done
fi
docker compose pull db || true
exit 0
```

**Several worktrees at once** (WS-095). Each linked Git worktree (`git worktree add`) gets
its own test databases and end-to-end ports, so several worktrees can run `pnpm test` and
`pnpm test:e2e` at the same time. The main checkout and CI have no ID and use the names and
ports above.

- **The ID** is the first 8 hex characters of the SHA-256 of the worktree's path, for
  example `3f9a07c2`. Set `OPANEL_WORKTREE` (1 to 16 lower-case letters or digits) to
  choose it, in any checkout. Moving the worktree's folder changes the ID.
- **The databases** get the ID before their suffix: `opanel_3f9a07c2_test` and
  `opanel_3f9a07c2_e2e_test`. This applies to the names in `DATABASE_URL` and
  `E2E_DATABASE_URL` too, when you set them. The integration workers' copies follow:
  `opanel_3f9a07c2_w1_test`.
- **The ports**: the app's end-to-end run uses 20000 to 20999 and the PostHog add-on's
  21000 to 21999, from the ID (3100 and 3200 without one). `E2E_PORT` and
  `OPANEL_ADDON_E2E_PORT` choose them. Two worktrees share a port about once in a
  thousand pairs; a run whose port is already in use stops at once and names the variable
  to set.
- **Dropping them.** `pnpm test:db:drop` drops this checkout's two test databases, and
  any worker copies a stopped run left behind.
  `pnpm test:db:drop --stale` lists the databases of worktrees that no longer exist (any
  `opanel_<id>_test` or `opanel_<id>_e2e_test` whose ID is not one of
  `git worktree list`), and `pnpm test:db:drop --stale --yes` drops them; run it from any
  checkout after removing worktrees. A database in use is kept.
- Running at the same time is possible, not always wise: see
  [Several contributors at once](#several-contributors-at-once).

**Port 5432 already in use?** `node --run bootstrap` uses the port of the existing
`opanel-dev` database container; else 5432 when free; else the next free port. It records the port as
`OPANEL_DB_PORT` and in `DATABASE_URL` in `.env`, which Compose reads, so a bare
`docker compose up -d` keeps it, and in `DATABASE_URL` and `E2E_DATABASE_URL` in
`.env.test.local`, which the integration and end-to-end tests load before `.env.test`. A
variable set in the shell still wins. By hand: set `OPANEL_DB_PORT` in `.env`, the same
port in its `DATABASE_URL`, and write `.env.test.local` with the two test URLs.

**Start again from an empty server** (this deletes all local data):

```bash
docker compose down -v
docker compose up -d
```

### Development data from before WI-152

Until WI-152, `compose.yaml` was the project `opanel`, like the example install, and kept
its data in the volume `opanel_db-data`. A machine that ran it then still has that volume:
`docker volume ls` lists it, and `docker compose up -d` now either fails because the old
container, `opanel-db-1`, holds the port, or starts an empty database. Nothing is lost
until you remove the old volume.

**If this machine also runs the example install** (`compose.production.yaml`),
`opanel_db-data` may be that install's data: stop here, and touch neither its container
nor its volume.

To keep your data, stop and remove the old container (`down` without `-v` keeps its
volume), create the new project's volume without starting it, copy the stopped server's
files across with the same PostgreSQL image, start the new project, check your data, and
only then remove the old volume:

```bash
docker compose -p opanel -f compose.yaml down
docker compose create db
docker run --rm -v opanel_db-data:/from:ro -v opanel-dev_db-data:/to postgres:18-alpine sh -c 'cp -a /from/. /to/'
docker compose up -d --wait
docker compose exec -T db psql -U opanel -d opanel -c 'select count(*) from tasks'
docker volume rm opanel_db-data
```

Set `OPANEL_DB_PORT` for these commands too if you use another port. To drop the old
data instead, run `docker compose -p opanel -f compose.yaml down -v`, then
`docker compose up -d` and `pnpm db:migrate`; the tests create their own databases.

A worktree on a branch that has not taken in WI-152 still says `name: opanel`, and its
`docker compose up -d` starts the old project again. Take in `main` first.

## Database roles and migrations

The app connects as `opanel_app`, a role with only the rights it needs; migrations connect
as the schema owner (`MIGRATION_DATABASE_URL`, else `DATABASE_URL`; WS-063). Default
privileges give `opanel_app` `SELECT`, `INSERT`, `UPDATE` and `DELETE` on every table a
migration creates, so a new table needs no grant. A migration that creates an append-only
table (one with an `*_append_only` trigger) also runs
`REVOKE UPDATE, DELETE ON <table> FROM opanel_app`. The test
`src/server/db/runtime-role.integration.test.ts` fails if either is missing.

## Quality gate

All five must pass before a change is accepted. CI runs the same five on every pull
request, on a clean machine.

```bash
pnpm check        # the first three below, in parallel
pnpm test
pnpm test:e2e
```

`pnpm check` runs `pnpm typecheck`, `pnpm lint` and `pnpm format:check` at the same time
and prints each one's output as a block when it finishes, then the ones that failed
(WS-103). Each can still be run alone. On a machine already busy with other worktrees'
runs, running the three one after another may be faster.

`pnpm typecheck` first generates the route types (`next typegen`), so a link to a route
that does not exist fails it even on a fresh clone. The production build that
`pnpm test:e2e` runs skips Next.js's own type check, since the gate has just run it;
`pnpm build` keeps it. `pnpm format:check` keeps a cache of the files it has checked, by
content, in `node_modules/.cache/prettier`.

In CI the static checks, `pnpm test` and `pnpm test:e2e` run as three parallel jobs, and
the "Quality gate" job passes only when all three did.

The toolchain of reference is the one CI runs: Node.js from `.nvmrc` and the pnpm of
`packageManager` in `package.json`. `corepack enable` gives you that pnpm; any other pnpm
version stops with a message naming both versions (WS-060). CI also runs the format check
on Windows.

Every text file is LF, in the repository and in every checkout (`.gitattributes`). A clone
made before that file existed (2026-11-18) still has CRLF files on Windows, and
`pnpm format:check` fails on them. Check them out again once, with a clean working tree:

```bash
git rm -r --cached --quiet . && git reset --hard --quiet
```

End-to-end tests run in parallel against one shared database, so a test must not change
state that other tests rely on, such as deactivating Admins it did not create. A test that
has to (today only `tests/e2e/last-admin.spec.ts`) goes in the `exclusive` project of
`playwright.config.ts`, which runs alone before the others (WS-052).

Locally the end-to-end suite uses at most 4 workers (CI uses Playwright's default). More
can be asked for with `pnpm test:e2e --workers=8`, at the cost of timeouts on a busy
machine (WS-054).

**One test run at a time per clone** (WS-203). `pnpm test:e2e` and the Vitest integration
project (in `pnpm test` and `pnpm test:integration`, filtered runs included) take a lock,
`symdeck-test.lock` in the clone's common git directory, which all its worktrees share.
While another worktree's run holds it, a run prints the holder's PID, worktree, command and
start time, waits, and starts on its own when the lock is released. A lock whose process is
no longer running is taken over at once, and the run says so. In CI (`CI` set) there is no
lock. `SYMDECK_TEST_LOCK=off` skips it, for a contributor who chooses to run in parallel;
it also gets past a lock whose PID Windows has given to another process.

Do not weaken a check to make it pass: no `any`, no skipped or deleted tests, no
`eslint-disable` without a reason. The complete list is in `AGENTS.md`, section 6.

## Dependency advisories

The `Dependency audit` workflow (`.github/workflows/audit.yml`) runs `pnpm audit --prod`
weekly and on every change to the dependencies. When it fails:

1. Look at the advisory's path (`pnpm why <package>`) and whether Symdeck can reach the
   vulnerable code at all.
2. Prefer upgrading the package that brings it in.
3. If no upgrade exists, add a scoped override (`"parent>package"`) to the `overrides` of
   `pnpm-workspace.yaml`, with a comment naming the advisory and the work-spec that
   decided it (as WS-053 did for esbuild).
4. Never ignore an advisory wholesale, and never override a package everywhere when one
   path is enough. An advisory with no fix published and no path Symdeck runs in production
   may be ignored by its id in `auditConfig.ignoreGhsas` of `pnpm-workspace.yaml`, decided
   in a work-spec and with a comment naming it. The audit workflow fails as soon as such
   an advisory has a fix (WS-061).

## Image pins

Every image the example install pulls (`docker/production/services.yaml`) and the base of
the `Dockerfile` is named `repository:tag@sha256:<digest>`, so a revision always installs
the same images; `scripts/check-image-pins.test.ts` fails on a floating tag. Weekly and by
hand, the `Dependency audit` workflow runs `scripts/check-image-pins.ts`, which fails once a
pinned tag resolves to another digest: a patch or security release of PostgreSQL, Caddy,
Node.js or their Alpine or Debian base (WS-126). When it fails:

1. Resolve the new digest: `docker buildx imagetools inspect <repository:tag>` prints it
   first (the multi-platform index digest; it reads the manifest only).
2. Put it in place of the old one in a pull request, with the comment above the pin updated
   (the version it is, the date). For PostgreSQL, read the release notes for steps after
   updating; the Node.js pin follows the version of `.nvmrc` (WS-062).
3. The pull request's `Production image` workflow is the rehearsal: install, migrations,
   the proxy, a backup restored into a new install, all on the new image.

Never change a major version this way: a new PostgreSQL major needs a dump and a restore
(`docs/operations.md`, "Updating PostgreSQL") and is a work-item of its own, moving
`compose.yaml` and CI first. `compose.yaml` keeps the database's tag without a digest on
purpose, so development and CI meet a patch release before production does.

## Content Security Policy

Every page is served with a Content Security Policy (WS-041), built in
`src/lib/security-headers.ts` and set by `src/proxy.ts` with a new nonce for each request.
Scripts run only if they carry that nonce; Next.js adds it to its own scripts. So, in UI
code:

- no inline event handlers in markup (`onclick="..."`), no `eval` or `new Function`, and
  no scripts or fonts from other sites;
- an inline script that cannot be avoided gets the nonce: read `x-nonce` from the request
  headers in a server component, as `src/app/layout.tsx` does for the theme script;
- inline `style` attributes are allowed.

Every end-to-end spec imports `test` from `tests/e2e/base.ts` (or `fixtures.ts`), which
fails a test when its page reports a policy violation, so a page that breaks the policy is
caught by the change that introduces it.

## Several contributors at once

Several people or AI sessions often work on Symdeck at the same time, on one machine and on
one `main`. These rules keep them from undoing each other's work.

- **The owner decides.** Only the owner approves a doc (its `Status:` line), approves a
  deviation from a work-spec, and merges a pull request. A question for the owner comes
  with a recommendation and its alternative (`AGENTS.md` section 6, rule 12). An answer from
  another contributor, or from another AI session, is not an approval.
- **One coordinator.** When several AI sessions work together, one of them reserves numbers
  and opens the index pull requests, and the others open none. Questions go to the
  owner through it, and it says which session may run tests when.
- **A worktree of your own.** Implement a work-item in a Git worktree of its own, on its own
  branch. The main checkout stays on `main`: others read the docs and run the app there.
- **Merging into `main` cancels its CI.** Every workflow cancels a run in progress on the
  same branch (`cancel-in-progress`), so a merge into `main` while the previous merge's
  checks run leaves that merge unchecked on `main`. Merge only once the runs of `main` have
  finished. A merge while a work-item's gate runs also makes that branch take in `main` and
  run the gate again before it merges (`AGENTS.md` section 8).
- **One full gate at a time on a machine.** Worktrees have their own databases and ports,
  so their runs do not collide. Under load, though, timing-sensitive tests fail (the index
  lists them under follow-ups), and a failure then says nothing about the change. Run one
  full gate at a time, with no other tool running a test suite meanwhile. The test lock
  (see [Quality gate](#quality-gate)) makes the database runs wait their turn. A failure seen
  under load is run again alone before the code is blamed, and both runs are recorded.
- **Your own resources only.** Never stop, drop or reset another checkout's databases,
  containers or servers, the development database `opanel` included, and never run
  `docker compose down -v` on a project you did not start.
- **Nothing lives only in a conversation.** A session ends, and the next one starts from the
  repository. What was decided goes in the doc it belongs to; what was done and run goes in
  the work-spec's implementation record ([template](docs/work-specs/_TEMPLATE.md)); what
  was found and left goes in its follow-ups and the index.

## Commits and pull requests

- Use [Conventional Commits](https://www.conventionalcommits.org/) and reference the
  work-item, for example `feat(triage): add bug report endpoint (WI-012)`.
- One work-item per branch and pull request. Keep unrelated changes out.
- **Add your line to `CHANGELOG.md`**, under "Unreleased", in the heading it belongs to
  (Added, Changed, Fixed or Security), naming the work-item, for example
  `- Agents can apply labels (WI-160).` Say it for the person who runs or uses Symdeck, not
  how it was built. A step an operator must take before upgrading goes under "Before you
  upgrade". Docs-only changes, index commits and test fixes add no line. `pnpm test` checks
  the file's structure (canonical doc 0007 section 5).
- `main` is always green.

### How a change reaches `main`

`main` is protected by a GitHub ruleset (WS-194 records it):

- **Nobody pushes to `main`**, the owner included. Every change, index commits too, is a
  pull request.
- A pull request merges only when the required check **`Quality gate`** is green and its
  branch is **up to date with `main`**. When `main` has moved, take it in (GitHub's "Update
  branch", or a merge or rebase locally, as `AGENTS.md` section 8 says), and the gate runs
  again.
- **Merge commits only**: no squash, no rebase merge.
- No approving review is required, but only the owner merges.
- `main` cannot be force-pushed or deleted.

Release tags `v*` cannot be moved or deleted by anyone, and only the release workflow creates
one, with the deploy key of the environment `release`; until `1.0.0-rc.1`, a Repository
admin (the owner) can too. Never add another deploy key with write access: the ruleset's
bypass names deploy keys, not one key. Canonical doc 0007 section 4 holds these rules, and
[`docs/releasing.md`](docs/releasing.md) is the checklist for a release.
