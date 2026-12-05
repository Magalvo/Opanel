# WS-174 — One command prepares a checkout

- Status: Approved (within WT-21)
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

## Follow-ups
