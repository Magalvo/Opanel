# WI-152 — Separate development and production Compose projects

- Status: Done (approved by the owner on 2026-12-03, with WS-152; done on 2026-12-03)
- Work-track: [WT-15](../work-tracks/WT-15-releases.md), item A (decision 10, question 5);
  audit finding D1 of 2026-11-30
- Depends on: none
- Work-spec: [WS-152](../work-specs/WS-152-compose-projects.md)

## Outcome

Development and the example production install no longer share a Compose project, so on
one Docker host neither can start on the other's data.

Today `compose.yaml` (development and CI) and `compose.production.yaml` (the example
install) both say `name: opanel`. Both therefore use the volume `opanel_db-data` and the
container `opanel-db-1`: a developer who tries the example install on their machine starts
it on their development database, and an operator who runs `docker compose up -d` in the
install's checkout starts the development file on the production data.

After this item development's project is `opanel-dev` (volume `opanel-dev_db-data`). The
example install keeps `opanel`, so no install's data moves. A developer's existing data
stays in `opanel_db-data` until they move it with the commands `CONTRIBUTING.md` gives, or
drop it.

## Acceptance criteria

- [x] `compose.yaml` names the project `opanel-dev`, and `compose.production.yaml` still
      names it `opanel`; a test fails if either changes or if the two are the same.
- [x] `CONTRIBUTING.md` names the development volume `opanel-dev_db-data`, and a test fails
      if the name it gives is not the one `compose.yaml` resolves to.
- [x] `CONTRIBUTING.md` says how to move a development database from `opanel_db-data` to
      `opanel-dev_db-data`, or drop it, and warns that on a host that also runs the example
      install `opanel_db-data` is production's data and must not be touched. The commands
      are rehearsed on throwaway volumes, and the run is recorded in WS-152.
- [x] `docs/operations.md` names the example install's project and volume (`opanel`,
      `opanel_db-data`), says that a development checkout uses `opanel-dev`, and tells an
      operator to check the volume first on a host that ran development before this item.
- [x] Doc 0006 section 3 says that the two files are separate Compose projects.
- [x] CI's jobs that start `compose.yaml` pass unchanged.
- [x] The full quality gate passes.

## Notes

- Decisions for the owner are in WS-152, "Risks and open questions".
- No local volume or container of the owner's is moved, stopped or removed by this item
  without the owner's OK (`CONTRIBUTING.md`, "Your own resources only").
