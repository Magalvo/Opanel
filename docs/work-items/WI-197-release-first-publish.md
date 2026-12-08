# WI-197 — The release workflow's first publish

- Status: Done (approved with WS-197 by the owner on 2026-12-08; done on 2026-12-08)
- Work-track: none (a small change; WT-15 is the context)
- Depends on: [WI-195](WI-195-release-workflow.md), [WI-196](WI-196-releasing.md)
- Work-spec: [WS-197](../work-specs/WS-197-release-first-publish.md)

## What to build

The first real run of the release workflow, for `1.0.0-rc.1` on 2026-12-08 (run
48059883860), failed before the tag: `actions/attest-build-provenance` with
`push-to-registry: true` stopped with "No credentials found for registry ghcr.io", because
the job signs in with `skopeo login`, whose credentials the action does not read. Its
cleanup deleted the draft release but could not delete the pushed image: GitHub refuses to
delete the last tagged version of a package. After this item, a release run attests the
image it pushed, and a cleanup on the first publish says plainly what the owner deletes.

## Acceptance criteria

- [x] The publish job signs in to `ghcr.io` with `docker login`, so Docker's
      `~/.docker/config.json` holds the credentials `actions/attest-build-provenance` reads,
      before it drafts the release; the token goes on standard input, never on a command
      line.
- [x] The publish job refuses to start publishing, before the draft release, when Docker's
      config holds no `ghcr.io` entry the action can read; the refusals job checks the same,
      so a dry run fails on it too.
- [x] The cleanup before the tag decides what to delete from the package's versions with a
      tested function of `scripts/release.ts`: this run's image and the untagged versions
      pushed since the draft, or, when those are every version of the package (a first
      publish), nothing, saying that the owner deletes the package itself and how.
- [x] `docs/releasing.md` "When a release fails partway" says what to do when a first
      publish fails before the tag: delete the package `symdeck` in its settings, then run
      again.
- [x] The workflow's text tests and the checklist's tests cover each of the above.
