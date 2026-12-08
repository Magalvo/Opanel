# WS-196 — Releasing a release

- Status: Done (approved by the owner on 2026-12-07, with WI-196 and questions 1 to 4 as
  recommended; done on 2026-12-07. The releases `1.0.0-rc.1` and `1.0.0` follow the
  checklist later, in release pull requests of their own: section 4)
- Work-item: [WI-196](../work-items/WI-196-releasing.md)
- Canonical docs: [0007](../canonical/0007-releases-and-versioning.md) (sections 4, 5, 6
  and 9), [0006](../canonical/0006-operations.md) (section 6); work-track
  [WT-15](../work-tracks/WT-15-releases.md) (decisions 4, 5, 8 and 9, item E, its exit
  criteria and questions 4, 6 and 7)

## Approach

Read on 2026-12-07: WT-15, doc 0007, `docs/operations.md` (Install and Upgrade, as WI-195
left them), `.github/workflows/release.yml`, `ci.yml` and `image.yml`, `scripts/release.ts`,
`scripts/release-cli.ts`, `scripts/changelog.ts`, `scripts/rehearse-upgrade.sh`, WS-195
(sections 2, 2a, 6, its risks and follow-ups), `CHANGELOG.md`, `CONTRIBUTING.md` and
`SECURITY.md`. No `v*` tag exists; `release.yml` already points at `docs/releasing.md`,
which does not exist yet.

Doc 0007 section 9 says what the checklist holds; this item writes it, fixes the three
places where the code cannot yet follow it (sections 3 to 5 below), and leaves the two
releases themselves to the owner, run by the checklist (section 6).

### 1. What reading found

- **A release pull request changes four files, not three.** `docs/api/openapi.json` is
  generated and committed, and its `info.version` is `package.json`'s
  (`src/lib/openapi/document.test.ts` fails when it is out of date). So "the version and
  the changelog only" is: `package.json`, `mcp/package.json`, `docs/api/openapi.json`
  (regenerated, nothing else changed in it) and `CHANGELOG.md`.
- **A release from `release/X.Y` is always refused today.** The workflow refuses a commit
  without a green `Quality gate` (`scripts/release.ts`), but `ci.yml` runs on `push` to
  `main` only, so a commit on `release/X.Y` never gets one. (A pull request's checks run on
  its merge ref, not on the commit the merge creates.)
- **Nothing protects `release/*`.** The `main` ruleset (WS-194) names `main` only; anyone
  with write access could push to a release branch.
- **The merge commit of a release pull request runs `image.yml` too** (it changes
  `package.json`, one of its paths), and the workflow refuses while any check of the commit
  is not finished. The checklist says to wait for every check of that commit.
- **A release candidate and the changelog.** Doc 0007 section 5 says a release moves
  "Unreleased" under its version. If `1.0.0-rc.1` did that, `1.0.0`'s section would be
  empty (or rebuilt by hand), and the GitHub release of `1.0.0` would not say what `1.0.0`
  is. Question 2.
- **The upgrade rehearsal follows releases by itself.** `rehearse-upgrade.sh` starts from
  the newest `v*` tag that is not a candidate, and `image.yml` checks out every tag, so after
  `v1.0.0` CI rehearses from it without a change. The release workflow rehearses `1.0.0`
  from `4da0784` (no earlier release; candidates are left out).
- **The first publish is the first time** `ghcr.io`, the attestation, the deploy key's tag
  push and the clean-up run for real (WS-195 risks). The checklist's first-release steps
  say what to check, and what to do if one fails.

### 2. `docs/releasing.md`, the checklist

Written for the owner, who runs it; a contributor or session prepares steps 2 and 3
(WT-15 question 7). Sections:

1. **Before you start**: the rules in one paragraph (doc 0007 sections 1 and 4); what the
   number must be (MAJOR, MINOR or PATCH, from "Unreleased": a migration is never a patch;
   a breaking change to `/api/v1` or the MCP tools is a MAJOR); `gh`, `git` with the tags,
   and Docker.
