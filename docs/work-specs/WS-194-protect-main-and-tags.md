# WS-194 — Protect `main` and the release tags

- Status: Done (approved by the owner on 2026-12-07, with WI-194 and questions 1 to 3 as
  recommended; done on 2026-12-07)
- Work-item: [WI-194](../work-items/WI-194-protect-main-and-tags.md)
- Canonical docs: [0007](../canonical/0007-releases-and-versioning.md) (section 4);
  work-track [WT-15](../work-tracks/WT-15-releases.md) (decision 11, item B)

## Approach

### 1. The rulesets as they are in GitHub

The owner created three repository rulesets on 2026-12-07. Read back on 2026-12-07 with
`gh api repos/Magalvo/Symdeck/rulesets`, then `gh api repos/Magalvo/Symdeck/rulesets/<id>`
for each. All three are `enforcement: active`, `source_type: Repository`.

**`main`** (id `28936544`, target `branch`)

- Targets: `include: ["~DEFAULT_BRANCH"]`, `exclude: []`.
- Rules:
  - `deletion`: the branch cannot be deleted.
  - `non_fast_forward`: no force push.
  - `pull_request`: `required_approving_review_count: 0`,
    `dismiss_stale_reviews_on_push: false`, `required_reviewers: []`,
    `require_code_owner_review: false`, `require_last_push_approval: false`,
    `required_review_thread_resolution: false`,
    `require_extra_approval_for_unattributed_changes: true` (section 2),
    `allowed_merge_methods: ["merge"]`.
  - `required_status_checks`: `strict_required_status_checks_policy: true` (the branch must
    be up to date with `main`), `do_not_enforce_on_create: false`, one check:
    `context: "Quality gate"`, `integration_id: 15368` (GitHub Actions).
- Bypass list: empty (`bypass_actors: []`; `current_user_can_bypass: never`).

**"release tags are permanent"** (id `28936721`, target `tag`)

- Targets: `include: ["refs/tags/v*"]`, `exclude: []`.
- Rules: `deletion`, `non_fast_forward`, `update`: a `v*` tag cannot be deleted, moved or
  force-pushed.
- Bypass list: empty (`current_user_can_bypass: never`).

**"who creates release tags"** (id `28936890`, target `tag`)

- Targets: `include: ["refs/tags/v*"]`, `exclude: []`.
- Rules: `creation`: only a bypass actor can create a `v*` tag.
- Bypass list: `actor_type: RepositoryRole`, `actor_id: 5` (the Repository admin role),
  `bypass_mode: always` (`current_user_can_bypass: always` for the owner).

The repository's own merge settings still allow squash and rebase merges
(`allow_squash_merge` and `allow_rebase_merge` are `true`); the `main` ruleset's
`allowed_merge_methods` narrows them to merge commits for `main`. Nothing here changes
those settings.

Pull request #210 (`docs: reserve WI-194`) was the first change through these rules: it was
merged by the owner with no review, after `Quality gate` and the other checks passed.

The path-filtered workflows (image, upgrade rehearsal, audit) are not required checks: a
required check that does not run on a pull request stays pending and blocks its merge
(WI-194 notes).

### 2. `require_extra_approval_for_unattributed_changes`

