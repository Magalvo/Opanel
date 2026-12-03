# WS-152 — Separate development and production Compose projects

- Status: Done (approved by the owner on 2026-12-03, questions 1 to 3 as recommended; done on
  2026-12-03)
- Work-item: [WI-152](../work-items/WI-152-compose-projects.md)
- Canonical docs: [0006](../canonical/0006-operations.md) (section 3);
  work-track [WT-15](../work-tracks/WT-15-releases.md) (decision 10, question 5)

## Approach

### 1. Where it stands

Checked on 2026-12-03 against `main` (`561c38c`), by reading:

- `compose.yaml` and `compose.production.yaml` both start with `name: opanel`. Compose
  prefixes volumes and containers with the project name, so both use the volume
  `opanel_db-data` and the container `opanel-db-1`.
- Nothing tracked names the container `opanel-db-1` or the volume `opanel_db-data`. CI
  (`.github/workflows/ci.yml`) uses `docker compose up -d --wait` and
  `docker compose exec -T db`, which follow whatever the file names.
- The image workflow's scripts (`smoke-production.sh`, `smoke-proxy.sh`,
  `rehearse-backup.sh`, `rehearse-upgrade.sh`) each pass a project name of their own with
  `-p`, so they never meet either project. `rehearse-upgrade.sh` checks that, without `-p`,
  `compose.production.yaml` resolves to `opanel opanel_db-data` (WS-146); it stays true.
- `CONTRIBUTING.md` ("Local database") never names the project or the volume, and
  `docs/operations.md` calls the volume `db-data` only.

### 2. The change

1. **`compose.yaml`**: `name: opanel-dev`, with a comment saying why: the example install
   keeps `opanel`, so the two never share a volume or a container (WT-15 decision 10).
   Nothing else in the file changes: same service name `db`, same port
   (`127.0.0.1:${OPANEL_DB_PORT:-5432}`), same databases and credentials. `pnpm dev`, the
   tests, `.env.example` and `.env.test` need no change, because they reach PostgreSQL by
   port, not by container.
2. **`compose.production.yaml`**: stays `name: opanel`; its comment adds that this name
   keeps every install's data where it is (`opanel_db-data`) and that development is
   `opanel-dev`.
3. **A check** (`scripts/compose-projects.ts`, with its test): reads the top-level `name:`
   of each file and the volume name each resolves to (`<project>_db-data`), so the tests of
   section "Test plan" can compare them with the files and with the docs. It reads the YAML
   as text, the way `scripts/check-image-pins.ts` does: no new dependency.
4. **`CONTRIBUTING.md`, "Local database"**: says the server runs as the Compose project
   `opanel-dev`, its data in the volume `opanel-dev_db-data`. A new subsection,
   **"Development data from before WI-152"**, for a checkout that ran `docker compose up -d`
   before this change:
   - **How to tell.** `docker volume ls` shows `opanel_db-data`, and
     `docker compose up -d` either fails because the old `opanel-db-1` still holds the port,
     or starts an empty database.
   - **First, the warning.** If this host also runs the example install
     (`compose.production.yaml`), `opanel_db-data` may be that install's data: stop, and
     touch nothing.
   - **To keep the data**: stop and remove the old container, keeping its volume; create
     the new project's volume without starting it; copy the files across with the
     PostgreSQL image already on the machine; start the new project; check the data; then
     remove the old volume:

     ```bash
     docker compose -p opanel -f compose.yaml down
     docker compose create db
     docker run --rm -v opanel_db-data:/from:ro -v opanel-dev_db-data:/to postgres:18-alpine sh -c 'cp -a /from/. /to/'
     docker compose up -d --wait
     docker compose exec -T db psql -U opanel -d opanel -c 'select count(*) from tasks'
     docker volume rm opanel_db-data
     ```

     The copy is a file copy of a stopped server of the same image, so nothing is
     converted. `down` without `-v` keeps the volume.

   - **To drop it**: `docker compose -p opanel -f compose.yaml down -v`, then
     `docker compose up -d` and `pnpm db:migrate`. The tests create their own databases.
   - **Worktrees on an older branch** still have `name: opanel` until they take in `main`;
     their `docker compose up -d` starts the old project. Take in `main` first.
