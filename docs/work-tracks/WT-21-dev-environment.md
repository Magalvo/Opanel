# WT-21 — One-command development environment

- Status: Approved (approved by the owner on 2026-12-05)
- Canonical docs: [0009 development environment](../canonical/0009-development-environment.md)
  (new, proposed with this track)

## Goal

One command takes any checkout, on Windows, macOS or Linux, from a fresh clone to a passing
quality gate, and the same command makes a new worktree, a cloud agent session and the
preview server ready without anyone reading the contributing guide first.

## Problem

Preparing a machine today is about seven manual steps spread over the contributing guide:
enable corepack, install dependencies, copy the example env file and invent a session
secret, start PostgreSQL, migrate, install the end-to-end browser, and, when port 5432 is
taken, pick another port and repeat it by hand in the dev env file and in two shell
variables for the tests (B16: the test env file always names 5432).

Agents feel this most. A new worktree has no dependencies and no env file, so a session
started there fails its first check or runs a global Prettier. A cloud session has no
database running and nothing says how to start one. On 2026-12-05 a session ran a bare
`docker compose up -d`, which recreated the shared container on port 5432 and took the
database down for every worktree. The preview server configuration is not committed and
pointed at an old worktree on the main checkout's end-to-end port.

## Solution

`node --run bootstrap` prepares the checkout it runs in, safely and repeatably, and says
what it did. It chooses the database port once and records it where Compose, the app and
the tests all read it, so no command has to repeat it. A new Claude worktree receives the
env files and installs itself at its first session; a cloud session prepares itself from
the environment's setup script and a session-start hook. The preview server configuration
is committed and runs the app on its own origin.

## User stories

1. As a new contributor, I want one command after cloning, so that I reach a passing
   quality gate without reading the setup sections of the contributing guide.
2. As a contributor on Windows, I want the same command to work in PowerShell and Git
   Bash, so that setup does not depend on my shell.
3. As a contributor, I want to run the command again at any time, so that I can repair a
   half-prepared checkout without fear of losing data.
4. As a contributor, I want the command never to overwrite my env file or delete my
   database, so that running it is always safe.
5. As a contributor whose port 5432 is taken by another PostgreSQL, I want the command to
   pick a free port and record it, so that the app, the integration tests and the
   end-to-end tests all use it without shell variables.
6. As a contributor, I want a bare `docker compose up -d` to keep the recorded port, so
   that no one recreates the shared database on the wrong port.
7. As a contributor, I want a generated session secret in my new env file, so that I never
   use a published placeholder.
8. As a contributor, I want to skip the browser download or the database, so that I can
   prepare only what I need.
9. As a contributor, I want a summary of what was done and skipped, and a next step for
   every failure, so that I know what to fix.
10. As a contributor using worktrees, I want a new worktree to receive the main checkout's
    env files, so that it uses the same database and secret.
11. As an agent started in a new Claude worktree, I want dependencies installed at the
    start of my session, so that my first check runs the project's own tools.
12. As an agent in a new worktree, I want the shared database started only if it is down,
    on its recorded port, so that I never disturb other worktrees.
13. As an agent in a Claude Code cloud session, I want the database running and migrated
    when my session starts, so that I can run the full quality gate.
14. As the owner, I want the text of the cloud environment's setup script written in the
    repository, so that I can configure the environment and see what it does.
15. As an agent in a cloud session without corepack, I want the right pnpm anyway, so that
    the lockfile is honoured.
16. As a contributor using the desktop app, I want a committed preview server
    configuration, so that the preview opens the app of the checkout I am in.
17. As a contributor, I want the preview server on the app's own origin and off the
    end-to-end port, so that signing in works and end-to-end runs are not blocked.
18. As a maintainer, I want CI to prepare a job with the same command, so that the command
    cannot drift from what CI does.

## Implementation decisions

Settled with the owner on 2026-12-05 (`/grilling`, three rounds).

1. **The command.** `node --run bootstrap` runs a script that uses only Node.js built-ins,
   so it works before dependencies are installed and before pnpm is enabled. The name is
   not `setup`, which is a built-in pnpm command.
2. **Guarantees.** Idempotent: a second run changes nothing. Not destructive: it never
   overwrites an existing env file, never removes a container or volume, never drops a
   database. It ends with a summary of each step (done, already done, skipped) and every
   failure names the next step (for example "Docker not found: install Docker Desktop").
3. **Steps.** Enable corepack; install dependencies from the lockfile; create the dev env
   file from the example with a random session secret; start PostgreSQL with Compose and
   wait until it is healthy; migrate the development database; install the end-to-end
   browser. `--skip-db` and `--skip-browsers` leave out those steps.