The owner did not choose this option; GitHub turns it on by default. What GitHub says, on
[Available rules for rulesets](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-rulesets/available-rules-for-rulesets)
(setting "Require an additional approval for unattributed Copilot pull requests", in public
preview) and in the [REST reference](https://docs.github.com/en/rest/repos/rules):

- When Copilot opens a pull request that is not attributed to a person (under its own app
  identity), the ruleset requires one more approval than the number configured.
- It is on by default, for new and existing rulesets.
- It has no effect when the ruleset requires zero approvals.

Here the `main` ruleset requires zero approvals, so the option does nothing today. That is
why #210 merged without a review. It would matter only if the owner later required
approvals, and then only for pull requests that GitHub Copilot opens on its own. The AI
sessions of this project push as the owner's account, so their pull requests are
attributed to a person and are never affected.

The owner left it on (question 1, 2026-12-07).

### 3. The doc changes

1. **`AGENTS.md` section 4, "Index commits"** (pre-approved by WT-15 for this one change).
   An index commit reaches `main` by its own pull request, which holds only that commit
   and is merged as soon as its `Quality gate` is green; the text stops saying "pushed
   straight to `main`". "Reserve a number" becomes: on a branch from `origin/main` (named
   `docs/reserve-wi-NNN`, as #210 did), add the doc and its index row, commit, push, open
   the pull request. If `main` moves first, take it in, and if the number was taken, take
   the next one. The closing sentence "If `main` is ever protected, ..." goes: it is now
   the rule above. The term "index commit" stays, so the other references (section 7,
   CONTRIBUTING, doc 0007 section 5, `docs/agents/issue-tracker.md`) still read right.
   The owner chose this wording over "one-file" (question 2, 2026-12-07).
2. **`AGENTS.md` section 7**: "an index commit never changes them" stays true; no change
   unless the wording of point 1 needs one. Section 8 ("Before a branch merges, it takes in
   `main` ...") already matches the up-to-date rule; no change.
3. **`CONTRIBUTING.md`**:
   - "How a change happens", step 2: a number is reserved by an index pull request; "If you
     cannot push to `main`" becomes "If you are not the coordinator or the owner, propose
     it in an issue or a pull request, and the owner reserves its number".
   - A new subsection under "Commits and pull requests", **"How a change reaches `main`"**:
     nobody pushes to `main`, the owner included; every change is a pull request; it merges
     only when the required check `Quality gate` is green and the branch is up to date with
     `main` (GitHub offers "Update branch", or take in `main` locally as `AGENTS.md`
     section 8 says); only merge commits; no approval is required, but only the owner
     merges; `main` cannot be force-pushed or deleted. Release tags `v*` cannot be moved or
     deleted, and only the owner creates one (canonical doc 0007 section 4).
   - "Several contributors at once": "makes the index commits, and the others do not push
     to `main`" becomes "opens the index pull requests"; "Pushing to `main` cancels its CI"
     becomes "Merging into `main` cancels its CI", with the same advice (merge once the
     runs of `main` have finished).
4. **`docs/agents/issue-tracker.md`**, step 1: "Ask the owner before pushing to `main`"
   becomes: open it as an index pull request (`AGENTS.md` section 4); the owner merges it.
5. **Canonical doc 0007 section 4**, two bullets:
   - `main` takes changes only by pull request, with `Quality gate` green on a branch up to
     date with `main`, as merge commits; never by push, force push or deletion (the `main`
     ruleset).
   - A tag `v*` is never moved or deleted (ruleset "release tags are permanent", no
     bypass). Only a Repository admin may create one (ruleset "who creates release tags"):
     until the release workflow exists, the owner creates it by hand; item D of WT-15
     replaces that bypass with the release workflow once it has tested how the workflow
     creates the tag. A wrong release is fixed by releasing the next version (question 3).
6. **`scripts/docs-index.test.ts`**: read; it checks the index's rows against the docs and
   says nothing about how index commits reach `main`. No change.
7. **`CHANGELOG.md`**: no line. Its rules (doc 0007 section 5, CONTRIBUTING) say
   docs-only changes add none, and this item changes no code or behaviour of the app.

`docs/README.md` is not edited (section 4). Its follow-up "`main` is not protected" (D5,
under CI) is closed by an index commit after this item merges (follow-ups).

The rename of the project to Symdeck (WI-193) runs at the same time and touches the same
files. The passages above are this item's; whichever pull request merges second takes the
other in.

## Files

| Path                                              | Change          |
| ------------------------------------------------- | --------------- |
| `docs/work-specs/WS-194-protect-main-and-tags.md` | create          |
| `docs/work-items/WI-194-protect-main-and-tags.md` | modify (status) |
| `AGENTS.md`                                       | modify (sec. 4) |
| `CONTRIBUTING.md`                                 | modify          |
| `docs/agents/issue-tracker.md`                    | modify (step 1) |
| `docs/canonical/0007-releases-and-versioning.md`  | modify (sec. 4) |

## Data model changes

None.

## API contract

None.

## Seams

None in code. The rulesets themselves are the guardrail, and GitHub enforces them; this
item records them. The record is checked by reading the rulesets back through the API (the
`gh api` commands above), once now and once before the pull request is opened, so the
work-spec states them as they are when it merges.

## Test plan (written first, in this order)

No application code changes, so there is no new test (hard rule 2 applies to
implementation code). The existing checks cover the docs:

| #   | Level  | Test                                                                 | Covers criterion |
| --- | ------ | -------------------------------------------------------------------- | ---------------- |
| 1   | manual | The rulesets read back through the API match section 1 before the PR | 1                |
| 2   | unit   | `scripts/docs-index.test.ts`: the index still matches the docs       | all              |
| 3   | unit   | The changelog test: `CHANGELOG.md` structure unchanged               | all              |
| 4   | gate   | `pnpm check` (Prettier on the Markdown) and `pnpm test`              | all              |

End-to-end tests are not run: nothing they exercise changes.

## Risks and open questions

1. **Leave `require_extra_approval_for_unattributed_changes` on?** Recommendation: leave it
   on and record it here. It has no effect while no approval is required; it is GitHub's
   default, so turning it off is one more setting that differs from the default; and if
   approvals are ever required, one more approval for a pull request that Copilot opened
   by itself is a sensible safeguard. Alternative: the owner turns it off so the ruleset
   says only what was chosen; this work-spec then records `false`. **Owner, 2026-12-07:
   leave it on.**
2. **"One-file pull request"?** `AGENTS.md` and WT-15 decision 11 say an index commit
   becomes a "one-file pull request". A reservation changes two files (the new doc and
   `docs/README.md`; #210 did), and a track with its items more. Recommendation: say "a
   pull request holding only that index commit", which is what the rule means. Alternative:
   keep the words "one-file" and accept that a reservation is the exception. **Owner,
   2026-12-07: a pull request holding only that index commit, merged once `Quality gate` is
   green.**
3. **Correcting a mistaken release tag.** "release tags are permanent" has no bypass, so a
   wrong `v*` tag cannot be moved or deleted by anyone, the owner included, without first
   disabling that ruleset in the settings. Recommendation: keep it, as decision 11 says
   ("never moved or deleted"); a wrong tag is fixed by releasing the next version, which
   `docs/releasing.md` (item E) can say. Alternative: add the Repository admin as a bypass
   actor for deletion only. This is recorded, not changed, by this item. **Owner,
   2026-12-07: keep it strict; a wrong release is fixed by releasing the next version.**

- **Risk**: an index pull request runs the full CI, end-to-end tests included, before it
  can merge, and a second one must take in `main` after the first merges. Accepted by WT-15
  ("one more step each").
- **Risk**: the rulesets live in GitHub's settings, not in the repository; a change to them
  does not show in a diff. This work-spec is their record as of its merge.

## Deviations

1. **WT-15 decision 11 is worded differently from what was built**, by the owner's
   decisions of 2026-12-07 (questions 2 and 3). It says index commits become "one-file
   pull requests, merged at once"; `AGENTS.md` section 4 now says "a pull request holding
   only that index commit, merged once `Quality gate` is green", and WI-194's criterion
   says the same. It says `v*` tags "are created only by the release workflow"; that is
   the end state, and until item D builds the workflow a Repository admin (the owner)
   creates them through the bypass (doc 0007 section 4). The approved track is left as
   approved; this entry and doc 0007 are the record.

### Review (`/code-review` against `origin/main`, 2026-12-07)

Spec: the live rulesets match section 1 exactly (read back by the reviewer); every planned
doc change is present; no scope creep. Standards: no breach of a documented rule beyond
what the record below completes. Fixed:

- WI-194's second criterion still said "one-file pull requests"; it now carries the owner's
  wording, and deviation 1 records the track's.
- `CONTRIBUTING.md` said "only the owner creates" a tag and doc 0007 "only a Repository
  admin": CONTRIBUTING now says "a Repository admin (the owner)" and points at doc 0007
  section 4 for the rules.
- `AGENTS.md` section 4 pointed at this work-spec as the authority for the protection; it
  now points at doc 0007 section 4, the lasting home.
- The statuses, this record and the read-back before the pull request (test plan row 1).

Answered, not changed:

- **`AGENTS.md` section 4 does not mention the up-to-date rule.** It uses the owner's exact
  wording of question 2; `AGENTS.md` section 8 already says a branch takes in `main` before
  it merges, and that holds for an index pull request too.
- **The `main` rules are written out in CONTRIBUTING and in doc 0007.** CONTRIBUTING is the
  summary for people (it says `AGENTS.md` wins), and the task asked it to say how a change
  reaches `main`; it now names doc 0007 section 4 as where the rules live.

## Implementation record

- **Reproduced first:** not applicable; nothing was broken in code. The starting point was
  read: `AGENTS.md` section 4 said index commits are "pushed straight to `main`", which the
  `main` ruleset now refuses (#210 went by pull request).
- **Red:** none; no application code, so no new test (test plan).
- **Existing tests changed:** none.
- **Rulesets read back:** on 2026-12-07 when writing section 1, and again by the spec
  reviewer before the pull request; both matched section 1.
- **Quality gate:**
  - `b2504cb` (the doc changes): `pnpm check` passed (format 201 s, typecheck 251 s, lint
    951 s, under load from other worktrees). `pnpm test`: 4019 passed, 11 failed in 7
    files, every one `Test timed out in 5000ms` (`accept-form`, `people-page`,
    `team-page`, `sprint-backlog`, `sprint-board`, `task-detail`, `docs-index`). Other
    worktrees were running suites at the same time.
  - `2479196`: those 7 files run again alone, `vitest run <files>`: 351 passed, 0 failed.
    So the timeouts were load, not this change, which touches no code.
  - The final commit (statuses `Done`; `main` had not moved since `f8402fb`, so nothing to
    take in): `pnpm format:check` and `scripts/docs-index.test.ts`, the checks the
    Markdown edits since `b2504cb` can affect, both pass. CI's `Quality gate` runs the
    full gate on the pull request.
  - End-to-end tests were not run: no application code changed (test plan).

## Follow-ups

- Index: close the follow-up "`main` is not protected" (D5) under CI in `docs/README.md`
  once this item merges (an index commit, by the coordinator).
- **`/retro`** must be typed by a person: the skill refuses to be started by an agent
  (`disable-model-invocation`). Its proposals, when run, go to the coordinator's index.
