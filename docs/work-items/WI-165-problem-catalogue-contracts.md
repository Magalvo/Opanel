# WI-165 — Contracts and OpenAPI list catalogue codes

- Status: Done (approved with WT-19; done on 2026-12-05)
- Work-track: [WT-19](../work-tracks/WT-19-problem-catalogue.md), item B
- Depends on: [WI-164](WI-164-problem-catalogue-core.md)
- Work-spec: [WS-165](../work-specs/WS-165-problem-catalogue-contracts.md)

## What to build

Every multi-code error response on an **endpoint contract** lists **Problem codes** from
the **Problem catalogue**. OpenAPI descriptions are built from those entries. Hand-written
conflict prose maps and prose-only multi-code responses are gone. Versioned writes still
declare which entity fills `current` on the contract.

## Acceptance criteria

- [x] Every operation that can answer more than one problem under the same status declares
      an explicit list of catalogue **Problem codes** on its **endpoint contract**.
- [x] OpenAPI descriptions for those responses come from the catalogue; shared hand-written
      conflict prose maps are removed.
- [x] Versioned conflict responses still carry the contract’s entity for `current`; the
      catalogue only marks that `version_conflict` includes `current`.
- [x] Seam 2 tests (contract → OpenAPI document) fail when a listed code is missing from
      the catalogue or when descriptions are not taken from it.
- [x] On-the-wire **Problem codes** and bodies for existing operations stay the same.

## Notes

- WT-19 decisions 3, 4 and 7 (slice 2) apply.
- Can proceed in parallel with WI-166 once WI-164 is Done.