4. **The database port (B16).** The command uses the port of the existing `opanel-dev`
   database container if there is one, else 5432 if it is free, else the next free port.
   It records it as `OPANEL_DB_PORT` and in `DATABASE_URL` in the dev env file (Compose
   reads that file, so a bare `docker compose up -d` keeps the port), and as
   `DATABASE_URL` and `E2E_DATABASE_URL` in a new, ignored `.env.test.local`. The
   integration tests and the end-to-end configuration load `.env.test.local` before
   `.env.test`. Variables already set in the shell still win.
5. **Worktrees.** In a linked worktree the command copies the env files from the main
   checkout when they exist, and generates them only when they do not. A committed
   `.worktreeinclude` lists the same files, so the Claude desktop app copies them into
   each worktree it creates. Test databases and ports stay isolated per worktree (WS-095).
6. **`--if-needed`.** Installs dependencies only when they are missing, and starts the
   shared database only when it is down, on its recorded port; it never recreates the
   container.
7. **Session-start hook.** A committed SessionStart hook in the shared Claude settings runs
   one session-start script. Locally it checks cheaply, in the session's own folder,
   whether dependencies are installed, and runs the command with `--if-needed` only when
   they are not. In a cloud session (`CLAUDE_CODE_REMOTE=true`) it runs the command to
   start and migrate the database. `AGENTS.md` says that a new worktree prepares itself
   and how to run the command by hand.
8. **Cloud sessions.** PostgreSQL runs through the same Compose file as everywhere, so the
   version is the one production pins, not the image's preinstalled PostgreSQL. The
   environment's setup script, which is cached, runs the command with `--skip-db` and
   pulls the database image; the hook, which runs every session because running processes
   are not cached, starts the database and migrates. The setup script can live only in
   the claude.ai environment settings, so its exact text is written in doc 0009 and the
   contributing guide. When Docker's daemon is not running in a cloud session, the
   command starts it. When corepack is missing, the command installs it with npm, and
   never uses a pnpm other than the one `packageManager` names.
9. **The preview server.** `.claude/launch.json` is committed: the app's dev server on port
   3000, the origin of the example `APP_URL`, run in the session's folder. No automatic
   port: the session origin is tied to `APP_URL`. How it behaves in a worktree session is
   checked and written down by its work-item.
10. **Docs.** Canonical doc 0009 records these decisions. The contributing guide and the
    README lead with `node --run bootstrap`; the manual steps stay as its explanation.

No schema change, no API change, no new dependency.

## Testing decisions

A good test gives the command's pure parts plain inputs and checks their answers, and a
real fresh machine proves the whole command.

- **The command's decisions, unit-tested.** Choosing the port (an existing container, a
  free 5432, a taken 5432), merging env files without overwriting a value, recognising a
  linked worktree and finding its main checkout, choosing the steps for the options, and
  the hook's local or cloud choice. Catches the logic. Misses Docker, the network and the
  file system's real behaviour.
- **CI, on a fresh Ubuntu runner.** One job prepares itself with `node --run bootstrap`
  instead of its own steps and then runs its tests. Catches drift between the command and
  what the project needs. Misses Windows and macOS.
- **The env loading.** The existing loader's tests gain `.env.test.local` before
  `.env.test`, with the shell still winning. Prior art: the env-file loader and
  `scripts/*.test.ts` checks of committed files.
- **By hand, recorded in each work-spec.** A fresh clone on Windows, a new Claude worktree,
  a cloud session the owner configures, and the preview pane in a worktree.

## In scope

The bootstrap command and its options, the database port record, `.env.test.local`,
`.worktreeinclude`, the session-start hook and its script, the cloud setup script's text,
the committed preview configuration, CI preparing one job with the command, doc 0009, and
the contributing guide, README and `AGENTS.md` lines that point at them.

## Out of scope

- Two dev servers at once (a dynamic port with `APP_URL` following it).
- A devcontainer, Nix or any other environment manager.
- Installing Docker, Node.js or Git: the command checks for them and says what to install.
- Seeding demo data.
- Production installs, which `docs/operations.md` covers.

## Work-items

| Item   | Title                                 | Depends on |
| ------ | ------------------------------------- | ---------- |
| WI-174 | One command prepares a checkout       | none       |
| WI-175 | A new worktree is ready on its own    | WI-174     |
| WI-176 | A cloud session is ready on its own   | WI-175     |
| WI-177 | A shared preview server configuration | none       |

WI-176 depends on WI-175 because both change the same session-start script. WI-175 also
changes the shared Claude settings that WI-154 governs, and should start after WI-154 is
done.

## Exit criteria

- A fresh clone on Windows and on CI's Ubuntu reaches a passing `pnpm check` and
  `pnpm test` after `node --run bootstrap` alone.
- With port 5432 taken, the tests pass with no database variable set in the shell.
- A new Claude worktree session and a cloud session can run the full quality gate without
  a manual setup step.
- The preview pane opens the app of the session's checkout on port 3000.