5. **`docs/operations.md`, "Before you start"**: the example install is the Compose project
   `opanel`, its data in the volume `opanel_db-data` (the text says `db-data` today). A
   development checkout of Opanel uses `opanel-dev`, so the two can share a host. One new
   point: on a host where Opanel was developed before WI-152, `opanel_db-data` may already
   exist and hold development data, which the install would start on: check
   `docker volume ls` first, and move or drop that volume as `CONTRIBUTING.md` says.
6. **Doc 0006 section 3**: one sentence after "`compose.yaml` stays the development and CI
   file": the two are separate Compose projects, `opanel-dev` and `opanel`, so they never
   share a volume (WS-152).

### 3. What is not done

- No script moves the volume. WT-15 decision 10 asks for a documented command; the move
  happens once per developer machine (question 2).
- The rehearsal scripts' project names (audit finding D2, two runs at once collide) stay a
  follow-up, out of WT-15's scope.
- The index's follow-up for D1 is marked answered by an index commit once this item is
  done, not on this branch (`AGENTS.md` section 4).

## Files

| Path                                         | Change                                         |
| -------------------------------------------- | ---------------------------------------------- |
| `compose.yaml`                               | modify: `name: opanel-dev`, comment            |
| `compose.production.yaml`                    | modify: comment only                           |
| `scripts/compose-projects.ts`                | create: project and volume names of both files |
| `scripts/compose-projects.test.ts`           | create                                         |
| `CONTRIBUTING.md`                            | modify: project, volume, moving the old data   |
| `docs/operations.md`                         | modify: "Before you start"                     |
| `docs/canonical/0006-operations.md`          | modify: section 3, one sentence                |
| `docs/work-items/WI-152-compose-projects.md` | modify: status                                 |
| `docs/work-specs/WS-152-compose-projects.md` | modify: status, record                         |

## Data model changes

None.

## API contract

None.

## Test plan (written first, in this order)

| #   | Level  | Test                                                                                                                                                                                                                       | Covers criterion |
| --- | ------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------- |
| 1   | unit   | `composeProjectName` reads the top-level `name:`, ignoring comments and nested `name:` keys, and throws when there is none                                                                                                 | 1                |
| 2   | unit   | `compose.yaml` resolves to project `opanel-dev` and volume `opanel-dev_db-data` (red on `main`)                                                                                                                            | 1                |
| 3   | unit   | `compose.production.yaml` resolves to project `opanel` and volume `opanel_db-data`                                                                                                                                         | 1                |
| 4   | unit   | the two files' projects and volumes differ (red on `main`)                                                                                                                                                                 | 1                |
| 5   | unit   | `CONTRIBUTING.md` names the volume `compose.yaml` resolves to, and the old one, `opanel_db-data`, in its move steps (red)                                                                                                  | 2, 3             |
| 6   | unit   | `docs/operations.md` names the project and volume `compose.production.yaml` resolves to (red: it says `db-data` only)                                                                                                      | 4                |
| 7   | manual | `docker compose config --format json` for each file: `name` and `volumes.db-data.name` as tests 2 and 3 say                                                                                                                | 1                |
| 8   | manual | the move steps of `CONTRIBUTING.md`, run on throwaway volumes (the names `opanel`/`opanel-dev` replaced by `wi152old`/`wi152new`): a row written before is read after, and the old volume is removed only by the last step | 3                |
| 9   | gate   | the full quality gate; CI's static, Vitest, end-to-end and image jobs pass with the renamed project                                                                                                                        | 6, 7             |

Tests 1 to 6 are in `scripts/compose-projects.test.ts`, run by `pnpm test`. Test 8 never
touches the real `opanel_db-data` of this machine.

## Risks and open questions

1. **This machine's own development database.** The owner's checkout runs `opanel-db-1` on
   port 5433, with the data of every worktree's test runs and of `pnpm dev`. After this
   item, `docker compose up -d` in any checkout that took in `main` starts `opanel-dev-db-1`
   on the same port, which fails while the old container runs. Recommendation: once this
   item is merged, and only with the owner's OK given then, the coordinator runs the move
   steps of `CONTRIBUTING.md` on this machine, and records it here. Alternative: the owner
   runs them, or drops the old data.
