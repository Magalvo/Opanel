# 0009 — Development environment

- Status: Approved (2026-12-05, by the owner with WT-21)
- Related: [WT-21](../work-tracks/WT-21-dev-environment.md); WS-095 (parallel worktrees),
  WS-152 (Compose projects), WS-154 (one Claude Code setup on every device)

## 1. Context

A checkout needs Node.js 22, the pnpm that `packageManager` names, its dependencies, a dev
env file, PostgreSQL from the development Compose file, a migrated development database
and the end-to-end browser. People prepare it on Windows, macOS and Linux; agents prepare
it in Claude desktop worktrees and in Claude Code cloud sessions (Ubuntu, Docker
available, PostgreSQL processes not kept between sessions). Until WT-21 every step was
manual, and a database port other than 5432 had to be repeated by hand in three places.

## 2. Summary of decisions

1. One command, `node --run bootstrap`, prepares the checkout it runs in. It uses only
   Node.js built-ins, so it runs before dependencies are installed.
2. The command is idempotent and not destructive: it never overwrites an env file, never
   removes a container or a volume, never drops a database.
3. The database port is chosen once and recorded as `OPANEL_DB_PORT` and in the URLs of
   the dev env file and of `.env.test.local`, so Compose, the app and the tests agree
   without shell variables. The shell still wins.
4. The tests load `.env.test.local` before `.env.test`.
5. A linked worktree shares the main checkout's env files: `.worktreeinclude` for worktrees
   the Claude desktop app creates, the command for the others.
6. A committed SessionStart hook prepares a session that needs it: locally only when
   dependencies are missing (`--if-needed`), in the cloud always (database and
   migration).
7. Cloud sessions run PostgreSQL through the same Compose file, at the version production
   pins. The environment's setup script runs the command with `--skip-db` and pulls the
   database image; its exact text is in section 5.
8. The committed preview configuration runs the dev server on port 3000, the example
   `APP_URL`, never on an end-to-end port, and never moves to another port.

## 3. The command

`node --run bootstrap` (WS-174) runs `scripts/run-bootstrap.mjs`, which checks the Node.js
version and imports `scripts/bootstrap.ts`. Node.js 22.18 and later run that TypeScript
file as it is, so the command is typed and linted like every script yet needs no
dependency. It runs pnpm as `corepack pnpm`, so it works whether or not the `pnpm` shim
could be enabled.

**Steps**, in order, each reported as `done`, `already done`, `skipped` or `failed`:

| Step          | Already done when                                   | Otherwise                                                    |
| ------------- | --------------------------------------------------- | ------------------------------------------------------------ |
| pnpm          | `pnpm --version` is the one `packageManager` names  | `corepack enable pnpm`; a refusal is a warning               |
| dependencies  | `node_modules/.pnpm/lock.yaml` equals the lockfile  | `pnpm install --frozen-lockfile`                             |
| database      | the `opanel-dev` `db` container runs and is healthy | stopped: `docker start`; none: `docker compose up -d --wait` |
| dev env file  | `.env` exists                                       | `.env.example`, a random secret, the port                    |
| test env file | `.env.test.local` exists                            | the two test URLs on the port                                |
| migrations    | the dev database has every journal entry applied    | `pnpm db:migrate`                                            |
| browser       | every Playwright `chromium` install location exists | `playwright install chromium`                                |

**Options.** `--skip-db` leaves out the database and the migrations; `--skip-browsers` the
browser; `--help` prints the usage. Any other option is refused.

**The port** is the existing container's; else 5432 when free; else the next free port up
to 5532. A port is
free when nothing accepts a connection on `localhost` and the command can listen on
`127.0.0.1`. The database step comes before the env files because the port it runs on is
the one they record.

**Never destructive.** An existing container is started as it is, never recreated: one
created from another checkout names that checkout's folder in its bind mount, so
`docker compose up` there would recreate it and take the shared database down. An existing
env file is never written; a missing `OPANEL_DB_PORT` or a URL on another port becomes a
warning naming the line to change.