2. **Choose the commit**: a commit of `main` (or of `release/X.Y`, section 4 below) whose
   checks are all green, normally the newest. Nothing else merges between the release pull
   request and the run.
3. **Open the release pull request** from a branch `release-pr/X.Y.Z` off that commit:
   `tsx scripts/release-cli.ts prepare X.Y.Z` (section 5), then `pnpm openapi:generate`;
   `git diff --stat` lists exactly the four files of section 1; the commit is
   `chore(release): X.Y.Z`; the pull request body says the version, why that number, and
   pastes the changelog section. It carries no work-item and no changelog line of its own.
   Review "Before you upgrade" above all.
4. **Merge it** (the owner), then wait until every check of the merge commit has finished
   green, `Quality gate` and `Production image` included.
5. **Dry run**: `gh workflow run release.yml --ref main -f version=X.Y.Z -f dry_run=true`,
   then `gh run watch`. It must end green with `Release: publish` skipped; its summary says
   the tag, the commit and the image it would publish.
6. **Release**: the same with `-f dry_run=false`.
7. **Check it**: the tag is annotated and on the commit (`git fetch --tags`,
   `git cat-file -t vX.Y.Z` says `tag`, `git rev-list -n 1 vX.Y.Z`); the GitHub release
   (`gh release view vX.Y.Z`: its text is the changelog's section and the image's reference;
   a candidate is a pre-release, a release is Latest unless it patches an older line); the
   image (`docker buildx imagetools inspect`, the tags `X.Y.Z` and, for a release, `X.Y`,
   the same digest; the label `org.opencontainers.image.version`); the attestation
   (`gh attestation verify oci://… --repo Magalvo/Symdeck`).
8. **First publish only**: make the package `symdeck` public (package settings, Danger
   Zone, "Change visibility"), then check `docker pull` works signed out. After the
   workflow has tagged `1.0.0-rc.1`, remove the Repository admin bypass from "who creates
   release tags" (doc 0007 section 4), so only the deploy key is left.
9. **Install it** with the guide's "Install, from a release", on a host or project of its
   own (the commands carry no project name: `COMPOSE_PROJECT_NAME` keeps an existing
   `opanel` apart); for a later release, upgrade an install of the previous one with the
   guide's "Upgrade, from a release", and go back.
10. **When a release fails partway**, by where it stopped:
    - refused: the run lists every reason; fix each (a pull request), and run again;
    - a check failed (image, smoke, proxy, backup, upgrade): nothing was published; the fix
      is a work-item on `main` whose changelog line goes under the pending version's
      section, not "Unreleased" (that version is not released yet); then run again for the
      same version, from the new commit;
    - publish failed before the tag: the workflow deleted the draft and the image; check
      both are gone (`gh release list`, the package's versions), delete by hand what its
      error names, and run again;
    - publish failed after the tag: never run again (it refuses, the tag exists) and never
      touch the tag; finish by hand with the commands the run printed (make the release
      public, move `X.Y`), and check as in step 7.
11. **A wrong release** (a tag on the wrong commit, a broken image, wrong notes) is never
    fixed by moving or deleting its tag, which the ruleset forbids anyway: release the next
    version (`-rc.N+1`, or `X.Y.Z+1`) with the fix, and add a first line to the wrong
    release's GitHub text naming the version that replaces it. Its image stays.
12. **Release branches** (section 4 below).

### 3. Release branches (decision 4, doc 0007 sections 4 and 10)

In `docs/releasing.md`, "Patch an older release":

- **When**: only for a security or data-loss fix of the latest minor release, while `main`
  holds changes that are not ready to ship (doc 0007 section 10). Otherwise the fix ships
  from `main` as the next release.
- **Cut it once**, from the tag: `git push origin vX.Y.0^{commit}:refs/heads/release/X.Y`
  (or `git branch release/X.Y vX.Y.0` and push). If it exists, take it as it is.
- **The owner's ruleset step, the first time**: add `refs/heads/release/*` to the `main`
  ruleset's targets (pull request only, `Quality gate` required, branch up to date, no
  force-push, no deletion), or a copy of it. Question 3.
