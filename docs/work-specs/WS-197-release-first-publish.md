# WS-197 — The release workflow's first publish

- Status: Done (approved by the owner on 2026-12-08, with WI-197 and questions 1 and 2
  as recommended: the workflow deletes no package, and no changelog line; question 4
  decided by the owner on 2026-12-08; done on 2026-12-08)
- Work-item: [WI-197](../work-items/WI-197-release-first-publish.md)
- Canonical docs: [0007](../canonical/0007-releases-and-versioning.md) (sections 5, 6 and
  7); work-specs [WS-195](WS-195-release-workflow.md) and [WS-196](WS-196-releasing.md)

## Approach

The first real release run, `1.0.0-rc.1` on 2026-12-08 (run 48059883860, job
147461481955), pushed `ghcr.io/magalvo/symdeck:1.0.0-rc.1` with `skopeo copy`, then failed
in `actions/attest-build-provenance` with `Error: No credentials found for registry
ghcr.io`. Its cleanup deleted the draft release, but the image's deletion failed with
`You cannot delete the last tagged version of a package. You must delete the package
instead. (HTTP 400)`, and the error it printed ("delete the image by hand, in the package's
settings") asked for what GitHub does not allow. No tag was pushed.

### 1. Where the action reads its credentials (read, not recalled)

`actions/attest-build-provenance@4d10147…` (v4.2.2) runs `actions/attest@508db95…`. Its
`src/attest.ts` calls `getRegistryCredentials(imageName)` from `@sigstore/oci`; in the
bundled `dist/index.js` at that commit, that function reads only
`path.join(os.homedir(), '.docker', 'config.json')`, takes the entry of `auths` whose key is
exactly the image's registry (`ghcr.io`), and decodes its `auth` field (base64
`user:password`, or `identitytoken`). It reads no credential helper, no `credsStore` and no
containers `auth.json`. `skopeo login` writes the containers auth file, so the action found
none. The action's README signs in with `docker/login-action`, which runs `docker login`.

**Decision:** the publish job signs in with
`docker login ghcr.io --username "$ACTOR" --password-stdin <<<"$GH_TOKEN"`, Docker's own
command writing Docker's own file, in the step "Check that nothing is released as this
version", before the draft. No new action is added (no `docker/login-action`, which would be
one more pinned third-party action handed the token). The existing `skopeo login` lines stay
as they are: they worked, and the skopeo commands keep their own credentials.

`docker login` stores the credentials in `auths` only when Docker has no credential store
configured, as on GitHub's hosted runners today. So that this assumption cannot fail after
the draft again, the same step then checks exactly what the action reads:

```bash
jq -e '.auths["ghcr.io"].auth // .auths["ghcr.io"].identitytoken' "$HOME/.docker/config.json" >/dev/null ||
  { echo "::error::Docker's config holds no ghcr.io credentials the attestation can read"; exit 1; }
```

The refusals job's "Read the facts" step does the same login and check (it has
`packages: read`, enough to sign in), so a dry run, whose publish job is skipped, fails on
it too. The check names the pinned action's behaviour in a comment, so a bump of the action
rereads it.

### 2. The cleanup on a first publish

The cleanup step's choice of versions moves from a `jq` filter into
`scripts/release.ts`, as the release's other decisions are (WS-195 seam 1):

```ts
export interface PackageVersion {
  id: number;
  name: string;
  created_at: string;
  tags: string[];
}
export type ImageCleanup =
  | { kind: "versions"; ids: number[] } // delete these
  | { kind: "package" } // no other version carries a tag: the owner deletes the package
  | { kind: "nothing" }; // nothing of this run's is there
export function imageCleanup(
  versions: readonly PackageVersion[],
  digest: string,
  since: string,
): ImageCleanup;
```

This run's versions are the one named `digest` and the untagged ones created at or after
`since` (as today). When no version outside them carries a tag, the answer is `package`:
GitHub refuses to delete a package's last tagged version, and that is this run's image
(question 4, the owner's decision of 2026-12-08; untagged leftovers of an earlier run go
with the package). `scripts/release-cli.ts cleanup <versions.jsonl> <digest> <since>`
prints the ids one per line, or the word `package`, or nothing; the versions are read as
JSON lines with Zod, as `refusals` reads its facts. The workflow lists them with
`gh api --paginate "$versions" --jq '.[] | {id, name, created_at, tags: .metadata.container.tags}'`.

On `package`, the step deletes no version and prints, as an error:

> This was the package's first image, and GitHub cannot delete a package's only tagged
> version. Delete the package by hand: https://github.com/users/OWNER/packages/container/symdeck/settings,
> Danger zone, "Delete this package". Then run again.

