# WI-196 — Releasing a release

- Status: Draft
- Work-track: [WT-15](../work-tracks/WT-15-releases.md), item E (decisions 4, 5 and 9)
- Depends on: [WI-152](WI-152-compose-projects.md), [WI-195](WI-195-release-workflow.md)
- Work-spec: [WS-196](../work-specs/WS-196-releasing.md)

## What to build

`docs/releasing.md` is the checklist the owner follows to release a version: choose the
commit, open a release pull request (version and changelog only), merge it, run the
release workflow, check the GitHub release and the image, install it with the guide. It
says when a `release/X.Y` branch is cut and how a patch reaches it. Then `1.0.0-rc.1` and
`1.0.0` are released by following it.

## Acceptance criteria

- [ ] To be written with the work-spec, from WT-15 decisions 4, 5 and 9 and its exit
      criteria.

## Notes

The owner decided on 2026-12-07 that `1.0.0-rc.1` waits for WT-22 (WI-189 and WI-190), so
the checklist can be written and merged first, and the releases follow it afterwards.