- **The fix lands on `main` first**, as any work-item, with its changelog line under
  "Unreleased". Then a branch from `release/X.Y` takes it with
  `git cherry-pick -m 1 <merge commit>` (or the pull request's own commits), and a pull
  request into `release/X.Y` carries it; its changelog line moves with it into that
  branch's "Unreleased". No fix exists only on the release branch.
- **Release it** as above, with `release/X.Y` for `main` everywhere: the release pull
  request targets `release/X.Y`, and the run is `--ref release/X.Y`. The workflow allows
  only a patch (`Z > 0`, no candidate) of `X.Y` there, and the environment `release` lets
  `release/*` read the deploy key. A patch of an older line is published without the
  Latest badge (WS-195 deviation 11).
- **Afterwards on `main`**, a docs pull request copies the `X.Y.Z` section into `main`'s
  changelog, in version order, and removes from "Unreleased" the lines that shipped in it;
  `main`'s version stays as it is.

`.github/workflows/ci.yml` runs on `push` to `main` and `release/**`, so the merge commit
on a release branch gets its `Quality gate`. `image.yml` stays on `main`: the release
workflow runs the image checks on the image itself.

### 4. `1.0.0-rc.1`, then `1.0.0` (question 1)

The owner decided on 2026-12-07 that `1.0.0-rc.1` waits until WT-22 is done (WI-189 and
WI-190). So:

- **This pull request** is the checklist, the release-branch CI trigger and the
  `prepare` command, with their tests; it merges now, and WI-196 and WS-196 are `Done` in
  it.
- **The two release pull requests come later**, each prepared by a session when the owner
  asks, by steps 2 and 3 of the checklist: the four files and nothing else, no work-item of
  their own (a release is not a change; `CHANGELOG.md` names the items it ships). The owner
  merges and runs steps 4 to 9.
- `1.0.0-rc.1` is installed by the owner with the guide (step 9). If nothing is found,
  `1.0.0` ships the same code (WT-15 question 4: its release pull request changes only the
  version and the changelog), and the owner upgrades the `rc.1` install to `1.0.0` with the
  guide's upgrade, then goes back and forward again: the first upgrade between two published
  images. If something is found, the fix is a work-item, then `rc.2`.
- **WT-15's exit criteria** are checked off by a closing docs pull request after `1.0.0`
  (the coordinator's, with the index commit that moves "Where the project stands"), which
  ticks each criterion with its evidence (the release run's link, the image's digest, the
  first `image.yml` run on `main` that rehearses from `v1.0.0`), sets WT-15 to `Done`, and
  updates doc 0007 section 4 and `CONTRIBUTING.md` to say the admin bypass is gone. Five
  criteria are met today (Compose projects, the ruleset, doc 0007 and the docs P1 lists, the
  version test, the gate); the closing pull request also notes that the first criterion's
  image name is `ghcr.io/magalvo/symdeck` (WS-195 question 1).

### 5. `release-cli.ts prepare <version>`

A release pull request's edits are mechanical, and a hand edit of the changelog is where a
mistake slips in. `scripts/release.ts` gains:

- `RELEASE_PR_FILES`: the four paths of section 1, which the checklist's text is tested
  against.
- `prepareChangelog(markdown, version)`: for a release, "Unreleased" becomes `## X.Y.Z` and
  a new, empty "Unreleased" goes above it (the five headings, "Before you upgrade"
  "Nothing."); for a candidate, `## X.Y.Z-rc.N` is a copy of "Unreleased", which stays
  (question 2). It refuses an invalid version, one that already has a section, and an
  "Unreleased" with no line at all. The result has no `changelogProblems`.

`release-cli.ts prepare <version>` writes the version into `package.json` and
`mcp/package.json` (their text otherwise unchanged) and the changelog from
`prepareChangelog`; it prints the next step, `pnpm openapi:generate`. It reads and writes
files only; it never commits, pushes or calls GitHub.

### 6. Docs and records

- `docs/releasing.md`: created (section 2).
- Doc 0007: section 5, a candidate copies "Unreleased" and a release moves it (question 2);
  section 4, `release/*` takes the `main` ruleset when the first one is cut (question 3).
- `docs/operations.md`: unchanged; the checklist points at its Install and Upgrade.
- `CONTRIBUTING.md`, "How a change reaches `main`": one sentence pointing at
  `docs/releasing.md` for releases.
- `CHANGELOG.md`: no line. The checklist and the `prepare` command are for whoever
  releases, not for the person who runs or uses Symdeck, and the CI trigger is a test fix
  of the release route (doc 0007 section 5).

## Files

| Path                                             | Change                                                      |
| ------------------------------------------------ | ----------------------------------------------------------- |
| `docs/releasing.md`                              | create                                                      |
| `scripts/release.ts`                             | modify: `RELEASE_PR_FILES`, `prepareChangelog`              |
| `scripts/release-cli.ts`                         | modify: the `prepare` command                               |
| `scripts/release.test.ts`                        | modify: `prepareChangelog`                                  |
| `scripts/release-cli.test.ts`                    | modify: `prepare` on a temporary copy of the three files    |
| `scripts/releasing-doc.test.ts`                  | create: the checklist names what the workflow and code name |
| `.github/workflows/ci.yml`                       | modify: `push` to `release/**` too                          |
| `scripts/release-workflow.test.ts`               | modify: `ci.yml` runs on a release branch's push            |
| `docs/canonical/0007-releases-and-versioning.md` | modify: sections 4 and 5                                    |
| `CONTRIBUTING.md`                                | modify: a pointer to the checklist                          |
| `docs/work-items/WI-196-releasing.md`            | modify: criteria, status                                    |
| `docs/work-specs/WS-196-releasing.md`            | this spec                                                   |

## Data model changes

None.

## API contract

None. `docs/api/openapi.json` changes only in a release pull request, by its generator.

## Seams

- **`prepareChangelog`** (pure, `scripts/release.ts`): catches a wrong move or copy, a
  missing empty "Unreleased", a duplicate section, a result that breaks doc 0007 section 5.
  Misses nothing of the changelog's own rules, which `changelogProblems` already checks.
- **`release-cli.ts prepare`** on a temporary directory: catches a version written to one
  `package.json` only, or other text of the file changed. Misses `openapi:generate`, a
  separate command whose output `document.test.ts` already checks.
- **The checklist's text** (`scripts/releasing-doc.test.ts`): names `release.yml` and each
  of its `workflow_dispatch` inputs, read from the workflow; each path of
  `RELEASE_PR_FILES`; the image from `IMAGE`; the environment `release`; the sections of
  section 2 in order; and every `release-cli.ts` command it shows exists. It misses whether
  the steps are right; the owner's first release is that test.
- **`ci.yml`'s triggers** (`scripts/release-workflow.test.ts`): `push` covers `main` and
  `release/**`. Misses GitHub's own matching, which the first release branch shows.

## Test plan (written first, in this order)

| #   | Level | Test                                                                                                                | Covers criterion |
| --- | ----- | ------------------------------------------------------------------------------------------------------------------- | ---------------- |
| 1   | unit  | `prepareChangelog` for `1.0.0`: "Unreleased" becomes `## 1.0.0`, a new empty "Unreleased" above, no problems        | 3                |
| 2   | unit  | `prepareChangelog` for `1.0.0-rc.1`: a copy under `## 1.0.0-rc.1`, "Unreleased" kept, no problems                   | 3                |
| 3   | unit  | `prepareChangelog` refuses: not a version, a section that exists, an "Unreleased" with no line                      | 3                |
| 4   | unit  | `release-cli.ts prepare` writes the version into both `package.json` files, nothing else in them, and the changelog | 3                |
| 5   | unit  | `docs/releasing.md` exists and has the sections of section 2, in order                                              | 1                |
| 6   | unit  | it names `release.yml`, its inputs (from the workflow), the four `RELEASE_PR_FILES`, `IMAGE` and the environment    | 1                |
| 7   | unit  | every `release-cli.ts` command it shows is one the CLI knows                                                        | 1                |
| 8   | unit  | it has "Patch an older release": cut from `vX.Y.0`, `main` first, `cherry-pick`, `--ref release/X.Y`                | 2                |
| 9   | unit  | `ci.yml` runs on `push` to `main` and `release/**`                                                                  | 2                |
| 10  | unit  | doc 0007 section 5 says a candidate copies "Unreleased"; `CONTRIBUTING.md` points at `docs/releasing.md`            | 4                |

## Risks and open questions

1. **How this item splits.** Recommendation: this pull request is the checklist, the
   release-branch trigger and `prepare`, merged now, with WI-196 `Done`; the two release
   pull requests come later, each the four files only and no work-item, prepared by a
   session when the owner asks; a closing docs pull request after `1.0.0` ticks WT-15's
   exit criteria with their evidence (section 4). Alternative: WI-196 stays open until
   `1.0.0` and its work-spec records the two releases; then this pull request merges with
   WI-196 not `Done`, against `AGENTS.md` section 7, or waits for WT-22.
2. **A release candidate's changelog.** Recommendation: a candidate **copies**
   "Unreleased" under its version and leaves it; a release **moves** it. Then `1.0.0`'s
   section (and its GitHub release) holds everything `1.0.0` brings, fixes found in a
   candidate included, and each candidate's section says what that candidate was.
   Alternative: a candidate moves it, and the release's section is rebuilt by hand from the
   candidates' sections. Doc 0007 section 5 changes either way.
3. **Protecting `release/*`.** Recommendation: when the first `release/X.Y` is cut, the
   owner adds `refs/heads/release/*` to the `main` ruleset (the checklist says how); no
   change now, as no release branch will exist before `1.0.0`. Alternative: add it now, so
   nobody can create one by a push; but creating the branch from the tag then needs the
   admin bypass, which the ruleset of `main` does not have.
4. **The `prepare` command.** Recommendation: build it here (section 5): the release pull
   request is the output of two commands, and its changelog move is tested. Alternative: the
   checklist describes the edits and a session makes them by hand; the release workflow's
   refusals and `changelogProblems` still catch a broken changelog, but not a line left
   behind or a section copied wrong.

- **Risk**: the first real run is the first time `ghcr.io`, the attestation, the deploy
  key's push and the clean-up run (WS-195). Step 10 says what each failure leaves and how
  to finish; the admin bypass stays until the workflow has tagged `1.0.0-rc.1`.
- **Risk**: `release/X.Y` is never exercised before it is needed, perhaps under the
  pressure of a security fix. The workflow's ref rule and `ci.yml`'s trigger are tested;
  the cherry-pick and the ruleset are not.
- **Not covered by tests**: whether the checklist's commands are right against GitHub; the
  owner's `1.0.0-rc.1` is that test, and the closing pull request records what it found.

**Owner, 2026-12-07** (through the coordinator): questions 1 to 4 as recommended: the
checklist now and the releases later; a candidate copies "Unreleased" and a release moves
it; `release/*` joins the ruleset when the first one is cut; `prepare` is built here.

## Deviations

None changes behaviour, scope or an existing promise; each is where the text above left a
choice open, or a review finding.

1. **`prepareChangelog` is in `scripts/changelog.ts`**, not `scripts/release.ts` (section
   5): it handles only the changelog's structure, which that file owns (review).
   `RELEASE_PR_FILES` stays in `scripts/release.ts`.
2. **The checklist's numbering.** Section 2 numbers twelve points; `docs/releasing.md` has
   "Before you start", eight numbered steps (choose the commit to install it), then "When a
   release fails partway", "A wrong release" and "Patch an older release". The content is the
   same; "prepares steps 2 and 3" in section 2 is the checklist's steps 1 and 2.
3. **A release candidate's fix line goes in both places** (section 2, point 10). With
   question 2, a candidate's section is a copy, and "Unreleased" stays until the release moves
   it; a fix found while a candidate is pending goes under the candidate's section and under
   "Unreleased", or the release that follows would miss it (review).
4. **`release.yml`'s finishing hint prints the Latest flag** that `releaseFlags` decides
   (`release-cli.ts flags publish`), in place of "with --latest for a release", which left a
   patch of an older line or a candidate to GitHub's default, the Latest badge (review). The
   checklist says the same. The Files table did not list `release.yml`.
5. **`run` takes its command from `COMMANDS`** through Zod, and its `switch` ends in a
   `never` check, so the list the checklist's test reads and the cases cannot drift (review).

### Review (`/code-review` against `origin/main`, 2026-12-07)

Spec: every criterion has its change and tests 1 to 10 exist. Standards: no hard
violation. Fixed, each with a test written red first (19f2230), then green (b7620b1):

- **The Latest flag after a failure past the tag** (deviation 4): `release-workflow.test.ts`
  and `releasing-doc.test.ts`.
- **A candidate's fix line** (deviation 3): `releasing-doc.test.ts`.
- **The image workflow's check names**: step 3 named the workflow, `Production image`; it
  now names its checks, `Production image smoke test` and `Upgrade rehearsal`, read from
  `image.yml` by the test.
- **Step 1 read check runs only**; the refusals read commit statuses too. It now reads both.
- **Step 2's branch** for a patch starts from `origin/release/X.Y`; it now says so.
- **CRLF**: a CRLF changelog gave mixed line endings. `prepareChangelog` now writes LF
  (`.gitattributes` keeps LF in a checkout anyway); a test compares both inputs.
- **Duplicated parsing, Feature Envy** (deviation 1), **a repeated literal** ("Before you
  upgrade" is `CHANGELOG_HEADINGS[0]`), **a name** (`block` is `kept`), **COMMANDS kept by
  hand** (deviation 5), **a test restating a constant** (replaced by one that `prepare`
  writes only `RELEASE_PR_FILES`), **doc 0007's long line** (rewrapped).

Answered, not changed:

- **No `CHANGELOG.md` line** (section 6): doc 0007 section 5 asks for a line for what the
  person who runs or uses Symdeck sees. The checklist and `prepare` serve whoever releases,
  and the `ci.yml` trigger changes no install; the owner approved section 6 with this spec.
- **A write that fails halfway in `prepareRelease`** leaves earlier files written: every
  edit is computed first, so only a disk error can do it, and `git checkout` undoes it.
- **`docs/README.md` in the diff** comes from the reservation commit (pull request #218);
  the branch makes no change of its own to it.

## Implementation record

- **Reproduced first:** not applicable; nothing was broken. The two gaps of section 1 (no
  `Quality gate` on a release branch, the fourth file) were found by reading, and their
  tests failed first.
- **Red:** eabaebd, 8 tests failing and `releasing-doc.test.ts` failing to load (no
  `docs/releasing.md`): `prepareChangelog` (4), `prepare` (3), `ci.yml`'s trigger (1). The
  review's: 19f2230, 5 failing.
- **Existing tests changed:** none. New tests were added to `release.test.ts`,
  `release-cli.test.ts` and `release-workflow.test.ts`; none was skipped or deleted.
- **Gate, local, 2026-12-07:** on 508c83f, `pnpm check` passed (typecheck, lint,
  format:check). `pnpm test` 4143 of 4143 (300 files). On 32d3f47, after the review fixes, `pnpm test` 4148 of 4148, and `pnpm check` failed on lint: two imports left in `scripts/release.ts` by the move of deviation 1. Fixed in 1e68b5c, where `pnpm check` passed. `main`, with pull request #218, was taken in by
  4c29a11 before the merge, whose `Quality gate` the ruleset required green.
- The `ci.yml` change keeps the job `Quality gate` and its name, which the `main` ruleset
  requires; only the `push` branches change.

## Follow-ups

1. **The first release branch** is untested until one is needed: the cherry-pick, the
   ruleset on `refs/heads/release/*`, and a run from `release/X.Y` (section 3's risk).
   Nothing to do now; the checklist's "Patch an older release" is the procedure.
2. **WT-15's closing pull request** after `1.0.0` (section 4): tick the exit criteria with
   their evidence, set WT-15 to `Done`, and update doc 0007 section 4 and `CONTRIBUTING.md`
   once the owner has removed the admin bypass.

### From `/retro`

`/retro` ran on 2026-12-08, typed by the owner, who accepted all six proposals as
recommended. Items 3 to 8 go through `/triage` into work-items, except item 4, which is for
the agent's memory; the index records them (an index commit, by the coordinator).

3. **No lint of the changed files alone** (automated checks, high). Moving
   `prepareChangelog` left two unused imports in `scripts/release.ts`; Vitest and `tsc`
   passed, and only the full `pnpm check` found them (2 minutes of lint, a red gate, the fix
   1e68b5c). Add `pnpm lint:changed`: ESLint with `--max-warnings 0` on the `.ts` files
   changed against `origin/main`, and point at it from `CONTRIBUTING.md`, "One full gate at
   a time", so it runs after each refactor and the full gate stays last.
4. **Edits by inline scripts** (tool economy, high; the agent's memory, not the repo). A
   `String.replace` in `node -e` matched nothing, because Prettier had put the import on
   one line, and said nothing: item 3's imports. Another `node -e` with template literals
   and `$1` was stopped by the shell's safety check. Edit with the Edit tool, which fails
   loudly when its old text is missing; a script only for bulk mechanical changes, and
   checking that each replacement matched. Widens the note "Edit without heredoc Python".
5. **When a change adds a changelog line** (coding standards, medium). Doc 0007 section 5
   exempts "docs-only changes, index commits and test fixes"; the review asked whether a
   checklist, a contributor command and a CI trigger need a line, though `CONTRIBUTING.md`
   says to write it "for the person who runs or uses Symdeck". Make that the exemption, in
   doc 0007 section 5 only: a change that no operator or user sees adds no line (docs,
   contributor tooling, CI, tests, index commits); `CONTRIBUTING.md` points at it.
6. **The version in generated files** (navigation, medium). WT-15 and doc 0007 said a
   release pull request changes "the version and the changelog only"; only
   `document.test.ts` showed that `docs/api/openapi.json` carries it too. A one-line comment
   at `info.version` in `src/lib/openapi/document.ts` (or in
   `scripts/generate-openapi.ts`) naming `RELEASE_PR_FILES`, so the next generated file
   with the version joins that list.
7. **Docs that restate a workflow's names** (automated checks, low). The review found the
   checklist naming a workflow, `Production image`, for its checks, reading check runs but
   not statuses, and leaving the Latest flag to GitHub; this item's tests now read names,
   inputs and files from the workflows and the code. Do the same for the other docs that
   name a check, `Quality gate` in `CONTRIBUTING.md` and WS-194 first, within WS-195
   follow-up 3 (text checks for every workflow) rather than as an item of its own.
8. **A work-spec numbering a doc's steps** (coding standards, low). WS-196 numbered the
   checklist's points 1 to 12 and the checklist numbers them otherwise (deviation 2). A
   judgement rule in `CODING_STANDARDS.md` for a spec review: a work-spec that outlines a doc
   names its sections by title, not by number.
