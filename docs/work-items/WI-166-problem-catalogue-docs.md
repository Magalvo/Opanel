# WI-166 — Doc 0004 and agents guide track the catalogue

- Status: Done (with WT-19, approved by the owner on 2026-12-04; done on 2026-12-05)
- Work-track: [WT-19](../work-tracks/WT-19-problem-catalogue.md), item C
- Depends on: [WI-164](WI-164-problem-catalogue-core.md)
- Work-spec: [WS-166](../work-specs/WS-166-problem-catalogue-docs.md)

## What to build

Canonical doc 0004 section 4 and the agents guide’s named **Problem codes** track the
**Problem catalogue**. Sync tests fail when either drifts. The rule that codes are never
renamed or reused stays.

## Acceptance criteria

- [x] Doc 0004 section 4’s code tables match the **Problem catalogue** (generated or
      checked equal); base and specific codes are one catalogue.
- [x] The agents guide’s named codes are a subset of the catalogue.
- [x] Seam 3 tests fail on drift between the catalogue and those docs.
- [x] No intentional change to runtime API behaviour beyond what WI-164 already shipped.

## Notes

- WT-19 decisions 5 and 7 (slice 3) apply.
- Can proceed in parallel with WI-165 once WI-164 is Done.
