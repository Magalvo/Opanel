# WI-194 — Protect `main` and the release tags

- Status: Done (approved by the owner on 2026-12-07, with WS-194; done on 2026-12-07)
- Work-track: [WT-15](../work-tracks/WT-15-releases.md), item B (decision 11); audit
  finding D5 of 2026-11-30
- Depends on: none
- Work-spec: [WS-194](../work-specs/WS-194-protect-main-and-tags.md)

## What to build

`main` takes changes only by pull request with a green gate, and a release tag `v*` can be
neither moved nor deleted. The owner turned the rulesets on in GitHub on 2026-12-07; this
item records them and brings the docs in line.

## Acceptance criteria

- [x] The work-spec records the three rulesets as they are in GitHub (rules, targets,
      bypass list), read back through the API.
- [x] `AGENTS.md` section 4: index commits are pull requests holding only that index
      commit, merged once `Quality gate` is green (the owner's wording of 2026-12-07,
      WS-194 question 2; it replaces "one-file pull requests, merged at once").
- [x] CONTRIBUTING and doc 0007 say how a change reaches `main` and who creates a `v*` tag.

## Notes

Rulesets as the owner created them (2026-12-07):

- `main`: the default branch; no deletion, no force push, a pull request (no approval
  required, merge commits only), and the `Quality gate` check from GitHub Actions on an
  up-to-date branch; no bypass.
- "release tags are permanent": `refs/tags/v*`; no update, no deletion, no force push; no
  bypass.
- "who creates release tags": `refs/tags/v*`; creation restricted, Repository admin may
  bypass. Item D (the release workflow) replaces that bypass with the workflow, once it
  has tested how the workflow can create the tag.

The path-filtered checks (image, upgrade rehearsal, audit) are not required: a required
check that does not run stays pending and blocks the merge.
