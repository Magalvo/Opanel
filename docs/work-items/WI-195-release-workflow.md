# WI-195 — The release workflow and the published image

- Status: Done (approved by the owner on 2026-12-07, with WS-195 and its questions 1 to 4
  as recommended)
- Work-track: [WT-15](../work-tracks/WT-15-releases.md), item D (decisions 6 to 8)
- Depends on: [WI-194](WI-194-protect-main-and-tags.md), [WI-153](WI-153-one-version.md)
- Work-spec: [WS-195](../work-specs/WS-195-release-workflow.md)

## What to build

The owner runs one manual GitHub Actions workflow with a version. It checks the version
and the commit, builds and checks the image, then pushes the image to the GitHub Container
Registry, creates the `v*` tag and creates the GitHub release; a failure leaves none of
them. The operations guide installs and upgrades from a published release.

## Acceptance criteria

- [x] `.github/workflows/release.yml` runs only by hand (`workflow_dispatch`) with a
      `version` and a `dry_run` choice that is on by default, and, on a pull request that
      changes it or its scripts, as a dry run that publishes nothing.
- [x] It refuses, before it builds anything, and names every reason: a version that breaks
      doc 0007 section 1; a version already released (a `v*` tag, a GitHub release or an
      image tag); a version not newer than every release of its `MAJOR.MINOR`; a version
      that differs from `package.json` or `mcp/package.json`; no section for it in
      `CHANGELOG.md`, or a changelog that breaks doc 0007 section 5; a run from a ref other
      than `main`, or than `release/X.Y` for a patch (`Z > 0`, not a release candidate) of
      `X.Y`; a commit with a check that is not green, or without a green `Quality gate`.
      Each rule is a unit test of `scripts/release.ts`.
- [x] It builds the image once, for `linux/amd64`, with the version in its label, and runs
      the image workflow's checks on that image, pulled by tag and digest from a registry
      inside the run: the smoke test, the proxy, the backup and restore, and the upgrade
      rehearsal from the previous release and from `X.0.0` (from the rehearsal's fixed
      commit while there is none).
- [x] Only then it publishes, in this order: a draft GitHub release; the image, with the
      tested digest, as `<image>:X.Y.Z`; GitHub's build provenance attestation; the
      annotated tag `vX.Y.Z` on the commit; the release made public, its text the
      changelog's section and the image's reference by tag and digest; last, `<image>:X.Y`
      (never for a release candidate; never `latest`). A failure before the tag deletes the
      draft and the pushed image version; a failure after it prints the commands that
      finish the release.
- [x] How the workflow creates a `v*` tag was tested on a throwaway tag outside `v*`, under
      a test ruleset, and WS-195 records the result; the "who creates release tags" ruleset
      names the workflow's actor (the owner's change), and doc 0007 section 4 says so.
      (The actor is the deploy key of the environment `release`, WS-195 section 2a; the
      owner adds it before this item's pull request merges.)
- [x] The example install takes its image from `OPANEL_IMAGE`; with a published reference
      it pulls and never builds. The operations guide installs a release by tag and digest,
      upgrades from one release to a later one, and goes back by starting the previous
      release's image; building from a checkout stays documented. CI rehearses the guide's
      upgrade and going back from both a published image and a build.
- [x] Docs 0006 (sections 3 and 6) and 0007 (sections 4, 6 and 7) say what was built;
      `CHANGELOG.md` has one line for this item under "Unreleased".

## Notes

The "who creates release tags" ruleset lets only Repository admins create a `v*` tag
(WI-194). This item tests how the workflow can create the tag, on a throwaway tag, and
replaces that bypass with the workflow.

No real release is published here: `1.0.0-rc.1` is item E. The first publish creates the
container package, which GitHub makes private; the owner makes it public then (item E).
