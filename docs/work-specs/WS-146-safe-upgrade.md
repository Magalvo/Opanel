# WS-146 — Upgrades and going back lose no accepted write

- Status: Done (approved by the owner on 2026-11-30, questions 1 to 4 as recommended)
- Work-item: [WI-146](../work-items/WI-146-safe-upgrade.md)
- Canonical docs: [0006](../canonical/0006-operations.md) sections 2, 6 and 8 (amended here,
  proposal P1); [WS-068](WS-068-backup-rehearsal.md) (the rehearsal and its question 4),
  [WS-062](WS-062-production-image.md), [WS-063](WS-063-database-roles.md),
  [WS-064](WS-064-schema-check.md), [WS-126](WS-126-pin-postgres-image.md)

## Approach

### 1. Starting point, checked against `main` (`98d17f4`)

Read in the files, not run:

- `docs/operations.md`, "Upgrade", backs up while the app runs, then builds, then stops the
  app. What is written between the backup and the stop is lost on going back. Doc 0006
  section 6 gives the same order, so it is amended too.
- The backup command redirects to `opanel-backup.dump`, which the shell empties before
  `pg_dump` starts: a failed run destroys the earlier backup of that name.
- "To go back" restores into "a new install", and "Restoring into a new install" offers
  `down -v`, which deletes the database before the restore is known to work.
- Every version builds the same tag, `opanel-app:local`, so a build replaces the only named
  image of the running version.
- The installed Drizzle migrator applies all pending migrations in **one** transaction. The
  guide and doc 0006 say "each migration runs in a transaction"; a failed `migrate` in fact
  leaves the old schema whole, and the old image starts on it with no restore.
- `rehearse-backup.sh` backs up and restores one revision. No script upgrades. There is no
  tag; `docs/README.md` has a follow-up to rehearse from the first tagged release.
- The roles `opanel` and `opanel_app` belong to the PostgreSQL server, so a second database
  on the same server can be restored into without creating them again.
- `4da0784` (2026-11-27, WT-09 done) has migrations up to `0025`; `main` is at `0029`.

### 2. Backing up

"Backing up" becomes, in one Bash block that stops at the first failure:

```bash
(
  set -euo pipefail -C
  umask 077
  backup="opanel-$(date -u +%Y%m%dT%H%M%SZ).dump"
  docker compose -f compose.production.yaml exec -T db pg_dump -U opanel -d opanel --format=custom >"$backup.part" &&
    docker compose -f compose.production.yaml exec -T db pg_restore -f /dev/null <"$backup.part" &&
    mv -n "$backup.part" "$backup" &&
    test ! -e "$backup.part" &&
    echo "Backup: $backup"
)
```

`pg_restore -f /dev/null` reads the whole archive, where `--list` reads only its contents
table. A `.part` file is never a backup. `set -C` and the `test` keep two backups of one second
apart, and the `&&` hold inside `( … ) && next`, where Bash ignores `set -e` (deviation 3). Scheduled backups still run while the app runs; the
guide says they are for disasters, and that an upgrade takes its own.

### 3. Upgrading

0. Pause scheduled `maintenance`, start no `run --rm app`, and wait for one in progress
   (deviation 1).
1. Keep the running image under its revision and build the new one, while the app runs:

   ```bash
   docker tag opanel-app:local "opanel-app:$(git rev-parse --short HEAD)"
   git fetch --tags
   git checkout <version>
   docker compose -f compose.production.yaml build
   ```

   The operator notes the old revision. A failed build changes nothing that runs.

2. Stop the app: `stop app`. No write is accepted
   from here on.
3. Back up (section 2). If it, the build, or the operator's mind fails, the upgrade is abandoned:
   check out the old revision, give its image the name back, `start app`, then resume
   `maintenance` (deviation 2).
4. Migrate and start, as today: `run --rm migrate`, then `up -d`.
5. Check health, sign in and read a board before resuming `maintenance`.

### 4. Going back

- **`migrate` failed.** The database is as it was. Check out the old revision, give its
  image the name back (`docker tag opanel-app:<old revision> opanel-app:local`) and run
  `up -d`. The guide and doc 0006 say "all pending migrations run in one transaction".