(The UI path is GitHub's "Deleting and restoring a package" page.) The workflow never
deletes the package itself: question 1. The draft release's deletion is unchanged. A
listing that fails keeps today's error, naming the image to delete by hand.

### 3. The checklist

`docs/releasing.md`, "When a release fails partway", bullet "Publishing failed before the
tag", gains one sentence: on the first publish the workflow cannot delete the image, its
package's only version, and says so; delete the package `symdeck` itself (its settings,
Danger zone, "Delete this package"), then run again. Section 7, "The first publish only",
is unchanged.

### 4. Changelog

Question 2.

## Files

| Path                                  | Change                                                               |
| ------------------------------------- | -------------------------------------------------------------------- |
| `.github/workflows/release.yml`       | modify: `docker login` and the check, in two steps; the cleanup step |
| `scripts/release.ts`                  | modify: `imageCleanup`                                               |
| `scripts/release-cli.ts`              | modify: the command `cleanup`                                        |
| `scripts/release.test.ts`             | modify: `imageCleanup`                                               |
| `scripts/release-cli.test.ts`         | modify: `cleanup`                                                    |
| `scripts/release-workflow.test.ts`    | modify: the login, the check, the cleanup                            |
| `docs/releasing.md`                   | modify: the first-publish sentence                                   |
| `scripts/releasing-doc.test.ts`       | modify: that sentence                                                |
| `docs/work-items/WI-197-…`, this file | status                                                               |
| `CHANGELOG.md`                        | per question 2                                                       |

## Data model changes

None.

## API contract

None.

## Seams

1. **`imageCleanup` (unit, `scripts/release.test.ts`).** Catches the wrong set of versions,
   and a first publish answered with a deletion GitHub will refuse. Misses GitHub's real
   answers, which only a run sees.
2. **`release-cli.ts cleanup` (unit, `scripts/release-cli.test.ts`).** Catches the JSON
   lines read and the output the workflow parses.
3. **The workflow's text (`scripts/release-workflow.test.ts`, WS-195 seam 2).** Catches the
   login's place (before the draft, in the publish job; in the refusals job), the token on
   standard input, the config check, and the cleanup calling `cleanup` and printing the
   package's settings. Misses whether the runner's Docker stores the credentials in the file:
   the check in the workflow covers that at run time, before anything is published.
4. **The checklist's text (`scripts/releasing-doc.test.ts`).** Catches the missing sentence.

Nothing here can be exercised without publishing; the owner's dry run then shows the login
and the check working, and the release shows the attestation.

## Test plan (written first, in this order)

| #   | Level | Test                                                                                                                  | Covers criterion |
| --- | ----- | --------------------------------------------------------------------------------------------------------------------- | ---------------- |
| 1   | unit  | `imageCleanup`: this run's image and the untagged versions since the draft, not older ones or other tags              | 3                |
| 2   | unit  | `imageCleanup`: `package` when no other version carries a tag; `nothing` when none is this run's                      | 3                |
| 3   | unit  | `release-cli.ts cleanup`: reads JSON lines, prints ids or `package`; refuses a malformed line                         | 3                |
| 4   | unit  | workflow: the publish job runs `docker login ghcr.io … --password-stdin` before `gh release create`                   | 1                |
| 5   | unit  | workflow: the config check, in the publish job before the draft and in the refusals job                               | 2                |
| 6   | unit  | workflow: the cleanup calls `release-cli.ts cleanup` and on `package` prints the package's settings, deleting nothing | 3                |
| 7   | unit  | checklist: "Publishing failed before the tag" names deleting the package on a first publish                           | 4                |

The existing test "never passes a token on a command line" stays and covers the login.

## Risks and open questions

1. **Should the workflow delete the package itself on a first publish?** Recommendation:
   no, it says what to delete and the owner does it. Deleting a whole package is broader
   than "remove what this run published"; the `GITHUB_TOKEN`'s right to it rests on a
   feature GitHub calls public preview; and the case happens at most once. Alternative: the
   cleanup runs `gh api -X DELETE "users/${OWNER}/packages/container/symdeck"` when
   `imageCleanup` says `package`.
