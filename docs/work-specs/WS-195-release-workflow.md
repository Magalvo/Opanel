# WS-195 — The release workflow and the published image

- Status: Done (approved by the owner on 2026-12-07, with WI-195 and questions 1 to 4 as
  recommended)
- Work-item: [WI-195](../work-items/WI-195-release-workflow.md)
- Canonical docs: [0007](../canonical/0007-releases-and-versioning.md) (sections 4, 6 and
  7), [0006](../canonical/0006-operations.md) (sections 3 and 6),
  [0011](../canonical/0011-product-name.md) (decision 6); work-track
  [WT-15](../work-tracks/WT-15-releases.md) (decisions 4 and 6 to 8, item D)

## Approach

Doc 0007 sections 6 and 7 say what the workflow does; this spec says how. Read on
2026-12-07: WT-15, docs 0006, 0007 and 0011, `.github/workflows/image.yml`, the four
scripts it runs, `docs/operations.md`, `scripts/versions.ts`, `scripts/changelog.ts`, and
the "who creates release tags" ruleset (`gh api repos/Magalvo/Symdeck/rulesets/28936890`:
`creation` on `refs/tags/v*`, bypass `RepositoryRole` 5 only). No `v*` tag exists.

### 1. The image's name (question 1)

WT-15 decision 7 and doc 0007 section 7 say `ghcr.io/magalvo/opanel`; both predate the
rename. Doc 0011 does not name the published image:

- Decision 6 keeps `opanel` for identifiers an existing install or checkout already holds:
  the local image `opanel-app`, the Compose projects, the database, the `OPANEL_` prefix.
  Section 6 gives the reason: renaming them would hide a volume, sign people out or need a
  migration. A published image has no install yet, so that reason does not reach it.
- Decision 5 renamed what is published under a name, the packages: `symdeck`,
  `@symdeck/mcp`. The image is the other thing Symdeck publishes.
- Decision 8 keeps the repository's name, so `opanel` would match the repository, and the
  image's `org.opencontainers.image.source` label links the package to it either way.

So the doc implies `symdeck`, but does not settle it, and after `1.0.0` the name is part of
every install's `OPANEL_IMAGE`. Recommendation: **`ghcr.io/magalvo/symdeck`**. The text
below writes `<image>` for the answer.

### 2. How the workflow creates the tag (question 2)

GitHub's REST reference for rulesets lists the bypass actor types `Integration`,
`OrganizationAdmin`, `RepositoryRole`, `Team`, `DeployKey` and `User`; its guide lists
"GitHub Apps" as eligible for bypass. Neither page mentions GitHub Actions or
`GITHUB_TOKEN`. A workflow's `GITHUB_TOKEN` acts as the GitHub Actions app (id `15368`,
the `integration_id` of the `main` ruleset's required check), so the candidate is
`actor_type: Integration, actor_id: 15368`, which the API may or may not accept and
enforce.

**The test**, on this item's branch, with no `v*` tag ever created:

1. The owner creates a test ruleset: target `tag`, include `refs/tags/wi195-tag-test-*`,
   rule `creation`, no bypass.
2. A temporary job in this pull request (`permissions: contents: write`) pushes
   `wi195-tag-test-<run id>` with `GITHUB_TOKEN`. Expected: refused, which shows the
   token is subject to the ruleset at all.
3. The owner adds the bypass actor `Integration` `15368` to the test ruleset through the
   API (the settings page may not offer it). The job runs again. Expected: the tag is
   created; the job deletes it (the test ruleset forbids only creation).
4. The owner deletes the test ruleset; the temporary job is removed before the pull request
   is ready, and the runs' links go in the implementation record.

**What replaces the admin bypass**, depending on the result:

- **Works** (recommended): the owner adds `Integration` `15368` to "who creates release
  tags". No secret to keep or rotate. Its reach: any workflow run with `contents: write`
  could create a `v*` tag; pull requests from forks get a read-only token, every workflow
  here asks for `contents: read` except `release.yml`, and only the owner can add one, so
  this is as narrow as who can write to the repository.
