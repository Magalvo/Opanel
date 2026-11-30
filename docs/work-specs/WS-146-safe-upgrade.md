# WS-146 — Upgrades and going back lose no accepted write

- Status: Approved (approved by the owner on 2026-11-30, questions 1 to 4 as recommended)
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
  set -euo pipefail
  umask 077
  backup="opanel-$(date -u +%Y%m%dT%H%M%SZ).dump"
  docker compose -f compose.production.yaml exec -T db pg_dump -U opanel -d opanel --format=custom >"$backup.part"
  docker compose -f compose.production.yaml exec -T db pg_restore -f /dev/null <"$backup.part"
  mv -n "$backup.part" "$backup"
  echo "Backup: $backup"
)
```

`pg_restore -f /dev/null` reads the whole archive, where `--list` reads only its contents
table. A `.part` file is never a backup. Scheduled backups still run while the app runs; the
guide says they are for disasters, and that an upgrade takes its own.

### 3. Upgrading

1. Keep the running image under its revision and build the new one, while the app runs:

   ```bash
   docker tag opanel-app:local "opanel-app:$(git rev-parse --short HEAD)"
   git fetch --tags
   git checkout <version>
   docker compose -f compose.production.yaml build
   ```

   The operator notes the old revision. A failed build changes nothing that runs.

2. Pause scheduled `maintenance` runs, and stop the app: `stop app`. No write is accepted
   from here on.
3. Back up (section 2), and stop here if it fails: `docker compose -f
compose.production.yaml start app` puts the old version back.
4. Migrate and start, as today: `run --rm migrate`, then `up -d`.
5. Check health, sign in and read a board before resuming `maintenance`.

### 4. Going back

- **`migrate` failed.** The database is as it was. Check out the old revision, give its
  image the name back (`docker tag opanel-app:<old revision> opanel-app:local`) and run
  `up -d`. The guide and doc 0006 say "all pending migrations run in one transaction".
- **The new version has started.** Everything written since the stop is lost from the
  database that will serve, so the guide asks the operator to decide early, and to try
  starting the new version again first when the fault is not in the data. Then:
  1. `stop app`.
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
- Section 6: the order of section 3; "all pending migrations run in one transaction, so a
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
