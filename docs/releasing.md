# Releasing Symdeck

The checklist for releasing a version (canonical doc
[0007](canonical/0007-releases-and-versioning.md), WS-196). Only the owner merges the release
pull request and runs the release workflow; a contributor or a session prepares steps 1 and 2. `X.Y.Z` below is the version: `X.Y.Z` for a release, `X.Y.Z-rc.N` for a release
candidate.

## Before you start

- **The number.** Read "Unreleased" in `CHANGELOG.md` against doc 0007 section 1: a
  breaking change to `/api/v1` or to the MCP tools is a MAJOR; anything with a migration, a
  new endpoint or a new feature is at least a MINOR; a PATCH holds fixes only and never a
  migration. A release candidate (`-rc.N`, `N` from 1) comes before a release when the
  release needs trying first, as `1.0.0` does.
- **The rules the workflow keeps.** A release is an annotated tag `vX.Y.Z` on a commit of
  `main` (or of `release/X.Y` for a patch, "Patch an older release") with every check green.
  Only the release workflow creates a `v*` tag, and nobody can move or delete one.
- **What you need.** The GitHub CLI (`gh`), signed in as the owner; a clone with its tags;
  Docker, for step 8.

## 1. Choose the commit

The newest commit of `main`, normally, with every check green. The workflow reads both the
commit's check runs and its commit statuses, so read both:

```bash
git fetch origin --tags
gh api repos/Magalvo/Symdeck/commits/main/check-runs --jq '.check_runs[] | "\(.conclusion) \(.name)"'
gh api repos/Magalvo/Symdeck/commits/main/status --jq '.statuses[] | "\(.state) \(.context)"'
```

Merge nothing else into `main` between the release pull request and the run: the run
releases the commit at the tip of the branch it runs from.

## 2. Open the release pull request

From a branch `release-pr/X.Y.Z` off that commit (off `origin/release/X.Y` for a patch of an
older release, "Patch an older release"):

```bash
git switch -c release-pr/X.Y.Z origin/main
pnpm exec tsx scripts/release-cli.ts prepare X.Y.Z
pnpm openapi:generate
git diff --stat
```

`prepare` writes the version into `package.json` and `mcp/package.json`, and the changelog:
a release moves "Unreleased" under `## X.Y.Z` and leaves an empty "Unreleased" above it; a
release candidate copies "Unreleased" under `## X.Y.Z-rc.N` and leaves it as it is, so the
release that follows still lists everything. `pnpm openapi:generate` writes the version into
the OpenAPI document. `git diff --stat` must list these four files and nothing else:

- `package.json`
- `mcp/package.json`
- `docs/api/openapi.json` (only its `info.version`)
- `CHANGELOG.md`

Read the new section as an operator would, "Before you upgrade" above all: every step beyond
the operations guide must be there. Commit as `chore(release): X.Y.Z`, push, and open the
pull request: its body says the version and why that number, and holds the section. A release
pull request has no work-item and adds no changelog line of its own.

## 3. Merge it

The owner merges it once `Quality gate` is green. Then wait until every check of the merge
commit on `main` has finished green, the image workflow's `Production image smoke test` and
`Upgrade rehearsal` included (the release pull request changes `package.json`, so they run):
the workflow refuses a commit with a check still running.

## 4. Dry run

```bash
gh workflow run release.yml --ref main -f version=X.Y.Z -f dry_run=true
gh run watch
```

The workflow is `.github/workflows/release.yml`. A dry run refuses or checks everything a
release does (the image built once, the example install, the proxy, backup and restore, the
upgrade rehearsals) and publishes nothing. It must end green with `Release: publish`
skipped. Its summary names the tag, the commit and the image it would publish: check they
are the ones you mean. If it refuses, see "When a release fails partway".

## 5. Release

```bash
gh workflow run release.yml --ref main -f version=X.Y.Z -f dry_run=false
gh run watch
```

The publish job runs in the environment `release`, the only place its deploy key can be
read. It publishes in this order: a draft GitHub release, the image `ghcr.io/magalvo/symdeck`
`X.Y.Z`, its provenance attestation, the tag `vX.Y.Z`, the release made public, and last the
image tag `X.Y` (a release only).

## 6. Check it

```bash
git fetch origin --tags
git cat-file -t vX.Y.Z
git rev-list -n 1 vX.Y.Z
gh release view vX.Y.Z
docker buildx imagetools inspect ghcr.io/magalvo/symdeck:X.Y.Z
docker buildx imagetools inspect ghcr.io/magalvo/symdeck:X.Y
gh attestation verify oci://ghcr.io/magalvo/symdeck:X.Y.Z --repo Magalvo/Symdeck
```

- The tag is `tag` (annotated) and points at the merge commit of step 3.
- The release's text is the changelog's section, then the image by tag and digest. A
  release candidate is a pre-release; a release is Latest, unless it patches an older line.
- `X.Y.Z` and, for a release, `X.Y` have the digest the release's text names. `X.Y` is never
  moved for a candidate, and there is no `latest`.
