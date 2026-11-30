# WI-146 — Upgrades and going back lose no accepted write

- Status: Done (approved by the owner on 2026-11-30, with WS-146)
- Work-track: [WT-12](../work-tracks/WT-12-operations.md) (done; this corrects its upgrade
  procedure)
- Depends on: none. Its Docker rehearsal runs once no other session is running tests
- Work-spec: [WS-146](../work-specs/WS-146-safe-upgrade.md)

## Outcome

An operator who follows `docs/operations.md` takes the backup they would go back to after
the app has stopped accepting writes, never overwrites a good backup with a failed one, and
goes back without deleting the database they go back from. CI rehearses the procedure, from
an earlier version to this one and back.

## Acceptance criteria

- [x] The upgrade section keeps the running version's image, builds the new one while the
      app runs, stops the app, backs up, migrates and starts, in that order.
- [x] A backup is written to a new file, read in full, and only then given its final name; a
      failed or truncated one leaves the earlier backups as they were and stops the upgrade.
- [x] The guide says what to do when `migrate` fails (no restore is needed) and when the new
      version has run (restore), and that going back loses what was written after the stop.
- [x] Going back restores into a second database and swaps the names only once the restore
      has succeeded; the database it replaces is kept until the operator drops it.
- [x] A rehearsal upgrades an install seeded on commit `4da0784` to the current one and goes
      back, through the guide's own commands: an edit accepted just before the stop survives
      both, and an edit made after the upgrade is in the kept database only.
- [x] The rehearsal covers a failed `migrate`, a truncated backup and a failed restore.
- [x] The rehearsal runs in the image workflow, prints how long the app was stopped for the
      upgrade and for going back, and leaves the host's `opanel-app:local` tag as it was.
- [x] Doc 0006 sections 6 and 8 describe the new order; the full quality gate passes.

## Notes

- From the independent audit of 2026-11-28, finding D3.
- Findings D1 (shared volume name), D2 (script collisions) and D4 (readiness) are not part
  of this item.
