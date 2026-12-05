# WI-174 — One command prepares a checkout

- Status: Done (with WT-21, approved by the owner on 2026-12-05; done on 2026-12-05)
- Work-track: [WT-21](../work-tracks/WT-21-dev-environment.md)
- Depends on: none
- Work-spec: [WS-174](../work-specs/WS-174-bootstrap.md)

## What to build

`node --run bootstrap` takes a fresh clone, on Windows, macOS or Linux, to a checkout that
passes `pnpm check` and `pnpm test`: corepack, dependencies, a dev env file with a random
session secret, PostgreSQL through Compose on a chosen and recorded port, the development
database migrated, and the end-to-end browser. Running it again changes nothing, and it
never overwrites an env file or removes data. The recorded port reaches Compose, the app,
the integration tests and the end-to-end tests, which closes B16.

## Acceptance criteria

- [ ] `node --run bootstrap` works before dependencies are installed, and uses only
      Node.js built-ins.
- [ ] A fresh clone passes `pnpm check` and `pnpm test` after the command alone.
- [ ] A second run reports every step as already done and changes no file.
- [ ] An existing dev env file is never overwritten; missing keys the command needs are
      reported, not silently added over the contributor's values.
- [ ] A new dev env file has a random session secret, never the example's placeholder.
- [ ] The port is the existing `opanel-dev` container's, else 5432 if free, else the next
      free port; it is written as `OPANEL_DB_PORT` and in `DATABASE_URL` in the dev env
      file, and in `DATABASE_URL` and `E2E_DATABASE_URL` in `.env.test.local`.
- [ ] A bare `docker compose up -d` after the command keeps the recorded port.
- [ ] Integration and end-to-end tests load `.env.test.local` before `.env.test`, and a
      variable set in the shell still wins.
- [ ] `--skip-db` and `--skip-browsers` leave out their steps.
- [ ] The command ends with a summary, and each failure (no Docker, Docker not running,
      no Node.js 22) names the next step.
- [ ] Its decisions (port, env merge, step choice) have unit tests.
- [ ] One CI job prepares itself with the command instead of its own steps.
- [ ] Doc 0009 section 3 describes the command; the contributing guide and the README
      lead with it.

## Notes

- WT-21 decisions 1 to 4 and 10 apply. B16 (follow-ups in `docs/README.md`) is answered
  by this item.
