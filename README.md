# Symdeck

[![CI](https://github.com/Magalvo/Opanel/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/Magalvo/Opanel/actions/workflows/ci.yml)

Symdeck is an open-source project management web app: a modern Jira alternative built from
day one for human engineering teams and autonomous AI agents working side by side.

- **Task management** — projects with live kanban boards, backlogs, epics, sprints and
  assignments to teams and people.
- **Agent accounts** — agents act under their own identity, with scoped API tokens and
  access that can be restricted to specific projects.
- **Automated triage** — Symdeck turns structured bug reports into tickets, groups repeat
  reports and routes new tickets using the project's triage rules.

## Status

Symdeck is in active development and is designed to be self-hosted, with one organisation
per installation. See the [roadmap](docs/README.md#where-the-project-stands) for ongoing and
planned work.

## Prerequisites

| Tool    | Version | Notes                                                                                      |
| ------- | ------- | ------------------------------------------------------------------------------------------ |
| Node.js | 22      | Pinned in [.nvmrc](.nvmrc).                                                                |
| pnpm    | 10      | `corepack enable` enables the shim for the version pinned in [package.json](package.json). |
| Docker  | recent  | With Docker Compose. Runs PostgreSQL 18 for development and for the tests.                 |

## Getting started

```bash
node --run bootstrap
pnpm dev
```

`node --run bootstrap` prepares the checkout: pnpm through corepack, the dependencies,
PostgreSQL through Docker Compose on a free port, a `.env` with a random session secret,
the migrations and the end-to-end browser. It is safe to run again: it never overwrites an
env file, never recreates a container and never removes data. `--skip-db` and
`--skip-browsers` leave out those steps. The manual steps it takes are in
[CONTRIBUTING.md](CONTRIBUTING.md#local-database).

Then open <http://localhost:3000>. A fresh install leads you to `/setup`, where you create the
first administrator; the page disappears once an account exists, and from then on visitors
are asked to sign in. Local development needs no setup token. A production server
(`next start`) refuses the first-run setup until `SETUP_TOKEN` is set (see
[.env.example](.env.example)); the setup page then asks for it. The health endpoint is at
<http://localhost:3000/api/v1/health> and the OpenAPI document at
<http://localhost:3000/api/v1/openapi.json>.

When port 5432 is already in use on your machine, the command picks the next free port and
records it in `.env` and `.env.test.local`, so the app, Compose and the tests all use it.

## Running in production

The repository builds a production image (`Dockerfile`), and `compose.production.yaml` is
an example install: PostgreSQL, a one-shot `migrate` service, then the app on
`127.0.0.1:3000` for your HTTPS reverse proxy, with an example one (Caddy). Symdeck must run
as exactly one long-lived Node.js process, not on serverless or edge hosting: open boards
keep a Server-Sent Events stream.

The [operations guide](docs/operations.md) covers installing, the reverse proxy and HTTPS,
upgrading, backing up and restoring, recovering the last Admin, maintenance, storage and
logs. CI rehearses its commands on every change to the image.

## Connecting an external QA agent

Run the agent in your own environment, such as a CI runner, and give it access to the
repository or test environment it needs to check. Store those credentials in that
environment's secret store.

In Symdeck, an administrator creates a `qa_agent` account restricted to the matching
project and issues a separate agent token. With `reports:write`, the agent can submit bugs
through the REST API or use `symdeck_submit_bug_report` through MCP. The
[agents guide](docs/agents.md) explains tokens, scopes, errors and limits; see its
[token setup](docs/agents.md#getting-a-token) and
[bug report format](docs/agents.md#filing-bug-reports), and the [MCP guide](docs/mcp.md).

## Commands

Run `pnpm check`, `pnpm test` and `pnpm test:e2e` for the quality gate. CI runs the same
checks, with the three static checks as separate steps. See
[CONTRIBUTING.md](CONTRIBUTING.md#quality-gate) for the test setup.

| Command                 | What it does                                                                          |
| ----------------------- | ------------------------------------------------------------------------------------- |
| `node --run bootstrap`  | Prepares the checkout: dependencies, database, env files, migrations, browser.        |
| `pnpm dev`              | Starts the app in development mode on port 3000.                                      |
| `pnpm build`            | Builds the app for production.                                                        |
| `pnpm start`            | Serves the production build.                                                          |
| `pnpm check`            | Runs type checking, linting and formatting checks in parallel.                        |
| `pnpm typecheck`        | Generates route types and type-checks the app and MCP server.                         |
| `pnpm lint`             | Runs ESLint with zero warnings allowed.                                               |
| `pnpm lint:fix`         | Runs ESLint and fixes what it can.                                                    |
| `pnpm format:check`     | Checks formatting with Prettier.                                                      |
| `pnpm format`           | Formats every file with Prettier.                                                     |
| `pnpm test`             | Runs unit, UI and integration tests. Requires PostgreSQL.                             |
| `pnpm test:unit`        | Runs unit and UI tests without PostgreSQL.                                            |
| `pnpm test:integration` | Runs integration tests only.                                                          |
| `pnpm test:watch`       | Runs Vitest in watch mode.                                                            |
| `pnpm test:e2e`         | Builds MCP and runs the Playwright tests against a production build.                  |
| `pnpm test:db:drop`     | Drops this checkout's test databases.                                                 |
| `pnpm db:generate`      | Generates a migration from changes to the Drizzle schema.                             |
| `pnpm db:check`         | Checks Drizzle migrations for collisions.                                             |
| `pnpm db:migrate`       | Applies migrations using `MIGRATION_DATABASE_URL` when set, otherwise `DATABASE_URL`. |
| `pnpm admin:recover`    | Resets a locked-out administrator's password.                                         |
| `pnpm maintenance`      | Runs database housekeeping.                                                           |
| `pnpm build:commands`   | Bundles the production migration, recovery and maintenance commands.                  |
| `pnpm openapi:generate` | Regenerates [docs/api/openapi.json](docs/api/openapi.json) from Zod.                  |
| `pnpm skills:sync`      | Publishes the selected project skills for Codex, Claude Code and Grok Build.          |
| `pnpm mcp:build`        | Builds the Symdeck MCP server.                                                        |

## Project layout

```
AGENTS.md       Project rules: read this first
docs/           Specs, and the index of all work
src/app/        Pages and /api/v1 route handlers
src/components/ React components (ui/ holds shadcn/ui)
src/server/     Database, domain services, auth
src/lib/        Zod schemas shared by API, UI and OpenAPI
tests/e2e/      Playwright end-to-end tests
mcp/            MCP server for external assistants
addons/         Optional API integrations
```

The full layout and the layering rules are in [AGENTS.md](AGENTS.md), section 3.

## Contributing

Read [CONTRIBUTING.md](CONTRIBUTING.md) and [AGENTS.md](AGENTS.md) before opening a pull
request. Changes are spec-driven: a work-spec is approved before any code is written.

## Licence

[MIT](LICENSE)
