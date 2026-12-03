# WT-15 — Releases

- Status: Approved by the owner on 2026-12-03: decisions 1 to 12, proposal P1 and questions
  1 to 7 as recommended.
- Canonical docs: a new doc 0007, "Releases and versioning" (proposal P1),
  [0004](../canonical/0004-api-conventions.md) (section 8: versioning),
  [0005](../canonical/0005-mcp-server.md) (the package's version),
  [0006](../canonical/0006-operations.md) (sections 3 and 6: the image, upgrades)

## Goal

Opanel has numbered releases. `main` stays where development happens; a release is a tag on a
commit of `main` that passed every check, with release notes and a published image. An
operator installs a release, upgrades from one release to a later one with the operations
guide, and knows what each number promises: which changes can break their agents, which
need a migration, and which they can take without reading anything. The first release is
`1.0.0`.

## Depends on

- **WT-12** (operations): the image, the example install, the upgrade and going-back
  procedure and its rehearsal in CI.
- Nothing else. The tracks and follow-ups still open do not block it (question 1).

## Starting point

Checked on 2026-12-03 against `main` (`1c11ae1`), by reading:

- No git tag and no GitHub release exist. `package.json` and `mcp/package.json` are both at
  version `0.0.0`, and both are `private`.
- The OpenAPI document takes its `info.version` from `package.json`
  (`src/lib/openapi/document.ts`), so it says `0.0.0`. The MCP server sends the version
  of `mcp/package.json` in `User-Agent` (`mcp/src/version.ts`). The app shows no version anywhere, and
  the image carries no version label.
- The image workflow (`.github/workflows/image.yml`) builds the image and checks it (smoke
  test, proxy, backup and restore, upgrade rehearsal) on pull requests, on `main` and weekly.
  It pushes the image nowhere: every install builds `opanel-app:local` from a checkout.
- The upgrade guide (`docs/operations.md`, "Upgrade") already says `git fetch --tags` and
  `git checkout <version>`, and tags the running image with its revision so it can go back.
  The rehearsal (`scripts/rehearse-upgrade.sh`) upgrades from commit `4da0784`, "to become
  the first tagged release once there is one".
- Doc 0004 section 8 says v1 may still change between commits until the first tagged
  release, and that the breaking-change rule applies from that release on.
- Development (`compose.yaml`) and the production example (`compose.production.yaml`) both
  name their Compose project `opanel`, so both use the volume `opanel_db-data`: on one
  Docker host either can start on the other's data (audit finding D1).
- `main` is not protected (audit finding D5): a red gate does not stop a merge, and anyone
  with write access can push to it or move a tag.
- There is no `CHANGELOG.md` and no `SECURITY.md`. The index's "Done" list and the
  work-items are the only record of what changed.

## In scope

- What a version number means, for the app, the API and the MCP server.
- One version, kept in one place, shown where people and agents can read it.
- Release notes, written as part of every release.
- A release workflow that checks, tags and publishes a version.
- The published image, and installing and upgrading from it.
- Patch releases of an older version.
- The two audit findings a release needs first: D1 (separate Compose projects) and D5
  (protect `main` and the release tags).
- `1.0.0-rc.1`, then `1.0.0`.

## Out of scope

- Any feature. WT-14 and the audit follow-ups ship as later releases (question 1).
- Release dates, a release cadence, or long-term support of old versions beyond question 6.
- Publishing the MCP server to npm. It stays a package an operator runs from the repository
  (doc 0005); its version follows the app's.
- Packages other than the image (Helm charts, distribution packages).
- Signing commits or tags.
- The other operations and CI findings (D2, D4, D6 to D9, N10): they stay follow-ups.

## Design decisions

1. **Semantic Versioning**, `MAJOR.MINOR.PATCH`, for Opanel as a whole. From `1.0.0` on:
   - **MAJOR**: a breaking change to `/api/v1` or to the MCP tools (which also needs
     `/api/v2`, doc 0004 section 8), or an upgrade that the guide cannot do from the
     previous major's last release.
   - **MINOR**: anything new that keeps the promise: features, new endpoints and fields,
     migrations.
   - **PATCH**: fixes only, with no migration (question 3), so going back between two
     patches of one minor is starting the other image.
   - A pre-release is `X.Y.Z-rc.N`. It makes no promise.
2. **One number.** The app, its OpenAPI document and the MCP package always carry the same
   version. `package.json` holds it; `mcp/package.json` repeats it, and a test fails when
   they disagree. Nothing else stores it: the OpenAPI document and the MCP server read it.
3. **Where the version shows.** In the image's `org.opencontainers.image.version` label, in
   the OpenAPI document, in the MCP server's `User-Agent`, and to signed-in people in the
   account menu. `GET /api/v1/health` stays as it is: it is public, and a public endpoint
   must not expose internal detail (`AGENTS.md` hard rule 6).
4. **Branches and tags.** `main` is development and is always green. A release is an
   annotated tag `vX.Y.Z` on a commit of `main`. A `release/X.Y` branch is created from the
   tag `vX.Y.0` only when a patch must ship while `main` has changes that are not for it
   (question 6). A fix lands on `main` first and is then cherry-picked onto the release
   branch, so no fix exists only in an old version.
5. **Release notes.** A `CHANGELOG.md` at the root, newest first, one section per version,
   with an "Unreleased" section at the top. Each section has "Before you upgrade" (any step
   beyond the guide, or "Nothing"), "Added", "Changed", "Fixed" and "Security", each line
   naming its work-item. A work-item's pull request adds its line to "Unreleased", so the
   notes are written with the change, not reconstructed at release time. A release moves
   "Unreleased" under its version; the GitHub release's text is that section.
6. **The release workflow.** A manual GitHub Actions workflow, run by the owner with a
   version. It refuses unless the version follows the rules above, is not already
   released, matches `package.json` and has a changelog section, and the commit is on
   `main` (or on `release/X.Y` for a patch of `X.Y`) with every check of that commit green.
   It then builds the image once, runs the image workflow's checks on that image, including
   the upgrade rehearsal from the previous release, and only then pushes the image, creates
   the tag and creates the GitHub release. A failure leaves no tag, no image and no release.
7. **The published image** (question 2): `ghcr.io/magalvo/opanel`, tagged `X.Y.Z` and
   `X.Y`, never `latest`, for `linux/amd64`, with GitHub's build provenance attestation.
   The example install pulls a release's image by tag and digest; building from a checkout
   stays possible and documented. Going back is starting the previous release's image,
   which the registry keeps.
8. **The compatibility promise.** From `1.0.0`, within one major version: the API changes
   only as doc 0004 section 8 allows; MCP tool names and inputs change only by adding; an
   install upgrades from any earlier release of the same major directly to a later one;
   and an operator never needs a step that the version's "Before you upgrade" does not
   list. CI rehearses the upgrade from the previous release and from `X.0.0`.
9. **Releasing a release.** `docs/releasing.md` is the checklist: choose the commit, open a
   release pull request (version and changelog only), merge it, run the workflow, check the
   GitHub release and the image, install it with the guide. Only the owner runs the
   workflow and merges the release pull request.
10. **D1: separate Compose projects** (question 5). Development's project becomes
    `opanel-dev` (volume `opanel-dev_db-data`); the production example keeps `opanel`, so
    no install's data moves. A developer's existing data stays in `opanel_db-data` until
    they move it with a documented command or drop it.
11. **D5: protect `main` and the release tags.** Before `1.0.0`, the owner turns on a GitHub
    ruleset: `main` takes changes only by pull request, with the gate's checks required,
    no force-push and no deletion; tags `v*` are created only by the release workflow and
    are never moved or deleted. The index commits of `AGENTS.md` section 4 then become
    one-file pull requests, merged at once, as that section already foresees.
12. **Reporting a vulnerability.** A `SECURITY.md` says how to report one privately
    (GitHub's private vulnerability reporting) and which versions get fixes (question 6).

## Proposed canonical changes

- **P1: a new canonical doc 0007, "Releases and versioning"**, holding decisions 1 to 9 and 12. Its number is reserved on `main` when item C starts.
- Doc 0004 section 8: the paragraph "Until the first tagged release" becomes the promise of
  decision 8, from `1.0.0`.
- Doc 0005: the MCP package's version is Opanel's (decision 2); its tools follow decision 8.
- Doc 0006 sections 3 and 6: the published image, and upgrades from release to release
  (decisions 7 and 8).
- `AGENTS.md` section 8 (Git conventions): a line on release notes and release branches;
  section 4: index commits by pull request once `main` is protected. `AGENTS.md` changes
  need the owner's approval, which approving this work-track gives for these two only.

## Work-items (outline)

Letters until each item starts; each gets its number on `main` when it starts, with its
work-spec.

| Item | Title                                                                                       | Depends on |
| ---- | ------------------------------------------------------------------------------------------- | ---------- |
| A    | Separate development and production Compose projects (D1), and moving a developer's data    | none       |
| B    | Protect `main` and the release tags (D5): the owner's ruleset, and the docs that follow     | none       |
| C    | One version: the test, the label, the account menu, `CHANGELOG.md`, doc 0007, `SECURITY.md` | none       |
| D    | The release workflow and the published image; the guide installs and upgrades from it       | B, C       |
| E    | `docs/releasing.md`, release branches, `1.0.0-rc.1` installed with the guide, then `1.0.0`  | A, D       |

A and C can be drafted together and built one after the other. B is mostly the owner's
action in GitHub's settings; its work-item records the rules and updates the docs.

## Exit criteria

- [ ] `v1.0.0` is an annotated tag on a commit of `main` whose checks all passed, created by
      the release workflow, with a GitHub release whose text is the changelog's `1.0.0`
      section.
- [ ] `ghcr.io/magalvo/opanel:1.0.0` exists, carries version `1.0.0` in its label and a
      provenance attestation, and the example install of the guide, pulling it by tag and
      digest, passes the smoke test in CI.
- [ ] CI rehearses the upgrade from the previous release to the commit under test, and
      going back, with the guide's own commands.
- [ ] The OpenAPI document, the MCP server's `User-Agent` and the account menu say `1.0.0`,
      and a test fails when `package.json` and `mcp/package.json` disagree.
- [ ] Development and the production example use different Compose projects and volumes.
- [ ] `main` accepts only pull requests with a green gate, and a `v*` tag cannot be moved or
      deleted.
- [ ] Doc 0007 exists, and docs 0004, 0005 and 0006 and `AGENTS.md` say what P1 lists.
- [ ] The full quality gate passes.

## Risks and open questions

Each question had a recommendation; the owner accepted all of them on 2026-12-03.

1. **What must land before `1.0.0`?** WT-14 (app tour, approved, not started) and the audit
   follow-ups are open. Recommendation: only this work-track. `1.0.0` is a promise about
   the API and upgrades, not about features; the tour can be `1.1.0`. The audit's
   "sprints of thousands of tasks" fails safely (it rolls back), so it does not block.
2. **Publish the image to a registry?** Recommendation: yes, to GitHub Container Registry,
   `linux/amd64` only, with a provenance attestation. Without it, every operator builds from
   source and going back depends on an image they kept themselves. `arm64` doubles the
   build time under emulation; add it when someone asks. Alternative: tags only, and
   operators keep building; then decision 7 and item D shrink.
3. **May a patch release contain a migration?** Recommendation: no. Then a patch is always
   safe to take and to undo by starting the other image; a fix that needs a migration ships
   in the next minor.
4. **First version: straight to `1.0.0`?** Recommendation: `1.0.0-rc.1` first, from the same
   workflow, installed and upgraded by the owner with the guide. If nothing is found,
   `1.0.0` is released from the same commit; otherwise the fix and `rc.2`.
5. **D1: which project is renamed?** Recommendation: development's, to `opanel-dev`.
   Production data never moves; a developer's local database is disposable, and the item
   documents copying it. Risk: a developer who keeps the old `opanel_db-data` volume and
   also runs the production example on the same host still meets the old collision until
   they drop it; the item's note says so.
6. **Which versions get fixes?** Recommendation: only the latest minor release. A
   `release/X.Y` branch is created only for a security or data-loss fix when `main` has
   unreleased changes that are not ready. `SECURITY.md` says this.
7. **Who releases?** Recommendation: only the owner runs the release workflow. A contributor
   (or the coordinator) prepares the release pull request and the notes.

- **Risk**: protecting `main` (item B) changes the coordinator's index commits into pull
  requests, one more step each. Accepted: `AGENTS.md` section 4 already describes it.
- **Risk**: the upgrade rehearsal is the longest CI job, and the release workflow runs it
  again. Accepted: a release is rare, and it is the check that matters most.
