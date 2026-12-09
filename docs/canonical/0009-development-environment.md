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

| Step          | Already done when                                   | Otherwise                                                                                |
| ------------- | --------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| pnpm          | `pnpm --version` is the one `packageManager` names  | no corepack: `npm install -g corepack`; then `corepack enable pnpm`, a refusal a warning |
| dependencies  | `node_modules/.pnpm/lock.yaml` equals the lockfile  | `pnpm install --frozen-lockfile`                                                         |
| database      | the `opanel-dev` `db` container runs and is healthy | stopped: `docker start`; none: `docker compose up -d --wait`                             |
| dev env file  | `.env` exists                                       | `.env.example`, a random secret, the port                                                |
| test env file | `.env.test.local` exists                            | the two test URLs on the port                                                            |
| migrations    | the dev database has every journal entry applied    | `pnpm db:migrate`                                                                        |
| browser       | every Playwright `chromium` install location exists | `playwright install chromium`                                                            |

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
no `node --run` and prints its own error), corepack missing and `npm install -g corepack`
failing (run it by hand; the command first runs it itself, WS-176), Docker missing
(install it, or `--skip-db`), Docker not running (start it; in a cloud session the command
starts it, section 5), the database not healthy within 60 seconds (`docker compose logs db`),
and a failed install, migration or browser download (read its output; `--skip-browsers`).

**CI.** The `vitest` job prepares itself with `node --run bootstrap -- --skip-browsers`
alone, so the command cannot drift from what the tests need.

## 4. Worktrees and the session-start hook

A linked worktree shares the main checkout's database and session secret; its test
databases and end-to-end ports stay its own (WS-095). WS-175 gets it there in three ways.

**`.worktreeinclude`** lists `.env` and `.env.test.local`. Claude Code copies into every
worktree it creates (desktop app sessions, `--worktree`, subagent worktrees) the files
that match it and that git ignores, so a new Claude worktree starts with the main
checkout's env files.

**The command in a worktree made by hand.** In a linked worktree (its `.git` is a file
naming a folder with a `commondir`), the env-file steps copy a missing file from the main
checkout when it is there, reported as `done, copied from the main checkout`, and generate
it only when it is not. A copied file is checked against the port like any existing one:
a mismatch is a warning, never a change.

**`--if-needed`**, for the hook. Dependencies are installed only when
`node_modules/.pnpm/lock.yaml` is missing. The database is left alone when it runs,
started with `docker start` when it is stopped, and created by Compose only when there is
no container, on the recorded port: `OPANEL_DB_PORT` in `.env`, else the port of its
`DATABASE_URL`, else the same read from the main checkout's `.env`, and only then
section 3's search. Docker missing or stopped is a warning and the database step is
`skipped`, so the env files are still copied. The migrations and the browser are
`skipped`: a session start must not change the shared development database's schema
under other worktrees, and the browser is a large download Playwright keeps per user.
The plain command does both.

**The session-start hook.** `.claude/settings.json` has one `SessionStart` hook, matcher
`startup|resume` (a cloud session's database does not survive a pause, WS-176), that runs
`node ${CLAUDE_PROJECT_DIR}/scripts/run-session-start.mjs` (exec form, timeout 600
seconds). That shim checks the Node.js version, as `run-bootstrap.mjs`
does, and calls `main` of `scripts/session-start.ts`, which uses Node.js built-ins only. It takes the session's
folder from the `cwd` of the hook's input, finds the checkout that holds it, and:

| Session                                   | The hook                                  |
| ----------------------------------------- | ----------------------------------------- |
| not in a checkout                         | nothing                                   |
| cloud (`CLAUDE_CODE_REMOTE=true`)         | `node --run bootstrap`; section 5         |
| `node_modules/.pnpm/lock.yaml` exists     | nothing: two file checks, then it returns |
| otherwise (a new worktree, a fresh clone) | `node --run bootstrap -- --if-needed`     |

It prints one line on what it ran and the command's summary, which the session reads as
context, warnings and next step included. It stops the command after 540 seconds, before
Claude Code stops the hook, and then says so. It always exits 0: a failed hook would show
the agent nothing.

**By hand**, any checkout: `node --run bootstrap`. `AGENTS.md` section 5 says both.

**One test run at a time** (WS-203). Worktrees have their own test databases and ports, but
share the PostgreSQL container and the CPU, and runs at the same time failed unrelated tests
(WI-198: `CONNECTION_ENDED`, timeouts, `ECONNRESET`). So `scripts/machine-lock.ts` keeps
one lock per clone, `symdeck-test.lock` in the common git directory: Playwright's main
process takes it before the web server starts, and the Vitest integration project in a
`globalSetup` (the unit, ui and mcp projects use no database). A run waits while a live
process holds it, printing the holder, takes over a lock whose process is gone, and
releases it on exit, `SIGINT` and `SIGTERM`. CI takes none; `SYMDECK_TEST_LOCK=off` skips
it. A second clone on the same machine does not share the lock.

## 5. Cloud sessions

A Claude Code cloud session (WS-176) runs on Ubuntu with Node.js 22, npm and Docker
installed; its setup script runs as root before Claude Code starts, and its files, not its
processes, are cached for about seven days when it ends within about five minutes. So the
work is split in two:

- **The setup script** (cached) installs: it runs `node --run bootstrap -- --skip-db`
  (pnpm, dependencies, env files, the end-to-end browser) and pulls the pinned database
  image. It always ends in success: a failing setup script stops the session from
  starting, and the hook redoes what it left.
- **The session-start hook** (every session, resumed ones too) runs the plain
  `node --run bootstrap`. In a cloud session the database step starts Docker's daemon
  when it does not answer (`dockerd`, detached, its output in `opanel-dockerd.log` in the
  temporary folder, 30 seconds to answer), then starts PostgreSQL through Compose and
  migrates. Every other step is already done, or done then.

PostgreSQL runs through the same `compose.yaml` as everywhere, at the version production
pins, not the image's own PostgreSQL. When corepack is missing (Node.js 25 and later no
longer bundle it), any run of the command installs it with `npm install -g corepack`; it
never installs pnpm, and every pnpm it runs is `corepack pnpm`, the version
`packageManager` names. If `corepack enable pnpm` cannot replace the image's own `pnpm`,
that is a warning: type `corepack pnpm` for `pnpm`.

**The environment**, configured by the owner at claude.ai/code:

- **Network access:** Limited with "Allow package managers" (npm and Docker Hub), and the
  allowed domains `cdn.playwright.dev` and `playwright.download.prss.microsoft.com`, where
  Playwright downloads its browser; without them `pnpm test:e2e` cannot run.
- **Setup script**, this text (the same in `CONTRIBUTING.md`; a test compares them). The
  documentation does not say where it starts or whether the repository is cloned yet, so
  it looks for the checkout:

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

**Proof.** A cloud session on a branch with these files, in an environment configured as
above, runs `pnpm check`, `pnpm test` and `pnpm test:e2e` with no manual step: recorded in
WS-176.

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