**Output.** Each step's own output, then a summary of every step with its status, the
warnings, and either the next step of a failure or how to start the app. A failure stops
the command, marks the remaining steps `not run` and exits with code 1. Each failure names
what to do: Node.js 22.0 to 22.17 (install the version in `.nvmrc`; an older Node.js has
no `node --run` and prints its own error), corepack missing
(`npm install -g corepack`), Docker missing (install it, or `--skip-db`), Docker not
running (start it), the database not healthy within 60 seconds (`docker compose logs db`),
and a failed install, migration or browser download (read its output; `--skip-browsers`).

**CI.** The `vitest` job prepares itself with `node --run bootstrap -- --skip-browsers`
alone, so the command cannot drift from what the tests need.

## 4. Worktrees and the session-start hook

Written by WI-175.

## 5. Cloud sessions

The setup script to paste into the claude.ai environment settings, and what the hook
does: written by WI-176.

## 6. The preview server

The Claude desktop app's preview pane starts the dev server from the committed
`.claude/launch.json` (WS-177): one configuration, `opanel-dev`, that runs
`corepack pnpm dev --port 3000` with `port: 3000` and `autoPort: false`. Corepack runs the
pinned pnpm. Port 3000 is the origin of the example `APP_URL`, so Better Auth accepts the
sign-in; the end-to-end ports (3100 and 3200 in the main checkout, 20000 to 21999 in a
worktree, WS-095) stay free. The file names no folder and holds no secret.
`scripts/launch-config.test.ts`, in `pnpm test`, fails if the file names a fixed folder, an
end-to-end port (as a number or inside a string), an environment or a second
configuration, or lets the port move.

**In a worktree session** (checked by hand on 2026-12-05, Claude desktop app on Windows):
the preview reads the worktree's own `.claude/launch.json` and runs the command in the
worktree's folder, so it serves the worktree's code, not the main checkout's. It loads the
worktree's own env files: with none, the server stops at once with "Invalid environment
configuration" and the pane stays empty. Section 4 gives a new worktree the main
checkout's env files; with them, the sign-in page opens on port 3000 and signing in works.

**When port 3000 is taken** (checked the same day): by default the app moves the preview to
the next free port and rewrites `--port` to match, so the origin stops being `APP_URL` and
the sign-in is refused. `autoPort: false` stops that: the preview does not start, and the
app names the process that holds the port. So only one checkout previews at a time; stop the
other preview first (two dev servers at once are out of scope, section 7).

## 7. Out of scope

Two dev servers at once, devcontainers or other environment managers, installing Docker,
Node.js or Git, demo data, and production installs (`docs/operations.md`).

## 8. Questions decided by the owner

Asked in `/grilling` on 2026-12-05; every recommendation was accepted.

1. The command's name and start: `node --run bootstrap`, Node.js built-ins only
   (`pnpm setup` is a built-in pnpm command).
2. Idempotent and not destructive, with a summary and a next step for each failure.
3. The port recorded in the dev env file and `.env.test.local`, the shell still winning.
4. Steps: corepack, install, env file with a random secret, Compose, migrate, browser;
   `--skip-db` and `--skip-browsers`.
5. Worktrees: `.worktreeinclude`, and the command copies from the main checkout.
6. Preview server on port 3000.
7. Proof: unit tests of the command's decisions, and one CI job prepared by it.
8. These decisions live in this doc.
9. Cloud PostgreSQL through Compose, not the image's PostgreSQL 16.
10. Cloud: cached setup script for installs, session-start hook for the database.
11. Missing corepack is installed with npm; no other pnpm version is ever used.
12. A local session-start hook with `--if-needed`, and a line in `AGENTS.md`.
13. The preview configuration without an automatic port, checked in a worktree.
14. Four work-items: WI-174, WI-175 after it, WI-176 after WI-175, WI-177 alone.
