# WI-195 — The release workflow and the published image

- Status: Draft
- Work-track: [WT-15](../work-tracks/WT-15-releases.md), item D (decisions 6 to 8)
- Depends on: [WI-194](WI-194-protect-main-and-tags.md), [WI-153](WI-153-one-version.md)
- Work-spec: [WS-195](../work-specs/WS-195-release-workflow.md)

## What to build

The owner runs one manual GitHub Actions workflow with a version. It checks the version
and the commit, builds and checks the image, then pushes the image to the GitHub Container
Registry, creates the `v*` tag and creates the GitHub release; a failure leaves none of
them. The operations guide installs and upgrades from a published release.

## Acceptance criteria

- [ ] To be written with the work-spec, from WT-15 decisions 6 to 8 and its exit criteria.

## Notes

The "who creates release tags" ruleset lets only Repository admins create a `v*` tag
(WI-194). This item tests how the workflow can create the tag, on a throwaway tag, and
replaces that bypass with the workflow.