- **The new version has started.** Everything written since the stop is lost from the
  database that will serve, so the guide asks the operator to decide early, and to try
  starting the new version again first when the fault is not in the data. Then:
  1. Pause `maintenance` as before an upgrade (deviation 1), and `stop app`.
  2. Restore into a second database, which fails without touching the first:

     ```bash
     docker compose -f compose.production.yaml exec -T db psql -U opanel -d postgres -v ON_ERROR_STOP=1 -c "create database opanel_restored owner opanel"
     docker compose -f compose.production.yaml exec -T db pg_restore -U opanel -d opanel_restored --exit-on-error <"$backup"
     ```

  3. Swap the names in one transaction, so there is always an `opanel`:

     ```bash
     docker compose -f compose.production.yaml exec -T db psql -U opanel -d postgres -v ON_ERROR_STOP=1 --single-transaction -c "alter database opanel rename to opanel_replaced" -c "alter database opanel_restored rename to opanel"
     ```

  4. Check out the old revision, give its image the name back, and `up -d`.
  5. Keep `opanel_replaced` until nothing in it is needed, then drop it. It is how to read
     what was written after the upgrade.

  The guide says how to clear a half-restored `opanel_restored` and try again, and that the
  disk must hold the database twice. A new PostgreSQL major version still needs a new volume.

- "Restoring into a new install" stays for a lost host. Its step 1 no longer offers `down -v`
  on an install whose database still exists.

### 5. The rehearsal

`scripts/rehearse-upgrade.sh`, modelled on `rehearse-backup.sh`: its own project
(`opanel-upgrade-rehearsal`), port (3995) and throwaway env file, all removed at the end.

- It clones the repository into a temporary directory and checks out revisions there, as an
  operator's checkout would. `4da0784` is named in one variable, with why.
- It keeps the host's `opanel-app:local` and gives it back on exit, whatever happens.
- The commands of sections 2 to 4 are not copied: the script reads them from
  `docs/operations.md`, from fenced blocks each preceded by a `<!-- rehearsed: name -->`
  line, and sets the placeholders. A missing or repeated name fails it.
- It seeds through the API on the old revision (a parent with a sub-task, a backlog task, an
  epic, a comment), then: edits a task; truncates a backup and sees it refused; fails a
  `migrate` (a throwaway migration that writes and then errors) and goes back with the old
  image; upgrades and finds the edit; edits again; fails a restore and finds `opanel`
  untouched; goes back and finds the first edit and not the second, which is in
  `opanel_replaced`; signs in and writes.
- It prints the two outage times and the restore's. They describe a small database, and the
  guide does not promise them.

A second job of `image.yml`, "Upgrade rehearsal", runs it with the full history. The
workflow also runs when `docs/operations.md` changes, since the guide is now executed.

### 6. Proposal P1 — doc 0006

- Section 2, "Upgrades": "Build, stop, back up, migrate, start; …".
- Section 6: the order of section 3, with the pause and the way out (deviations 1 and 2); "all pending migrations run in one transaction, so a
  failed `migrate` needs no restore"; going back restores into a second database and keeps
  the one it replaces.
- Section 8: a backup is read in full before it is named; the upgrade and going back are
  rehearsed from an earlier revision.

## Files

| Path                                                        | Change                    |
| ----------------------------------------------------------- | ------------------------- |
| `docs/operations.md`                                        | modify: sections 2 to 4   |
| `docs/canonical/0006-operations.md`                         | modify: P1                |
| `scripts/rehearse-upgrade.sh`                               | create: section 5         |
| `scripts/operations-guide.test.ts`, `scripts/doc-checks.ts` | modify: tests 1 and 2     |
| `.github/workflows/image.yml`                               | modify: the job, the path |

## Data model changes

None.

## API contract

None.

## Test plan (written first, in this order)