- **Does not work**: a deploy key with write access, its private key a secret of an
  environment `release` limited to `main` and `release/*`, and the bypass actor
  `DeployKey`. Narrower (only the release job reads the key), but one secret and one
  environment for the owner to keep, and the docs do not say whether `DeployKey` covers
  every deploy key of the repository. A GitHub App owned by the owner is the same shape with
  more to set up.
- Either way the Repository admin bypass stays until item E's `1.0.0-rc.1` has been tagged
  by the workflow, then the owner removes it, so a first release that fails for a reason of
  the workflow's can still be finished by hand. Doc 0007 section 4 says this.

**Result of the test, 2026-12-07** (run by the owner; the job was
[run 47858035447](https://github.com/Magalvo/Symdeck/actions/runs/47858035447)):

1. With no ruleset, the token created the throwaway tag and deleted it (attempt 1).
2. Under the test ruleset `28947122` (creation on `refs/tags/wi195-tag-test-*`, no
   bypass), the same job printed `RESULT: REFUSED`: a workflow's token is subject to a tag
   ruleset.
3. Adding `Integration` `15368` to that ruleset's bypass list was refused by the API:
   HTTP 422, "Actor GitHub Actions integration must be part of the ruleset source or owner
   organization". GitHub Actions cannot bypass a ruleset of a repository that a personal
   account owns. Step 4 was not run; the owner deleted the test ruleset.

So the "works" route is closed, and the fallback, the deploy key, is tested the same way
(section 2a).

### 2a. The deploy key

The second test, on the same temporary job, rewritten: under a test ruleset whose bypass
is `DeployKey`, one run pushes a throwaway tag with the job's token (expected: refused,
the ruleset applies) and one over SSH with a deploy key (expected: created, then deleted).
The key is a secret of a throwaway environment `release-tag-test`, removed after the test.

If it passes, the real setup, all of it the owner's:

- an ed25519 key pair; its public key a deploy key of the repository with write access;
- its private key the secret `RELEASE_TAG_KEY` of an environment `release` whose
  deployment branches are `main` and `release/*` only, so only the publish job of a run
  from those branches can read it;
- `DeployKey` added to the bypass list of "who creates release tags".

The publish job runs in the environment `release` and pushes only the tag over SSH with
that key; everything else keeps the job's token. What it costs: one secret to keep, and
rotate if it leaks; a key that can push any branch except `main` (whose ruleset has no
bypass) and create `v*` tags, though never move or delete one ("release tags are
permanent" has no bypass); and a `DeployKey` bypass that the docs do not narrow to one key,
so the repository must hold no other deploy key with write access.

**Result of the second test, 2026-12-07** (run by the owner;
[run 47861920063](https://github.com/Magalvo/Symdeck/actions/runs/47861920063), attempt 2):
under the test ruleset `28948578` (creation on `refs/tags/wi195-tag-test-*`, bypass
`DeployKey`), the push over SSH with the deploy key was let through, with GitHub's
"Bypassed rule violations ... Cannot create ref due to creations being restricted", and the
tag was then deleted: `RESULT key: CREATED (deleted)`. The token's line is missing from the
log: its push failed, and the runner's `bash -e` ended that half of the step before it
printed (a flaw of the temporary job). The first test had shown the token refused under
the same kind of ruleset. The owner deleted the test ruleset and `release-tag-test`; the
deploy key "release tags (WI-195)" (id `172409545`, write access) stays, and the owner
sets up the environment `release` with its secret (section 2a). The temporary job is removed.

**The real setup, 2026-12-07** (done by the owner, read back through the API by the
coordinating session): the environment `release` exists, its deployment branches `main` and
`release/*` (both of type branch), with GitHub's default `can_admins_bypass: true`; its
secret `RELEASE_TAG_KEY` is set; the local key files are deleted; `release-tag-test` is
gone. Then the owner's last step, the same day: `DeployKey` added to the bypass list of
"who creates release tags" (`28936890`), beside the admin bypass (`RepositoryRole` 5), both
`always`; read back through the API with the ruleset still active on `refs/tags/v*`
(creation).

### 3. The refusals: `scripts/release.ts`

Pure functions, unit-tested; the workflow calls them through one command
(`pnpm exec tsx scripts/release-cli.ts <step>`, deviation 5) and gives them what it read from git, GitHub
and the registry. Reading stays in the workflow; deciding is in the module.

- `releaseRefusals(facts)`, every reason at once, each naming the rule:
  - the version breaks doc 0007 section 1 (`isVersion`);
  - it is already released: a tag `vX.Y.Z`, a GitHub release (draft included) or an image
    tag `X.Y.Z` exists;
  - it is not newer than every release of its `MAJOR.MINOR` (`compareVersions`), so no
    `1.0.1` after `1.0.2` and no `1.0.0-rc.2` after `1.0.0`;
  - it differs from `package.json` or from `mcp/package.json`;
  - `CHANGELOG.md` breaks doc 0007 section 5 (`changelogProblems`) or has no section for
    it (`changelogSection`);
  - the ref is neither `main` nor `release/X.Y` of a patch of `X.Y` (`Z > 0`, not a release
    candidate);
  - a check run or status of the commit is not `success`, `neutral` or `skipped`, or
    `Quality gate` is not among them. The release workflow's own run is left out.
- `imageTags(version)`: `X.Y.Z` and `X.Y` for a release; only `X.Y.Z-rc.N` for a release
  candidate (question 3). Never `latest`.
- `upgradeSources(version, tags)`: the previous release (the newest release older than the
  version, release candidates left out) and `X.0.0` when it is another one; when neither
  exists, the rehearsal's fixed commit (`4da0784` today).
- `releaseNotes(changelog, version, reference)`: the changelog's section, then the image's
  reference by tag and digest, `<image>:X.Y.Z@sha256:…`, and the install command.

### 4. `.github/workflows/release.yml`

Triggers: `workflow_dispatch` with `version` (string) and `dry_run` (boolean, default
`true`), from the ref chosen in the run dialog; and `pull_request` on its own paths
(`release.yml`, `scripts/release*.ts`), always a dry run, with the version from
`package.json`, where refusals are printed and do not fail the run. Concurrency: one release
at a time, never cancelled. Third-party actions pinned by commit, as in `image.yml`.

Jobs, each needing the one before:

1. **Refuse** (`contents: read`, `checks: read`, `statuses: read`, `packages: read`): reads
   the tags, the releases, the registry's tags (`skopeo list-tags`, empty when the package
   does not exist), the commit's check runs and statuses, and runs `releaseRefusals`.
2. **Build and check** (`contents: read`): starts a registry container on the runner
   (`registry:2`, pinned by digest, added to `check-image-pins.ts`), builds once with
   `docker buildx build --platform linux/amd64 --build-arg OPANEL_VERSION=<version>
--provenance=false --sbom=false --push` into it, and reads the digest. Then the four
   scripts of `image.yml` run with `OPANEL_IMAGE=localhost:5000/symdeck:<version>@<digest>`
   (section 5): the example install pulls the image by tag and digest, so WT-15's exit
   criterion 2 is met by the image that ships. The upgrade rehearsal runs once per
   `upgradeSources`. The image is saved as a job artifact (`skopeo copy` to an OCI
   directory) for the next job.
3. **Publish** (skipped in a dry run; `contents: write`, `packages: write`,
   `id-token: write`, `attestations: write`), in this order:
   1. a draft GitHub release `vX.Y.Z`, its text from `releaseNotes` (a draft creates no
      tag);
   2. `skopeo copy --preserve-digests` from the artifact to `<image>:X.Y.Z`, then
      `skopeo inspect` checks the registry's digest is the tested one;
   3. `actions/attest-build-provenance` on that digest, pushed to the registry;
   4. the annotated tag: `git tag -a vX.Y.Z <sha> -m "Symdeck X.Y.Z"`, pushed over SSH
      with the deploy key of the environment `release`, the job's one secret (sections 2
      and 2a);
   5. the release made public (`gh release edit --draft=false --latest` for a release,
      `--prerelease` for a release candidate; deviation 11);
   6. `<image>:X.Y` moved to the digest, for a release only.

   A failure before step 4 runs a clean-up step: it deletes the draft and the package
   version it pushed, so nothing is left. From step 4 on the tag is permanent (doc 0007
   section 4), so a failure prints the commands that finish steps 5 and 6 by hand; item E's
   `docs/releasing.md` carries them.

The dry run on a dispatch does jobs 1 and 2 and prints what job 3 would publish, so the
owner can rehearse a release from `main` (item E starts with one).

### 5. The example install takes an image reference

- `docker/production/services.yaml`: `image: ${OPANEL_IMAGE:-opanel-app:local}`, with
  `build:` kept for the checkout route. Compose pulls when the image is missing and builds
  only on `--build`; the implementation proves with a test that a mistyped published
  reference fails instead of building from the checkout under the published name. If
  Compose cannot be made to fail closed while `build:` is there, the build moves out of the
  Compose file into one `docker build` command in the guide, and this spec is corrected.
- `.env.production.example`: `OPANEL_IMAGE`, commented, with `<image>:X.Y.Z@sha256:…` as
  the example and a pointer to the release's notes.
- The four scripts: when `OPANEL_IMAGE` is set they pull it instead of building, and the
  smoke test still checks its label against `package.json`. Unset, they behave as today,
  so `image.yml` is unchanged in what it checks.
- `scripts/rehearse-upgrade.sh`: the old side is `OPANEL_UPGRADE_FROM` (a `v*` tag or a
  commit; default the newest `v*` tag of the clone, else `4da0784`). The new side is the
  checkout under test, built, or `OPANEL_IMAGE`. The published route is rehearsed through
  the run's registry: the old revision's image is pushed there, so the guide's own pull by
  tag and digest is what runs.

### 6. The guide

`docs/operations.md`:

- **Install** gets two routes. "From a release" (first): `git checkout vX.Y.Z` for the
  Compose files, `OPANEL_IMAGE` from the release's notes, `docker compose pull`, `up -d`.
  "From a checkout": as today.
- **Upgrade** is written once for both routes around `OPANEL_IMAGE`: the new image is
  pulled or built under its own name while the old one runs, and the env file names it
  only after the backup, so going back is putting the old reference back, with the
  checkout of the old tag. The build route stops renaming `opanel-app:local`: a build is
  tagged `opanel-app:<revision>` and named in `OPANEL_IMAGE` the same way. Whether the pause
  of scheduled maintenance is still needed once nothing renames an image is decided by the
  rehearsal (its last case shows why the pause exists today) and recorded as a deviation.
- "Upgrading from a version before WI-195" covers an install whose env file has no
  `OPANEL_IMAGE`; the rehearsal from `4da0784` is that case.

### 7. Docs and records

- Doc 0006 section 3 (the published image beside the build), section 6 (upgrades by
  image reference). Doc 0007 sections 4 (who creates the tag), 6 (the order of publishing
  and what a failure leaves), 7 (the name, the tags of a release candidate). Doc 0011 only
  if question 1 keeps `opanel`: a line in decision 6.
- `CONTRIBUTING.md`, "How a change reaches `main`": a `v*` tag is created by the release
  workflow.
- `CHANGELOG.md`, "Added": one line, naming WI-195.
- WT-15 keeps its approved wording; the deviations here record where it differs.

## Files

| Path                                                    | Change                    |
| ------------------------------------------------------- | ------------------------- |
| `docs/work-specs/WS-195-release-workflow.md`            | create                    |
| `docs/work-items/WI-195-release-workflow.md`            | modify                    |
| `scripts/release.ts`, `scripts/release.test.ts`         | create                    |
| `scripts/release-cli.ts` and its test                   | create (deviation 5)      |
| `.github/workflows/release.yml`                         | create                    |
| `scripts/release-workflow.test.ts`                      | create (the workflow)     |
| `.github/workflows/tag-test.yml`                        | create, then remove       |
| `scripts/living-record.ts`                              | modify (deviation 10)     |
| `docker/production/services.yaml`                       | modify (`OPANEL_IMAGE`)   |
| `.env.production.example`, `.env.example`               | modify (`OPANEL_IMAGE`)   |
| `scripts/smoke-production.sh`, `scripts/smoke-proxy.sh` | modify (an image to pull) |
| `scripts/rehearse-backup.sh`                            | modify (an image to pull) |
| `scripts/rehearse-upgrade.sh`                           | modify (sources, routes)  |
| `scripts/check-image-pins.ts` and its test              | modify (the registry pin) |
| `scripts/operations-guide.test.ts`                      | modify (the two routes)   |
| `docs/operations.md`                                    | modify                    |
| `docs/canonical/0006-operations.md`, `0007-…`           | modify                    |
| `CONTRIBUTING.md`, `CHANGELOG.md`                       | modify                    |

`tag-test.yml` ran the tag test of section 2 on this branch and was removed before review.

## Data model changes

None.

## API contract

None.

## Seams

1. **`scripts/release.ts`** (unit): every refusal, the image tags, the upgrade sources and
   the notes, from plain inputs. Catches the rules; misses how the workflow reads the facts
   from GitHub.
2. **The workflow's text** (unit, in `release.test.ts`): parsed YAML: dispatch only plus
   the pull-request dry run, `dry_run` on by default, the publish job skipped in a dry run,
   the publish steps in the order of section 4, no `latest`, `linux/amd64`, actions pinned
   by commit, write permissions only on the publish job. Catches a reordering or a widened
   permission; misses GitHub's behaviour.
3. **The image scripts** (integration, Docker): the four scripts with `OPANEL_IMAGE` from
   the run's registry, in the pull request's dry run and locally. Catches the pull route of
   the install, the upgrade and going back; misses `ghcr.io` itself.
4. **The tag test** (section 2), run once by hand with the owner: the only check of the
   ruleset and the token.
5. **The owner's dispatched dry run from `main`**, after merge: the read side of job 1
   against the real repository. The publish job runs for real only in item E.

## Test plan (written first, in this order)

| #   | Level       | Test                                                                                   | Covers criterion |
| --- | ----------- | -------------------------------------------------------------------------------------- | ---------------- |
| 1   | unit        | `releaseRefusals`: each rule alone, a valid release, a valid patch on `release/X.Y`    | 2                |
| 2   | unit        | `releaseRefusals`: all reasons at once; the workflow's own run is left out             | 2                |
| 3   | unit        | `imageTags`: `X.Y.Z` and `X.Y`; a release candidate gets only its own; never `latest`  | 4                |
| 4   | unit        | `upgradeSources`: previous release, `X.0.0`, release candidates left out, the fallback | 3                |
| 5   | unit        | `releaseNotes`: the section, the reference by tag and digest                           | 4                |
| 6   | unit        | `release.yml` as parsed: triggers, default dry run, job order, permissions, pins       | 1, 3, 4          |
| 7   | unit        | `services.yaml` takes `OPANEL_IMAGE`; the env examples list it                         | 6                |
| 8   | unit        | The guide: both install routes, the upgrade's blocks named for the rehearsal           | 6                |
| 9   | integration | A published reference that does not exist fails and builds nothing                     | 6                |
| 10  | integration | The four scripts with `OPANEL_IMAGE` from a local registry (pull request dry run)      | 3, 6             |
| 11  | integration | `rehearse-upgrade.sh` from `4da0784` built, and from a pushed old image                | 3, 6             |
| 12  | manual      | The tag test of section 2, both runs, links in the record                              | 5                |
| 13  | gate        | `pnpm check`, `pnpm test`, `pnpm test:e2e`                                             | all              |

## Risks and open questions

1. **The image's name.** Recommendation: `ghcr.io/magalvo/symdeck` (section 1): the name
   is new, has no install to keep, and decision 5 renamed the other published names.
   Alternative: `ghcr.io/magalvo/opanel`, as WT-15 says, matching the repository's name;
   then doc 0011 decision 6 gains it.
2. **How the workflow creates the tag.** Recommendation: run the test of section 2; if it
   works, the owner adds `Integration` `15368` (GitHub Actions) to "who creates release
   tags", and removes the Repository admin bypass after `1.0.0-rc.1`. Alternative, or the
   fallback if the test fails: a deploy key in an environment `release`. A third: the owner
   keeps creating the tag by hand, and the workflow stops before it, which breaks "a
   failure leaves no tag" only in the owner's hands. Every ruleset change is the owner's.
3. **A release candidate's image tags.** Recommendation: only `X.Y.Z-rc.N`; `X.Y` moves
   with a release only, so `1.0` never names a candidate. Alternative: `X.Y` as decision 7
   says for every version.
4. **The guide's upgrade rework in this item.** Making the upgrade turn on `OPANEL_IMAGE`
   rewrites the longest section of the guide and the rehearsal that reads it.
   Recommendation: keep it here, because the workflow, the install and the upgrade must
   agree on one variable. Alternative: this item ships the workflow and "Install from a
   release", and a new item before E does the upgrade.

- **Risk**: a failure after the tag (making the release public, moving `X.Y`) cannot be
  undone; the workflow prints the commands that finish it.
- **Risk**: the first publish creates the package as private; until the owner makes it
  public (item E), operators cannot pull it without signing in.
- **Risk**: deleting a pushed package version in the clean-up needs the package to grant
  the repository admin access, which a workflow's first push gives; the dry runs cannot
  test it, so item E's first release may be the first to exercise the clean-up.
- **Not covered by tests**: `ghcr.io`, the attestation and the real tag push; they run
  first in item E.

**Owner, 2026-12-07:** questions 1 to 4 as recommended: the image is
`ghcr.io/magalvo/symdeck`; the tag test runs, and its fallbacks apply only if it fails; a
release candidate gets only `X.Y.Z-rc.N`; the guide's upgrade rework stays in this item.

**Owner's step in item E:** the first publish creates the container package `symdeck` as
private. The owner makes it public in the package's settings (Danger Zone, "Change
visibility") before the release is announced, so operators pull it without signing in.

## Deviations

None changes behaviour, scope or an existing promise; each is where the text above left a
choice open or met a fact.

1. **Compose fails closed only for a reference with a digest** (section 5). Tried on
   2026-12-07 with Compose 5.6: a name with `@sha256:` that no registry has makes `up`
   fail ("build tag cannot contain a digest") whatever `pull_policy` says; a name with a tag
   only is built from the checkout and given that name. The guide and the env example
   therefore name a published image only by tag and digest, a test checks every
   `ghcr.io/magalvo/symdeck:` they write has one, `services.yaml` says why in a comment, and
   `smoke-production.sh` checks that a missing reference fails and builds nothing. The
   build stays in the Compose file.
2. **The pause of scheduled maintenance stays**, for another reason (section 6). Fetching
   the new image no longer changes what runs (the rehearsal's last case now checks that a
   maintenance run after the fetch migrates nothing), but from the moment `OPANEL_IMAGE`
   names the new image a run migrates outside the step that reports a failure (its second
   half checks that). The pause and its tests stay; the guide gives the new reason.
3. **The guide's upgrade has a step more**, "name the new image" (step 5), so later steps
   moved by one, and every reference to them; going back names the old image in the same
   two lines. `docker tag` is gone from the guide.
4. **The old side of the upgrade rehearsal is built from the old release's tag**, not pulled
   from the registry: a release's image is built from that commit, and the rehearsal's
   failure cases build images of their own anyway. Only the new side has the two routes;
   `OPANEL_IMAGE` given to the script picks the pull.
5. **One command file, `scripts/release-cli.ts`**, beside the pure `scripts/release.ts`
   (section 3 named one file): it validates the facts files with Zod (hard rule 4) and is
   tested on its own.
6. **The refusals cannot see a draft release.** A token with `contents: read` lists only
   published releases. The publish job checks again with its write token before it drafts
   anything, and refuses when any release, draft included, has the tag.
7. **The pull request's dry run also follows the scripts it runs**: its paths include the
   four image scripts, `services.yaml` and the guide, so a change to the pull route is
   checked there, as `image.yml` checks the build route.
8. **`.env.example` names `OPANEL_IMAGE` too**, as the production example says every
   variable is described there.
9. **The build and the registry, as built** (section 4): the registry is `registry:3`
   (the current major, pinned by digest), the image is built with
   `docker build` and then `docker push`, not `buildx --push` (the runner's default builder
   loads into Docker, so no provenance or SBOM manifests enter the index and the digest is
   the image's own), and the artifact is a `skopeo` `dir:` copy, not an OCI layout: it keeps
   the manifest's bytes, so `--preserve-digests` pushes the tested digest.
10. **The living record's test changed**: `scripts/living-record.ts` recognised the
    example install by `image: opanel-app`; `services.yaml` now writes
    `${OPANEL_IMAGE:-opanel-app:local}`, so it looks for that.
11. **The Latest badge goes to the newest release only** (section 4, step 5): a patch of an
    older line (1.0.5 after 1.1.0) is published with `--latest=false`, so it does not take
    the badge from 1.1.0. The rule is `releaseFlags` in `scripts/release.ts`, tested there;
    a release candidate is drafted `--prerelease` and is never the latest.

### Review (`/code-review` against `origin/main`, 2026-12-07)

Spec: every criterion has its change; the image job checks the image that ships; no scope
creep beyond deviations 5 to 11. Standards: no `any`, every input is validated, actions are
pinned. Fixed, each with a test in `scripts/release-workflow.test.ts` or
`scripts/release.test.ts` written red first:

- **Latest and pre-release flags** were decided in the YAML by a `*-rc.*` pattern, and every
  release took the Latest badge. `releaseFlags` now decides both (deviation 11), and the
  workflow asks `release-cli.ts flags`.
- **No `pipefail`**: a failed command on the left of a pipe passed. The workflow sets
  `defaults: run: shell: bash`, which runs `bash -eo pipefail`.
- **A cancelled run left the draft and the image**: the clean-up ran on `failure()` only.
  It now runs on `failure() || cancelled()`; and a cancelled tag step may have pushed the
  tag, so it counts as "after the tag": the finish step then says to check the tag.
- **The clean-up left the attestation** (an untagged version of the package) and named the
  package `symdeck` by hand. It now takes the name from `IMAGE` and deletes the image's
  version and the untagged versions created since the draft (releases run one at a time).
- **The image's tag was checked only by the refuse job**, which reads nothing before the
  package exists or when the read fails. The publish job now checks again with its own
  token, and only "not found" lets it go on.
- **The token was on `skopeo`'s command line** (`--creds`). It now logs in with
  `--password-stdin`.
- **A dry run did not say what it would publish** (section 4's last paragraph). The image
  job writes the tag, the image reference and its tags to the run's summary.
- **The deploy key's file was removed only on success**; a `trap` removes it on any exit.
- **"Move X.Y" looped over a command substitution**, so a failure of the command was lost;
  the tags are read first, then looped over.
- Nits: `build_route` in `rehearse-upgrade.sh` is now `name_built_image`, what it does; two
  comment lines over 100 characters are wrapped.

Answered, not changed:

- **The `UP` line is repeated** in `smoke-production.sh`, `smoke-proxy.sh` and
  `rehearse-backup.sh`. Each script is run alone and sources nothing; one line is cheaper
  than a shared file the three must find.
- **`gh attestation verify` in the guide** is beyond section 6's text, but WT-15 decision 7
  makes the provenance attestation part of the release so that an operator can check it;
  the guide says how.
- **`docs/README.md` is in the diff** against `origin/main`: it comes from the reservation
  commit (pull request #215), which this branch starts from. Once #215 is on `main` and
  this branch takes `main` in, it leaves the diff. The branch makes no change of its own
  to it.

## Implementation record

- **Reproduced first:** not applicable; nothing was broken. The tag test (section 2) and the
  deploy-key test (section 2a) were run first, on the temporary job, before the workflow
  pushed a tag in any way.
- **Red:** `scripts/release.test.ts` failed for a missing module before `scripts/release.ts`
  existed (2f350e4); `scripts/operations-guide.test.ts`, 7 tests red for the guide's
  install and upgrade by `OPANEL_IMAGE` (f9e3cee); `scripts/release-workflow.test.ts`
  missing and 2 `check-image-pins` tests red for the registry pin (f9b4909). The review's
  fixes: 3 `releaseFlags` tests and 7 workflow tests red before c2b6444.
- **Existing tests changed:** `scripts/living-record.ts` looks for
  `${OPANEL_IMAGE:-opanel-app:local}` (deviation 10); `scripts/check-image-pins.test.ts`
  reads the release workflow's pin too. No test was skipped or deleted.
- **Rehearsed in CI on this branch:** the build route by `image.yml` (smoke test, upgrade
  rehearsal), and the release workflow's dry run on its pull request: the refusals, the
  image built once and checked by pull (smoke test, proxy, backup and restore), and the
  upgrade rehearsal from `4da0784` by pull. A local run of the pull route stopped on the
  workstation's own `.env`, which Compose reads for `services.yaml`'s `${DATABASE_URL}`
  (the same on `main`; CI has no `.env`), so CI is the record.
- **Gate, local, 2026-12-07:** `pnpm check` passed (typecheck, lint, format:check);
  `pnpm test` 4124 of 4126, the 2 failures the 5 s timeout of
  `task-move.integration.test.ts`'s concurrency tests under load, which passed when run
  alone (7 of 7); `pnpm test:e2e` 171 of 181, the 10 failures
  visibility timeouts of a loaded workstation, which passed when rerun alone
  (`--last-failed`, 12 of 12). CI on eb2ca4d: every check green, `Release: publish`
  skipped (a dry run).

## Follow-ups

`/retro` ran on 2026-12-07, typed by the owner; all six proposals were accepted. Items 1 to 3
go through `/triage` into work-items; the index records them (an index commit, by the
coordinator).

1. **The Docker scripts read the worktree's `.env`** (information access). Compose fills
   `services.yaml`'s `${DATABASE_URL}` from the project's `.env`, not from the script's
   throwaway env file, so in a worktree (whose `.env` doc 0009 copies in) the app gets the
   developer's database and restarts; and `curl` has no `--max-time`, so the health loop
   hangs instead of failing. Pass `--env-file "$ENV_FILE"` in each script's `compose()`
   (`smoke-production`, `smoke-proxy`, `rehearse-backup`, `rehearse-upgrade`) and give
   every `curl` there `--max-time`. The same on `main`; CI has no `.env`.
2. **No shell or workflow lint** (automated checks). Nothing runs shellcheck or actionlint;
   this item's `pipefail`, a loop over a command substitution and a key removed without a
   `trap` were found in review or in CI logs. A CI job over `scripts/*.sh` and
   `.github/workflows/*.yml`; both are binaries, so the tech-stack table changes first.
3. **The release workflow's text checks, for every workflow** (a check, not a standard).
   `scripts/release-workflow.test.ts` checks `defaults: run: shell: bash`, no `--creds`,
   actions pinned by commit and no input in a script, for `release.yml` only; one test
   over `.github/workflows/` covers the rest (`ci.yml` runs bash without `pipefail`).
4. **A pointer beside `services.yaml`'s `image:` line** (navigation): a comment naming
   `scripts/living-record.ts`, which matches that line's text (deviation 10 was found in
   CI only).
5. **Agent habits** (tool economy), for the agent's memory, not the repo: edit with the
   Edit tool or a scratchpad script with raw strings, not Python in a heredoc (three times a
   `\n` in a string became a newline); read a pull request's checks with the app's status tool, not a
   `gh pr checks` loop.
6. **Slow under load** (low): with other worktrees busy, `task-move`'s concurrency tests
   hit the 5 s timeout and 10 end-to-end tests their visibility timeouts; all passed alone.
   New: the end-to-end web server logged "Health check failed: database unreachable" as it
   started, which may be a check made before its database is ready; look at it with item 1.