2. **A changelog line?** Recommendation: none. The release workflow is not in what an
   operator installs, and the WI-195 line under `1.0.0-rc.1` and "Unreleased" already says
   the image is published "with a provenance attestation": this item makes that line true
   before any release. Alternative: a "Fixed" line in both `1.0.0-rc.1` and "Unreleased",
   as `docs/releasing.md` says for a fix to a pending candidate (this would change the
   release's notes after its release pull request merged).
3. **Rerunning `1.0.0-rc.1`.** After this merges, the tip of `main` is a new commit with the
   same version; the owner deletes the package, runs the dry run (which now checks the
   login), then the release. Nothing in the refusals needs the release pull request's commit.
4. **When is it the package's last tagged version?** Raised by `/code-review` after
   approval. The text first said "when this run's versions are every version"; with an
   older untagged version left over, that answered `versions` and GitHub would refuse the
   deletion with the generic error. **The owner decided on 2026-12-08: `package` when no
   version outside this run's carries a tag**, GitHub's own rule. Alternative not taken:
   keep the literal rule.

Risk: a later runner image with a Docker credential store would make `docker login` write
elsewhere; the check stops the run before the draft, and the dry run shows it first.

## Deviations

- **The `package` rule** (section 2): changed by the owner's decision, question 4, before
  it was built into the code; the text above is corrected.
- **The settings link in the other cleanup errors.** "Delete the image … by hand, in the
  package's settings" now ends with the settings URL too. Section 2 said a failed listing
  "keeps today's error"; the words are kept and only the link is added. No behaviour
  changes.
- **`tags: null`.** The CLI takes a `null` tags list as an empty one, so an untagged
  version GitHub lists either way is read; tested.

## Implementation record

- **Reproduced first:** run 48059883860 (job 147461481955): `##[error]Error: No credentials
found for registry ghcr.io` in the attestation, then `You cannot delete the last tagged
version of a package` in the cleanup. The action's credential lookup was read in
  `actions/attest@508db95`'s `src/attest.ts` and bundled `@sigstore/oci` (section 1). No
  local reproduction is possible: it takes a publish.
- **Red:** `63ba972`, 10 tests failing (3 `imageCleanup`, 3 `cleanup`, 3 workflow, 1
  checklist); the fourth `cleanup` test, refusing bad input, passed already, as an unknown
  command throws too. Question 4's case: red in `256ce94`, 1 failing.
- **Existing tests changed:** `scripts/release-workflow.test.ts`, "removes the image's
  versions, the attestation's included, by the image's name": it matched the old `jq`
  filter's `created_at >= `; it now checks that the cleanup passes `"$DIGEST" "$SINCE"` to
  `release-cli.ts cleanup`, where that comparison moved.
- **Quality gate:** `e9c5f85` (green, before the review): `pnpm check` passed, `pnpm test`
  4173 passed, `pnpm test:e2e` 183 passed. `daf6c6d` (the review's fixes and question 4,
  with `main` taken in at `4cb3eb6`): `pnpm check` passed, `pnpm test` 4173 passed,
  `pnpm test:e2e` 183 passed. No run failed.
- **Review:** `/code-review` against `main`: no hard violations. Fixed: the `cleanup`
  case's file argument named `versionsFile`, and a `switch` on the cleanup's kind. Kept as
  WS-197 section 1 asks: the login and check repeated in two jobs (jobs cannot share a
  step). Kept, the repo's pattern: the `PackageVersion` interface beside its Zod schema in
  the CLI. Raised to the owner: the `package` rule (question 4).

## Follow-ups

From `/retro` on 2026-12-08, most severe first. All were read, none was run.

1. **A dry run never runs the publish job** (`.github/workflows/release.yml`,
   `docs/releasing.md` step 5). This item's failure showed only in a real release, after
   the image was pushed; the workflow's tests read its text and cannot see what an action
   reads. Still proven only by a release: the tag push, `gh release` rights, the `X.Y`
   copy. Proposed: a work-item that runs, in a dry run, each check of a publish step that
   publishes nothing, and lists in step 5 what only a real release proves.
2. **A spec's rule can disagree with the reason it gives** (`CODING_STANDARDS.md`, the
   Spec review). This spec first gave GitHub's rule as its reason ("refuses a package's
   last tagged version") and coded another ("every version"); `/code-review` caught it
   after approval (question 4). Proposed judgement rule: where a spec gives an outside
   system's rule as its reason, quote that system's error or doc word for word, and the
   coded condition matches it; the reviewer applies it to a proposed spec too.
3. **Reading a pinned action's source is expensive** (hard rule 13). Section 1 took the
   action's tree, `src/attest.ts` and a 4.8 MB `dist/index.js`. Proposed:
   `scripts/action-source.ts <owner/repo@sha> <pattern>`, which fetches `action.yml` at
   the commit, follows nested `uses:` and greps `dist/`, with its pointer in
   `docs/agents/`.
4. **A refusal test can pass for the wrong reason** (`scripts/release-cli.test.ts`,
   `CODING_STANDARDS.md` "Tests"). Red `63ba972`'s test that `cleanup` refuses bad input
   passed before the code existed, as an unknown command throws too. Proposed: a refusal
   test asserts its error (Zod's issue on the field), never only that it throws.
5. **`scripts/living-record.test.ts` may be flaky.** "Names Symdeck, never the old
   product, in what it reads" failed once after 10.3 s in a full `vitest run scripts/`,
   then passed alone; likely a timeout under load, as it reads every tracked file.
   Proposed: a `/diagnosing-bugs` item to time it in the full run, then give it an explicit
   timeout with a reason or make it read less.