| #   | Level     | Test                                                                                                                                   | Covers criterion |
| --- | --------- | -------------------------------------------------------------------------------------------------------------------------------------- | ---------------- |
| 1   | unit      | the guide: in "Upgrade", tag, build, stop, back up, migrate and start come in that order; no block redirects `pg_dump` to a fixed name | 1, 2             |
| 2   | unit      | every block the rehearsal needs is there exactly once, and the script names no block that is not                                       | 5                |
| 3   | rehearsal | a truncated backup is refused, the earlier one is byte for byte the same, and the upgrade stops                                        | 2, 6             |
| 4   | rehearsal | a failed `migrate` leaves the old schema; the old image starts with no restore and has the edit                                        | 3, 6             |
| 5   | rehearsal | upgrade: the edit made just before the stop is there, and every seeded row                                                             | 5                |
| 6   | rehearsal | a failed restore leaves `opanel` serving the upgraded data                                                                             | 4, 6             |
| 7   | rehearsal | going back: the first edit is there, the second only in `opanel_replaced`; sign-in, a write, and the runtime role's rights             | 4, 5             |
| 8   | rehearsal | the times are printed; `opanel-app:local` is the image it was, after success and after a failure                                       | 7                |

Before the guide changes, the script runs once with today's order (back up, build, stop) and
must show the edit lost on going back: that is the red of tests 5 and 7, and its output goes
into the implementation record. Criterion 8 is the diff of doc 0006 and the gate.

## Risks and open questions

Questions for the owner, each with a recommendation:

1. **Where to restore when going back.** **Recommend: a second database on the same server,
   swapped by name (section 4).** Nothing is deleted, and no file or volume name changes.
   The audit suggests a separate volume, which also covers a damaged PostgreSQL, but needs
   the volume's name to become a setting; a lost or damaged server keeps the "new install"
   path.
2. **Rehearsing before the first tag.** **Recommend: from `4da0784`, now**, and move the
   variable to the first tag when there is one. The alternative is waiting for the tag, as
   the follow-up says, with the order corrected but not proved.
3. **Commands in the guide or a shipped script.** **Recommend: the guide, executed by the
   rehearsal**, so the operator sees each step and can stop. A script would be one command,
   but has to handle every install that is not the example.
4. **CI time.** **Recommend: its own job in the weekly image workflow and on its paths**, so
   it adds a machine rather than minutes to the existing job. It builds two images.

Risks:

- **The outage grows** by the time of a backup, because it now happens after the stop. That
  is the price of losing nothing; the rehearsal measures it on a small database only.
- **The guide becomes executable**, so a wording change can break the job. The named blocks
  keep that to the commands.
- **The throwaway migration of test 4** exists only in the rehearsal's clone.
- **Not covered:** installs outside the example Compose file, a PostgreSQL major upgrade,
  large databases, a host that loses power during the swap.

## Deviations from the approved spec

Deviations 1 to 3 were chosen by the owner on 2026-11-30 ("Accept all three"), from probes of
the approved text; sections 2, 3, 4 and 6 above are corrected to match.

1. **Maintenance is paused before the build**, not before the stop, and before going back too;
   the guide also lists the runs in progress. Compose runs `migrate` before any `run --rm app`,
   from the image that has the name: in the probe one maintenance run after the build took the
   database from 26 to 30 migrations, under the old app and before any backup. `stop app` does
   not stop a run in progress either. The rehearsal runs maintenance after every step unless it
   is paused, and ends by showing the early migration.
2. **An abandoned upgrade gives back the checkout and the image before `start app`.** The spec's
   `start app` alone left the new image with the name, for the next run to migrate with.
3. **The backup block** has `set -C`, `&&` and `test ! -e "$backup.part"`. `mv -n` exits 0 when
   it skips (GNU coreutils 8.32), and `set -e` is ignored inside `( … ) && next`.

Also, within the approved text:

4. `run --rm migrate` and `up -d` are two blocks, so a pasted failure does not go on to `up -d`.
5. The swap is refused whole while a session is open on `opanel`; the guide says to close it.
6. The throwaway migration's image is built on the new image by a `Dockerfile` of the rehearsal's
   clone, so it costs a layer and not a third build; a commit that does not build rehearses a
   failed build.
7. "Restoring into a new install" also names its backup by variable, and the guide's
   introduction counts two procedures CI does not rehearse.

## Follow-ups

- `maintenance` and `recover-admin` with `run --rm --no-deps app` would never migrate, whatever
  the operator forgot (deviation 1). Recorded in the index by the coordinating session.
- `opanel-*.dump` is in neither `.gitignore` nor `.dockerignore`: a backup left in the checkout
  (as the old `opanel-backup.dump` was) enters the build's context and cache, not the image.

