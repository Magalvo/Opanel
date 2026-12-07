# 0007 — Releases and versioning

- Status: Approved (2026-12-03, by the owner with WT-15 and its proposal P1)
- Related: [WT-15](../work-tracks/WT-15-releases.md) (decisions 1 to 9 and 12),
  [0004](0004-api-conventions.md) (section 8), [0005](0005-mcp-server.md),
  [0006](0006-operations.md) (sections 3 and 6)

Symdeck has numbered releases. `main` is where development happens; a release is a tag on a
commit of `main` that passed every check, with release notes and a published image. This
doc says what a number means and how a release is made. WI-153 wrote it; WI-195 (WT-15
item D) built the release workflow and the published image it describes, and item E makes
the first release.

## 1. Version numbers

Semantic Versioning, `MAJOR.MINOR.PATCH`, for Symdeck as a whole: the app, its API and the
MCP server. From `1.0.0` on:

- **MAJOR**: a breaking change to `/api/v1` or to the MCP tools (which also needs
  `/api/v2`, doc 0004 section 8), or an upgrade that the operations guide cannot do from the
  previous major version's last release.
- **MINOR**: anything new that keeps the promise of section 8: features, new endpoints and
  fields, migrations.
- **PATCH**: fixes only, and never a migration, so going back between two patches of one
  minor version is starting the other image. A fix that needs a migration ships in the next
  minor version.
- A **release candidate** is `X.Y.Z-rc.N`, `N` from 1. It makes no promise.

Numbers have no leading zeros. `0.0.0` is the number before the first release.
`scripts/versions.ts` holds these rules.

## 2. One number

The app, its OpenAPI document and the MCP package always carry the same version.
`package.json` holds it; `mcp/package.json` repeats it, and a test fails when they disagree.
Nothing else stores it: the app reads it through `src/lib/version.ts`, the OpenAPI document
and the MCP server from their `package.json`.

## 3. Where the version shows

- In the image's `org.opencontainers.image.version` label, from the `OPANEL_VERSION` build
  argument, which the image workflow and the release workflow pass from `package.json`. A
  build without it has an empty label.
- In the OpenAPI document's `info.version`.
- In the MCP server's `User-Agent`.
- To signed-in people, at the foot of the account menu.

`GET /api/v1/health` does not show it: it is public, and a public endpoint must not expose
internal detail (`AGENTS.md` hard rule 6).

## 4. Branches and tags

- `main` is development and is always green. It takes changes only by pull request, as
  merge commits, when the check `Quality gate` is green on a branch up to date with `main`;
  it is never pushed to, force-pushed or deleted (a GitHub ruleset, WS-194).
- A release is an annotated tag `vX.Y.Z` on a commit of `main`.
- A tag `v*` is never moved or deleted, by anyone: a ruleset forbids it with no bypass. A
  wrong release is fixed by releasing the next version.
- Only the release workflow creates a tag `v*` (section 6): the second ruleset, "who creates
  release tags", restricts creation and lets a deploy key bypass it. The workflow's publish
  job pushes the tag with the repository's one write deploy key, whose private key is the
  secret `RELEASE_TAG_KEY` of the environment `release`, readable only by jobs on `main` or
  `release/*`. GitHub Actions itself cannot bypass a ruleset of a repository a personal
  account owns (WS-195 section 2). The Repository admin bypass stays until the workflow has
  tagged `1.0.0-rc.1`, so the owner can finish a first release by hand; then it goes
  (WT-15 item E).
- A branch `release/X.Y` is created from the tag `vX.Y.0` only when a patch must ship while
  `main` has changes that are not for it (section 10). When the first one is cut, the owner
  adds `refs/heads/release/*` to the targets of the ruleset of `main`, and `ci.yml` runs on
  a push to `release/**`, so its commits get their `Quality gate` (WS-196).
- A fix lands on `main` first and is then cherry-picked onto the release branch, so no fix
  exists only in an old version.

## 5. Release notes

`CHANGELOG.md` at the root of the repository, newest first, one section per version, with
an "Unreleased" section at the top. Each section has five headings, in this order:

- **Before you upgrade**: any step beyond the operations guide, as a list, or "Nothing.";
- **Added**, **Changed**, **Fixed** and **Security**.

Each line names its work-item or work-track. A work-item's pull request adds its line to
"Unreleased", so the notes are written with the change, not reconstructed at release time;
docs-only changes, index commits and test fixes add none. A release moves "Unreleased" under
its version, and the GitHub release's text is that section. A release candidate copies
"Unreleased" under its version and leaves it, so the release that follows still lists
everything it brings (WS-196); `scripts/release-cli.ts prepare` makes either edit.
`scripts/changelog.ts` checks these rules, finds a version's section and prepares a
release's changelog.

## 6. The release workflow

A manual GitHub Actions workflow, run by the owner with a version. It refuses unless the
version follows section 1, is not already released, matches `package.json` and has a
section in `CHANGELOG.md`, and the commit is on `main` (or on `release/X.Y` for a patch of
`X.Y`) with every check of that commit green.

It then builds the image once, runs the image workflow's checks on that image, including
the upgrade rehearsal from the previous release, and only then pushes the image, creates
the tag and creates the GitHub release. A failure leaves no tag, no image and no release.

It is `.github/workflows/release.yml` (WS-195), and `scripts/release.ts` holds its rules:

- A **dry run**, the default, refuses or checks and rehearses, and publishes nothing. A pull
  request that changes the release's files runs one, which only reports the refusals.
- The image is built once and pushed to a registry inside the run; every check, the
  example install's smoke test included, pulls it from there by tag and digest, and the
  same digest is published.
- It publishes in this order: a draft GitHub release; the image `X.Y.Z`, with the digest
  that was checked; its provenance attestation; the annotated tag `vX.Y.Z`; the release
  made public, its text the changelog's section and the image's reference by tag and
  digest; last, the image tag `X.Y`. A failure before the tag deletes the draft and the
  image it pushed. The tag cannot be removed (section 4), so a failure after it prints the
  commands that finish the release by hand.

## 7. The published image

`ghcr.io/magalvo/symdeck` (the published name follows doc 0011, as the packages do; WS-195),
tagged `X.Y.Z` and `X.Y`, never `latest`, for `linux/amd64`, with GitHub's build provenance
attestation. A release candidate is tagged only `X.Y.Z-rc.N`: `X.Y` names a release. The
example install pulls a release's image by tag and digest, named in `OPANEL_IMAGE`;
building from a checkout stays possible and documented. Going back is starting the previous
release's image, which the registry keeps.

## 8. The compatibility promise

From `1.0.0`, within one major version:

- the API changes only as doc 0004 section 8 allows;
- MCP tool names and inputs change only by adding;
- an install upgrades from any earlier release of the same major version directly to a
  later one;
- an operator never needs a step that the version's "Before you upgrade" does not list.

CI rehearses the upgrade from the previous release and from `X.0.0`. Before `1.0.0`
nothing is promised.

## 9. Releasing

`docs/releasing.md` is the checklist (WT-15 item E): choose the commit, open a release pull
request (the version and the changelog only), merge it, run the workflow, check the GitHub
release and the image, install it with the operations guide. Only the owner runs the
workflow and merges the release pull request; a contributor prepares the pull request and
the notes.

## 10. Reporting a vulnerability

`SECURITY.md` says how to report one privately, through GitHub's private vulnerability
reporting, never in a public issue. Only the latest minor release gets fixes. A
`release/X.Y` branch is created only for a security or data-loss fix when `main` has
unreleased changes that are not ready to ship.