2. **A script instead of documented commands?** Recommendation: commands in
   `CONTRIBUTING.md`, rehearsed once (test 8). The move happens once per machine, and a
   script that copies or removes volumes needs its own tests against Docker. Alternative: a
   `pnpm db:move-dev-volume` script with the same steps and a refusal when the example
   install's containers exist.
3. **Copy by files or by `pg_dumpall`?** Recommendation: by files. The old and new
   containers run the same image tag, the server is stopped during the copy, and it keeps
   every database, role and setting. Alternative: `pg_dumpall` into the new server, slower
   and only needed across major versions, which this is not.

- **Risk**: a developer who keeps the old volume and also starts the example install on the
  same host still meets the old collision. The warnings in `CONTRIBUTING.md` and
  `docs/operations.md` are the only guard (WT-15 question 5 accepts this).
- **Risk**: a developer who never reads the note sees an empty database after
  `docker compose up -d`. Nothing is lost: the old volume is still there, and the note says
  how to move it.

## Deviations

None.

## Implementation record

- **Reproduced first:** `docker compose config` on `main`'s files both resolve to project
  `opanel` and volume `opanel_db-data`. The tests that require them to differ failed before
  the change.
- **Red:** `8061148`. `scripts/compose-projects.test.ts`, 8 failed: the helper threw "not
  implemented", so the name parser, both files' projects, and the two docs checks all
  failed.
- **Green:** `9a99770`. The helper, `name: opanel-dev` in `compose.yaml`, and the three
  docs. The production file stays `name: opanel`; only its comment changed.
- **Existing tests changed:** none.
- **Test 7** (`docker compose config --format json`): `compose.yaml` resolves to
  `opanel-dev` and `opanel-dev_db-data`. `compose.production.yaml` resolves to `opanel` and
  `opanel_db-data` when `OPANEL_ENV_FILE` is `.env.production.example` (this worktree has
  no `.env.production`, which Compose warns about and then prints no JSON).
- **Test 8**, on throwaway projects `wi152old` and `wi152new`, port `54152`, never the
  machine's `opanel_db-data`. A row written in the old project (`152`) was read back after
  the copy, with the three databases the init scripts create. `down` without `-v` kept the
  old volume; `docker volume rm` was the step that removed it. Both throwaway volumes were
  then removed. The owner's `opanel-db-1` and `opanel_db-data` were not stopped or moved
  (question 1: that waits for the owner's OK after this merges).
- **Question 1, after the merge** (the owner's OK given on 2026-12-03): the move steps of
  `CONTRIBUTING.md` were run on the owner's machine, with `OPANEL_DB_PORT=5433`, from a
  checkout of `main` at `3d006da`. Nothing was connected to `opanel-db-1` first, and no
  example install runs on that host. Before and after: 83 databases, and in `opanel` 3
  accounts, 3 projects and 1 task. `route.integration.test.ts` of the health route passed
  against `opanel-dev-db-1` on port 5433. `opanel_db-data` was then removed.
- **Quality gate** on `9a99770` (Docker PostgreSQL on 127.0.0.1:5433, this worktree's own
  databases). `.github/workflows/ci.yml` is unchanged.
  - `pnpm check` passed.
  - `pnpm test`: 3353 passed, 1 failed. `scripts/docs-index.test.ts`, "docs/README.md
    (WS-096) lists every doc once, and every doc has a status of its own", timed out at
    5 s. Run again alone: 10 passed in 537 ms. The same timeout on a busy machine is
    already a follow-up (found in WI-146).
  - `pnpm test:e2e`: 156 passed, 1 failed. `live-board.spec.ts:96` waited out its 2 s for
    the card on the other board. Run again alone: `live-board.spec.ts`, 10 passed in
    1.3 min, including that test. The same miss under load is already a follow-up (found
    while WI-145's gate ran).

## Follow-ups

None.