- `search-flow.spec.ts:138` can read the URL before the sort reaches it: the rows already stand
  in the expected order by the default sort, so its `expect.poll` waits for nothing.

## Implementation record

- The claims of section 1, run on a throwaway install of `4da0784` (Docker 29.9.1, Compose
  5.6.0, PostgreSQL 18.7):
  - one transaction: with 0026 to 0029 pending and a throwaway one that updates, creates a table
    and divides by zero, `migrate` exits 1 and leaves 26 migrations, no table and no write; the
    old image starts on it with no restore;
  - `pg_restore -f /dev/null` refused 1583 of 1583 cut points of an 82 155-byte archive (every
    997 bytes, and each of the last 1500); `--list` accepted 6;
  - a restore into a second database has the owner, collation, encoding, relation, schema and
    default rights and triggers of the first;
  - the swap succeeded 5 of 5 with the Compose health check and a busy `pg_isready` loop running;
  - what can write or migrate between the stop and the end: `run --rm app` (deviation 1), and a
    run in progress. Docker documents that `restart: unless-stopped` does not start a stopped container; `start app`
    starts the old container and the old `migrate`, and `run --rm migrate` starts no app. A
    restart of the Docker daemon or the host was not tried on this machine.
- Red, today's order (back up, build, stop; a temporary copy of the script, on `7a0e9ba`): the
  edit accepted after the build read "Edited just before the stop" after the upgrade and
  "The parent" after going back: "FAIL: the edit accepted before the stop is LOST".
- Red, the script on the old guide: "the guide has 0 blocks named "upgrade-runs", not one". The
  six guide tests failed before the guide changed.
- Red, one deviation undone at a time, on `7a0e9ba`:
  - no pause: "after the build: the database has 30 migrations, not 26";
  - `start app` alone: "after a failed build: the checkout is not the old revision";
  - the spec's first backup block: "a backup took the name of another"; without `&&`: "a bad
    backup succeeded inside '( ... ) && next'"; without `set -C`: "a backup overwrote one being
    written"; with `--list` for `-f /dev/null`: "a backup truncated with 'head -c -1' was
    accepted".
- Found by the rehearsal itself: `docker compose ps` does not list a run in progress; the guide
  uses `ps -a`.
- Rehearsal, every local run by commit (Windows 11, Git Bash):
  - `265875c`, twice (today's order and the guide's): failed on a bug of the script's own rights
    query. `d25aedc`, today's order: the build of the new image failed for a reason not kept,
    since the trap's output went to a file; `9878046` fixes that, and the same build succeeded
    in every later run. `8a85429`: red on the old guide. `d4b5211`: failed on `ps` without `-a`.
  - `ecd735c`: green, upgrade 21 s, going back 19 s. `7a0e9ba`: the seven reds above.
  - `9878046`: green twice in a row from clean: the upgrade stopped the app for 25 s and 21 s,
    going back for 20 s and 19 s, of which the restore about 3 s.
- Cleanup: after those two successes, and after each failure above that had started, the
  script's own check found no container, volume, network or image left and
  `opanel-app:local` still the image it was (`sha256:8cd936cc…`), as `docker ps`, `docker volume
ls` and `docker images` showed afterwards. The build cache keeps its layers, as with the other
  scripts.
- Refusals: with a leftover volume of its project it stops and leaves it; with
  `COMPOSE_PROJECT_NAME` another name, or unset, it stops before touching Docker ("Compose
  resolves to 'opanel opanel_db-data'").
- Gate, every full run, on `552fd12` (Windows 11, PostgreSQL on port 5433, `origin/main` at
  `67cc541` taken in):
  - 2026-11-30 14:35 UTC: `pnpm check` passed; `pnpm test` 3117 of 3117; `pnpm test:e2e` 149 of 150. `search-flow.spec.ts:144` read `sort` as `null`: the race in the follow-ups, in a test
    and code this branch does not touch. Alone, 12 of 12 repeats passed.
  - 2026-11-30 14:49 UTC, same commit: `pnpm check` passed; `pnpm test` 3117 of 3117;
    `pnpm test:e2e` 150 of 150.
  - No `opanel_audit_*` database appeared in the PostgreSQL log. Commits after `552fd12` change
    only this record.
