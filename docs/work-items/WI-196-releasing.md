# WI-196 — Releasing a release

- Status: Done (approved by the owner on 2026-12-07, with WS-196 and its questions 1 to 4
  as recommended; done on 2026-12-07)
- Work-track: [WT-15](../work-tracks/WT-15-releases.md), item E (decisions 4, 5 and 9)
- Depends on: [WI-152](WI-152-compose-projects.md), [WI-195](WI-195-release-workflow.md)
- Work-spec: [WS-196](../work-specs/WS-196-releasing.md)

## What to build

`docs/releasing.md` is the checklist the owner follows to release a version: choose the
commit, open a release pull request (version and changelog only), merge it, run the
release workflow, check the GitHub release and the image, install it with the guide. It
says when a `release/X.Y` branch is cut and how a patch reaches it. Then `1.0.0-rc.1` and
`1.0.0` are released by following it, in release pull requests of their own (WS-196
section 4).

## Acceptance criteria

- [x] `docs/releasing.md` is the owner's checklist: choose the commit; open a release pull
      request that changes only `package.json`, `mcp/package.json`, `docs/api/openapi.json`
      (regenerated) and `CHANGELOG.md`; merge it and wait for every check of its commit;
      run `release.yml` as a dry run, then for real; check the tag, the GitHub release, the
      image's tags, label and attestation; on the first publish, make the package public
      and remove the admin bypass after `1.0.0-rc.1`; install with the guide, and upgrade
      from the previous release. It says what to do when a run is refused, when a check
      fails, when publishing fails before the tag and after it, and that a wrong release is
      fixed by the next version, never by moving its tag. A test checks it names the
      workflow's inputs, the release pull request's files, the image and the environment.
- [x] It says when a `release/X.Y` branch is cut (from `vX.Y.0`, for a security or
      data-loss fix only), how a fix lands on `main` first and is cherry-picked onto it,
      how the workflow releases a patch from it, and how its changelog section returns to
      `main`. `ci.yml` runs on a push to `release/**`, so such a commit gets its
      `Quality gate`, and a test checks it.
- [x] `tsx scripts/release-cli.ts prepare <version>` makes a release pull request's edits:
      both versions, and the changelog, where a release moves "Unreleased" under its
      version and a release candidate copies it; unit tests cover both and its refusals.
- [x] Doc 0007 sections 4 and 5 and `CONTRIBUTING.md` say what WS-196 decided.

## Notes

The owner decided on 2026-12-07 that `1.0.0-rc.1` waits for WT-22 (WI-189 and WI-190), so
the checklist is written and merged first, and the releases follow it afterwards, run by
the owner. WT-15's exit criteria are checked off after `1.0.0` (WS-196 section 4).