- The image's label `org.opencontainers.image.version` says `X.Y.Z`
  (`docker inspect --format '{{ index .Config.Labels "org.opencontainers.image.version" }}'`
  after a `docker pull`).
- The attestation verifies.

## 7. The first publish only

- The first publish creates the package `symdeck` as private. In the package's settings,
  Danger Zone, "Change visibility", make it public; then check that `docker pull` of the
  image works signed out (`docker logout ghcr.io` first).
- Once the workflow has tagged `1.0.0-rc.1`, remove the Repository admin bypass from the
  ruleset "who creates release tags", so the deploy key is its only bypass (doc 0007 section
  4). Until then a first release that fails after the tag for a reason of the workflow's can
  be finished by hand.

## 8. Install it

With the operations guide's own commands ([`operations.md`](operations.md)), on a host or a
Compose project of its own: the guide's commands carry no project name, so set
`COMPOSE_PROJECT_NAME` (and `OPANEL_PORT`) if this host already runs an install.

- "Install", from a release: check out `vX.Y.Z`, name the image from the release's text in
  `OPANEL_IMAGE`, start, sign in, and see the version at the foot of the account menu.
- From the second release on, "Upgrade" an install of the previous release to this one with
  the guide, then "Going back", then upgrade again. For `1.0.0`, that install is the one of
  `1.0.0-rc.1`.

Something found here is fixed by a work-item on `main`, then the next candidate.

## When a release fails partway

Where it stopped decides what to do:

- **Refused** (`Release: refusals` failed): it lists every reason at once. Fix each (a pull
  request, or waiting for a check), and run again. Nothing was built or published.
- **A check failed** (the image, the example install, the proxy, backup and restore, an
  upgrade rehearsal): nothing was published. The fix is a work-item on `main`; its changelog
  line goes under the pending version's section, because that version is not released yet.
  For a release candidate it goes in both, that section and "Unreleased", which the release
  that follows moves. Then run again for the same version, from the new commit, from step 4.
- **Publishing failed before the tag**: the workflow deleted the draft release and the image
  it pushed. Check that both are gone (`gh release list`, and the package's versions in its
  settings); delete by hand what its error names. On the first publish the image is its
  package's only version, which GitHub will not delete, and the run says so: delete the
  package `symdeck` itself (its settings, Danger zone, "Delete this package"). Then run again
  for the same version.
- **Publishing failed after the tag**: the tag exists and stays. Never run again for this
  version (it refuses: the tag exists), and never touch the tag. Finish by hand with the
  commands the run printed: make the release public (`gh release edit vX.Y.Z --draft=false`
  with the Latest flag the run printed: `--latest` for a release newer than every release,
  `--latest=false` for a candidate or a patch of an older line, never left out, as GitHub
  would then make it the latest), and, for a release, copy the image to `X.Y`. Then check as
  in step 6.

## A wrong release

A tag on the wrong commit, a broken image or wrong notes is never fixed by moving or
deleting the tag; the ruleset forbids it anyway. Release the next version with the fix
(`-rc.N+1` for a candidate, `X.Y.Z+1` for a release), and add a first line to the wrong
release's text on GitHub naming the version that replaces it. Its image stays in the
registry, as every release's does.

## Patch an older release

A `release/X.Y` branch exists only for a security or data-loss fix of the latest minor
release, while `main` holds changes that are not ready to ship (doc 0007 section 10).
Otherwise the fix ships from `main` as the next release.

1. **Cut the branch once**, from the tag `vX.Y.0`; if it exists, use it as it is:

   ```bash
   git fetch origin --tags
   git push origin 'vX.Y.0^{commit}:refs/heads/release/X.Y'
   ```

   The first time, the owner adds `refs/heads/release/*` to the targets of the ruleset that
   protects `main` (pull requests only, `Quality gate` required, up to date, no force-push,
   no deletion). `ci.yml` already runs on a push to `release/**`, so each commit there gets
   its `Quality gate`.

2. **The fix lands on `main` first**, as any work-item, with its changelog line under
   "Unreleased". No fix exists only on a release branch.

3. **Take it onto the release branch** by a pull request into `release/X.Y`:

   ```bash
   git switch -c fix/X.Y-<slug> origin/release/X.Y
   git cherry-pick -m 1 <the fix's merge commit on main>
   ```

   Its changelog line comes with it, under the release branch's "Unreleased".

4. **Release it** as above, with `release/X.Y` in place of `main`: the release pull request's
   branch starts from and targets `release/X.Y`, and the runs are
   `gh workflow run release.yml --ref release/X.Y -f version=X.Y.Z ...`. The workflow allows
   only a patch (`Z` above 0, not a candidate) of `X.Y` there, and the environment `release`
   lets `release/*` read its deploy key. A patch of an older line does not take the Latest
   badge.

5. **Afterwards, on `main`**, a docs pull request copies the `X.Y.Z` section into `main`'s
   changelog, in version order, and removes from "Unreleased" the lines that shipped in it.
   `main`'s version stays as it is.
