# WS-174 — One command prepares a checkout

- Status: Done (approved within WT-21; done on 2026-12-05)
- Work-item: [WI-174](../work-items/WI-174-bootstrap.md)
- Canonical docs: [0009 development environment](../canonical/0009-development-environment.md)
  sections 2 and 3; WT-21 decisions 1 to 4 and 10

## Approach

`node --run bootstrap` runs `scripts/run-bootstrap.mjs`, a few lines of JavaScript that check
the Node.js version and then import `scripts/bootstrap.ts`. Node.js 22.18 and later run a
`.ts` file directly (type stripping), so the command is TypeScript, checked by
`pnpm typecheck` and `pnpm lint` like every script, and still needs no dependency
(decision 1). The shim exists so that an older Node.js prints the next step instead of a
syntax error. `bootstrap.ts` imports only `node:` modules and uses only erasable
TypeScript (no enums, no parameter properties), which type stripping requires.

The file has two halves:

- **Decisions**, pure and exported, each unit-tested (the track's testing decisions):
  parsing the options, choosing the steps, choosing the port, reading the database
  container's port and state from `docker inspect`, writing a new env file and checking an
  existing one, reading Playwright's browser locations, whether migrations are pending, and
  the summary.
- **Effects**, `main()`: runs each step through a small `run(command, args)` helper over
  `node:child_process`, reads and writes files, checks ports, and prints the summary.

The steps, in order (decision 3), each ending `done`, `already done`, `skipped` or `failed`:

| Step         | Already done when                                   | Otherwise                                                     |
| ------------ | --------------------------------------------------- | ------------------------------------------------------------- |
| pnpm         | `pnpm --version` is the one `packageManager` names  | `corepack enable pnpm`; a refusal is a warning, not a failure |
| dependencies | `node_modules/.pnpm/lock.yaml` equals the lockfile  | `corepack pnpm install --frozen-lockfile`                     |
| database     | the `opanel-dev` `db` container runs and is healthy | stopped: `docker start`; none: `docker compose up -d --wait`  |
| dev env      | `.env` exists (checked, never changed)              | written from `.env.example` with a random secret and the port |
| test env     | `.env.test.local` exists (checked, never changed)   | written with the two test URLs on the port                    |
| migrations   | the dev database has every journal entry applied    | `corepack pnpm db:migrate`                                    |
| browser      | every Playwright `chromium` install location exists | `corepack pnpm exec playwright install chromium`              |

The database comes before the env files, though decision 3 lists them after: the port it
runs on is the one they record, and Docker missing or not running then stops the command
before an env file names a port it could not check.

The command runs pnpm through `corepack pnpm`, so it works whether or not the shim could
be enabled, and sets `COREPACK_ENABLE_DOWNLOAD_PROMPT=0` so corepack never waits for a key.

**The port** (decision 4) is the existing container's; else 5432 when free; else the next
free port, up to 5532. A port is free when nothing accepts a connection on `localhost` and
the command can listen on `127.0.0.1`. An existing env file that names another port gets a
warning naming the line to change (decision 2).

**Starting the database never recreates the container.** `docker compose up` on an
existing container from another checkout would recreate it (its bind mount names that
checkout's folder), which is what took the shared database down on 2026-12-05. So the
command starts an existing, stopped container with `docker start` and runs
`docker compose up -d --wait` only when there is no container; it waits for the health
check either way, at most 60 seconds. It passes `OPANEL_DB_PORT` to Compose in the
environment; afterwards a bare `docker compose up -d` reads the same port from `.env`.

**Env files** (decisions 2 and 4). A new `.env` is `.env.example` with
`BETTER_AUTH_SECRET` replaced by 32 random bytes (base64url), the port in
`DATABASE_URL`, and `OPANEL_DB_PORT=<port>`, which `.env.example` gains as a commented
line. A new `.env.test.local` holds `DATABASE_URL` (`opanel_test`) and `E2E_DATABASE_URL`
(`opanel_e2e_test`) on the port. An existing file is never written: a missing
`OPANEL_DB_PORT`, or a URL on another port than the database's, is a warning in the
summary naming the line to change.

**Loading `.env.test.local`.** `loadEnvFiles` loads `.env.test.local` then `.env.test` in
test mode; `process.loadEnvFile` never overrides a variable already set, so the shell wins
and the first file wins over the second. It gains an optional mode, and
`tests/e2e/environment.ts`, which Playwright loads without `NODE_ENV=test`, calls it in
test mode before reading `E2E_DATABASE_URL`. It also gains the environment to fill
(`process.env` by default), so its test needs no global state, and reads each file with
`node:util`'s `parseEnv` to fill only what is unset, as `process.loadEnvFile` did.

**Failures** stop the command: the remaining steps show as `not run`, the summary names
the next step, and the exit code is 1. Node.js 22.0 to 22.17 (older Node.js has no `node --run`
and prints its own error), corepack missing, Docker missing (the message offers
`--skip-db`), Docker not running, the database not healthy in time, and a
failed install, migration or browser download each have their own message.

**CI.** The `vitest` job prepares itself with `node --run bootstrap -- --skip-browsers`
instead of its pnpm, install and Compose steps (testing decisions).

**Hard rule 4.** The command validates its options and the env files it reads by hand: it
runs before dependencies, so Zod is not available (decision 1). Unknown options are
refused.

## Files

| Path                                                  | Change                                        |
| ----------------------------------------------------- | --------------------------------------------- |
| `scripts/run-bootstrap.mjs`                           | create: Node.js version check, then the `.ts` |
| `scripts/bootstrap.ts`                                | create: decisions and effects                 |
| `scripts/bootstrap.test.ts`                           | create: unit tests                            |
| `package.json`                                        | modify: `bootstrap` script                    |
| `src/server/env-files.ts`, `env-files.test.ts`        | modify, create: `.env.test.local`, mode       |
| `tests/e2e/environment.ts`                            | modify: load the test env files               |
| `.env.example`                                        | modify: commented `OPANEL_DB_PORT`            |
| `.github/workflows/ci.yml`                            | modify: the `vitest` job runs the command     |
| `docs/canonical/0009-development-environment.md`      | modify: section 3                             |
| `CONTRIBUTING.md`, `README.md`                        | modify: lead with the command                 |
| `CHANGELOG.md`                                        | modify                                        |
| `docs/work-items/WI-174-bootstrap.md`, this work-spec | modify: status                                |

## Data model changes

None.

## API contract

None.

## Seams

- **The decisions** (`scripts/bootstrap.ts` exports), with plain inputs. Catch the logic of
  the port, the env files, the steps and the summary. Miss Docker, the network and the
  file system.
- **`loadEnvFiles(directory, mode)`** on a temporary folder. Catches the order and that
  the shell wins. Misses who calls it.
- **CI's `vitest` job** on a fresh Ubuntu runner, prepared by the command alone. Catches
  drift between the command and what the tests need. Misses Windows and macOS.
- **By hand**: the command on this Windows machine, twice, beside the shared container.

## Test plan (written first, in this order)

| #   | Level | Test                                                                                                  | Covers criterion       |
| --- | ----- | ----------------------------------------------------------------------------------------------------- | ---------------------- |
| 1   | unit  | test mode loads `.env.test.local` before `.env.test`; the shell wins; other mode unchanged            | env loading            |
| 2   | unit  | options: none, `--skip-db`, `--skip-browsers`, `--help`, an unknown one refused                       | skip options           |
| 3   | unit  | steps for each option set: skipped steps marked, order kept                                           | skip options           |
| 4   | unit  | port: container's; 5432 free; 5432 taken gives 5433; next free after several taken                    | port                   |
| 5   | unit  | container from `docker inspect`: port, running, healthy, stopped; no container                        | port, database         |
| 6   | unit  | new `.env`: random secret, never the placeholder, two runs differ; port in URL; `OPANEL_DB_PORT`      | env file, secret, port |
| 7   | unit  | existing `.env`: no change, warnings for a missing `OPANEL_DB_PORT` and another port; none when equal | never overwritten      |
| 8   | unit  | new and existing `.env.test.local`                                                                    | port                   |
| 9   | unit  | browser locations from Playwright's dry run; done when all exist                                      | idempotent             |
| 10  | unit  | migrations pending from applied count and journal                                                     | idempotent             |
| 11  | unit  | summary: every step and status, warnings, the failure's next step; all `already done` on a second run | summary, failures      |
| 12  | unit  | `ci.yml`: the `vitest` job runs `node --run bootstrap`, no own install or Compose step                | CI                     |
| 13  | unit  | `package.json` runs the shim; `.env.example` documents `OPANEL_DB_PORT`; Compose reads it             | command, bare Compose  |
| 14  | hand  | fresh run here: env files written on 5433, `pnpm check` and `pnpm test` pass with no DB variable set  | fresh clone, B16       |
| 15  | hand  | second run: every step `already done`, `git status` and env files unchanged, container untouched      | idempotent             |
| 16  | hand  | `docker compose config` shows port 5433 with no shell variable                                        | bare Compose           |

## Risks and open questions

- Node.js 22.0 to 22.17 cannot run the `.ts` file: the shim names 22.18. `.nvmrc` says
  `22`, which installs the latest 22, so a contributor following it is unaffected.
- `corepack enable` writes into Node.js's own folder, which may need administrator rights
  on Windows; the command then warns and goes on with `corepack pnpm`.
- A fresh clone on macOS and on Windows other than this machine is not tried here; CI's
  Ubuntu is.

## Deviations

1. **Step order.** Decision 3 lists the env files before the database; the command starts
   the database first, because the env files record the port it runs on and Docker
   missing or stopped must stop the command before a file names an unchecked port. The
   steps are the same.
2. **The port search stops at 5532.** Decision 4 says "the next free port"; a hundred
   ports bound the search and the failure names `OPANEL_DB_PORT`.
3. **A container without a published port** fails the command instead of choosing a
   port no env file could match (found by `/code-review`).
4. **Considered and dropped:** taking the port already in `.env` before 5432. The first
   draft did, so that a run after `--skip-db` kept its port; `/code-review` found it
   departs from decision 4, and the command now follows the decision, warning instead.
   Raised as a follow-up.

## Implementation record

- **Reproduced first:** B16. Before the change, `.env.test` named port 5432 while the shared
  container listens on 5433 on this machine, so `pnpm test` needed `DATABASE_URL` in the
  shell (the brief and CONTRIBUTING gave the variables to set).
- **Red:** 7866a08. `env-files.test.ts`: 3 of 5 failed (`.env.test.local` not loaded);
  `bootstrap.test.ts`: the module did not exist, so all its tests failed.
- **Existing tests changed:** none. `loadEnvFiles` gained parameters with defaults; every
  caller is unchanged.
- **Accident while testing:** the first unit run imported `./bootstrap`, which resolved to
  the shim `scripts/bootstrap.mjs`, and so ran the command once inside Vitest. It found the
  shared container healthy on 5433, touched nothing in Docker, and wrote this worktree's env
  files. The shim was renamed `run-bootstrap.mjs` so that the import resolves to the `.ts`.
- **By hand (tests 14 to 16), Windows 11, Node.js 24.18, Docker 29.9:**
  - In a fresh `git clone` in a scratch folder, with the shared container already running
    on 5433 and 5432 held by a native PostgreSQL: `node --run bootstrap -- --skip-browsers`
    installed the dependencies, found the container (`already done, port 5433`, not
    recreated), wrote `.env` and `.env.test.local` on 5433, and found 30 of 30 migrations
    applied. Then `docker compose config` with no `OPANEL_DB_PORT` in the shell published 5433.
  - In this worktree, a second run reported every step `already done`, exited 0, and left
    `git status` unchanged. The container's start time did not change. (A restart seen at
    13:58 UTC came from another worktree's Compose: its bind mount names `wi-165-…`.)
- **Quality gate:**
  - 1ce1919: `pnpm check` failed on lint (console, `process.env` in a test, a type alias),
    fixed before the commit; then lint, typecheck and format passed on the changed files.
  - 1ce1919: `pnpm test` with no database variable in the shell: 3613 passed, 30 failed.
  - 969e4e0: 3606 passed, 36 failed. Both times the failures were timeouts (22) and
    deadlocks (2) in integration files this change does not touch, with a different set
    each run, while other worktrees ran their gates and the shared database used about 300%
    CPU. The 12 failing files re-run alone: 311 passed, 7 failed, again different tests.
    Per CONTRIBUTING "One full gate at a time", these say nothing about the change. A run
    on a quiet machine and CI's run are still to come.
  - `pnpm test:e2e` was not run here: other worktrees were running suites. This change
    touches only `tests/e2e/environment.ts`, which CI's e2e job covers.

## Follow-ups

- **The port in an older `.env`.** A `.env` set up by hand before WI-174 may have
  `DATABASE_URL` on 5433 and no `OPANEL_DB_PORT`. With no container and 5432 free, the
  command starts PostgreSQL on 5432 and warns. Should the port in `DATABASE_URL`, or
  `OPANEL_DB_PORT`, come before 5432? That changes WT-21 decision 4, so it is the owner's
  call. (Read, not run.)
- **CI's `vitest` job has no pnpm store cache.** `setup-node`'s `cache: pnpm` needs pnpm
  before the command enables it. A cache step on `~/.local/share/pnpm/store` would restore
  it. (Read, not run.)

Retro, written by hand (no `/retro` skill was loaded in this session). Proposals for the environment:

- **An entry script never shares its name with the module it runs.** `scripts/bootstrap.mjs`
  beside `scripts/bootstrap.ts` made Vitest's `./bootstrap` resolve to the `.mjs`, which ran
  the command's effects during a unit test. Proposed as a `CODING_STANDARDS.md` line, with
  a `scripts/*.test.ts` check that no two `scripts/` files share a base name.
- **A local full gate is not evidence while other worktrees run theirs.** Twice here,
  30 to 36 integration tests timed out against a shared database at about 300% CPU. The
  coordinator could hand out a quiet slot for each item's final `pnpm test`, as it
  already does for `pnpm test:e2e`.
- **Try the command in a scratch clone.** A session cannot read or delete `.env`
  (secrets), so a fresh `git clone` in a scratch folder is how to prove a fresh-clone
  path by hand. WI-175 and WI-176 will need the same.
