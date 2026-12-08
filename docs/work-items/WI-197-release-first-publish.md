# WI-197 — The release workflow's first publish

- Status: Draft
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

- [ ] To be written with the work-spec.
