# WI-164 — Problem catalogue, derived codes and factories

- Status: Done (with WT-19, approved by the owner on 2026-12-04; done on 2026-12-04)
- Work-track: [WT-19](../work-tracks/WT-19-problem-catalogue.md), item A
- Depends on: none
- Work-spec: [WS-164](../work-specs/WS-164-problem-catalogue-core.md)

## What to build

Every **Problem code** lives in one **Problem catalogue**. The typed code list is derived
from the catalogue’s keys. Each error factory takes its status, code and default detail
from that entry (Retry-After and `current` only as flags on the entry; seconds and which
entity fills `current` stay at the call site / contract). On-the-wire failures look the
same as today.

## Acceptance criteria

- [x] A single **Problem catalogue** holds every current **Problem code**, each with HTTP
      status, default detail and documentation sentence, and optional Retry-After / `current`
      flags as WT-19 decided.
- [x] `ProblemCode` / the exported code list are derived from the catalogue keys; a second
      hand-maintained list does not exist.
- [x] Every error factory’s status, code and default detail come from the matching catalogue
      entry; detail may still be overridden at the throw site without changing code or status.
- [x] Generic `conflict` remains available.
- [x] Seam 1 tests fail when an entry and its factory disagree, or when codes are not
      derived from the catalogue.
- [x] Existing API behaviour for the same codes stays unchanged (no new codes, no renames).

## Notes

- WT-19 decisions 1, 2, 6, 7 (slice 1) and 8 apply.
- Items B and C (WI-165, WI-166) can start once this is Done.
