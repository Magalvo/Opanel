# WS-157 — The work method of the agent skills

- Status: Done (approved by the owner on 2026-12-03, with the recommendations of questions
  1 and 2: rule 10 kept, the five cases; done on 2026-12-03)
- Work-item: [WI-157](../work-items/WI-157-skills-workflow.md)
- Canonical docs: none changed (the workflow lives in `AGENTS.md`). Builds on WS-154 and
  `docs/agents/`.

## Approach

The skills' main flow (`.agents/skills/ask-matt/SKILL.md`) is: sharpen the idea, write a
spec, split it into tickets, build each ticket test-first, review, open the pull request,
look back. Opanel already has most of the parts under other names; what changes is where
the owner stops the work, how rich the spec is, and the review and retro steps.

### 1. The new flow, `AGENTS.md` section 4

The layer table stays. "Flow for any change" becomes:

> **Flow for a feature** (more than one work-item):
>
> 1. Read `AGENTS.md`, `docs/README.md`, and the canonical docs relevant to the task.
> 2. **Sharpen the idea** with `/grill-with-docs`, which records terms in `GLOSSARY.md`
>    and decisions as canonical docs. A question that needs running code goes to
>    `/prototype`; one that needs primary sources to `/research`; one only someone else
>    can answer to `/to-questionnaire`. An effort too big for one session starts with
>    `/wayfinder` and comes back here when the way is clear.
> 3. **Write the spec**: `/to-spec` turns the conversation into a work-track (its template
>    has the sections), including the **seams** where it will be tested. Keep steps 2 to 4
>    in one session.
> 4. **Split it into tickets**: `/to-tickets` proposes work-items, each a vertical slice
>    (database, API, UI and tests together) that fits one fresh session, with its
>    `Depends on:` line. The owner adjusts the split until it is right. The track and its
>    items get their numbers reserved on `main` in one index commit.
> 5. **Stop. The owner approves the work-track and its work-items at once**: the track
>    becomes `Approved`, each item `Approved (with WT-NN)`.
> 6. **Build each work-item** in a fresh session, `/implement WI-NNN`, taking the frontier:
>    items whose `Depends on:` items are `Done`. Several sessions may work the frontier at
>    once, one item each (hard rule 10). The session first writes the work-spec from its
>    template and marks it `Approved (within WT-NN)`, then builds it test-first at the
>    track's seams (section 5). The work-spec goes back to the owner as `Proposed`, and
>    the session stops, when it needs anything the track's implementation decisions do
>    not already cover: a schema change, an API contract change, a public endpoint (hard
>    rule 6), scope beyond the item, or a departure from a decision of the track.
> 7. **Review**: `/code-review` against `main`, on two axes: `CODING_STANDARDS.md`, and the
>    work-spec, work-item and track. Findings are fixed in commits on top.
> 8. **Ship**: the pull request's body follows `/pr`. Statuses are updated (section 7).
> 9. **Look back**: `/retro` on the session. Changes it proposes to the environment
>    (checks, standards, pointers) become follow-ups (index commit below).
>
> **Flow for a small change** (one work-item, no track): steps 1 and 2, then the
> work-item and its work-spec drafted together and marked `Proposed`; **the owner approves
> the work-spec**; then steps 6 to 9.
>
> **Incoming work** (audit findings, follow-ups, bug reports) goes through `/triage`,
> which turns it into `Draft` or `Proposed` work-items (`docs/agents/triage-labels.md`). A
> hard bug goes to `/diagnosing-bugs`. Upkeep starts with
> `/improve-codebase-architecture`, whose findings enter at step 2.

The three kinds of index commit stay as they are; "Reserve a number" adds that a track
and its items may be reserved in one commit.

### 2. Templates

- **Work-track** (`docs/work-tracks/_TEMPLATE.md`): Goal; **Problem**; **Solution**;
  **User stories** (numbered, "As a <role>, I want …, so that …"); **Implementation
  decisions** (modules, interfaces, schema, API contracts; no file paths); **Testing
  decisions** (what a good test is here, the seams, prior art); In scope; **Out of scope**;
  Work-items (with `Depends on`); Exit criteria. The roles in user stories are the ones of
  canonical doc 0003 and 0001 (Admin, Manager, Member, Viewer, agent).
- **Work-item**: "Outcome" becomes **What to build** (the end-to-end behaviour, from the
  user's side), with a line that it is a vertical slice fitting one fresh session; the
  `Status:` line shows `Approved (with WT-NN)`.
- **Work-spec**: a **Seams** section before the test plan (each seam, what it catches and
  what it misses, taken from the track or agreed with the owner); the `Status:` line shows
  both ways to approval. The other sections stay; "Approach" may point at the track's
  decisions instead of repeating them.

### 3. `CODING_STANDARDS.md`

The `/retro` and `/code-review` skills keep `AGENTS.md` for what every agent must see and
pointers, and put judgement calls the reviewer checks in `CODING_STANDARDS.md`, read at
review. It holds:

- the **layering rules** of `AGENTS.md` section 3 (moved; section 3 keeps the directory
  layout and one pointer);
- **test conventions** (moved from section 5: test levels, the database never mocked,
  tests colocated) and "test at the agreed seams, through public interfaces";
- **pointers**, not copies: the hard rules (`AGENTS.md` section 6), API conventions
  (canonical doc 0004), and the `CONTRIBUTING.md` sections the reviewer needs.

No new rule is invented here: every line comes from a doc that exists. Section 5 keeps
red-green-refactor and the quality gate. The `/code-review` skill already reads
`CODING_STANDARDS.md` and `CONTRIBUTING.md` when they exist.

### 4. Definition of done (`AGENTS.md` section 7)

Adds: `/code-review` run and its findings fixed or answered; the pull request body follows
`/pr`; `/retro` run, and its proposals recorded as follow-ups. "Work-spec acceptance
criteria" becomes "the work-item's acceptance criteria".

### 5. Four more skills

`scripts/agent-skills.ts` gains `implement` (step 6), `implement-spec` (step 6, a track
at once), `retro` (step 9) and `to-questionnaire` (step 2): 22 skills. `pnpm skills:sync`
copies them; the `AGENTS.md` table gains them. WS-154's test 4 checks the list is still
closed.

### 6. `docs/agents/`

- `issue-tracker.md`: `/to-spec` writes a work-track from its template; `/to-tickets`
  writes `Proposed` work-items and a track waiting for approval; "the frontier" is the
  `Approved` items whose `Depends on:` items are `Done`; how a work-item is closed (its
  pull request merged, statuses `Done`); how `/implement-spec` runs here (question 1).
- `triage-labels.md`: `ready-for-agent` becomes `Approved (with WT-NN)` for an item of an
  approved track, `Proposed` otherwise.

### 7. The docs index check

`scripts/doc-checks.ts` lets the index link to a missing work-spec while its work-item is
`Draft` or `Proposed`. It also allows `Approved`: an item approved with its track has no
work-spec until its session writes one. `In progress` and `Done` still need it.

## Files

| Path                            | Change                                          |
| ------------------------------- | ----------------------------------------------- |
| `AGENTS.md`                     | modify: sections 3, 4, 5, 7 and the skill table |
| `CODING_STANDARDS.md`           | create                                          |
| `docs/work-tracks/_TEMPLATE.md` | modify                                          |
| `docs/work-items/_TEMPLATE.md`  | modify                                          |
| `docs/work-specs/_TEMPLATE.md`  | modify                                          |
| `docs/agents/issue-tracker.md`  | modify                                          |
| `docs/agents/triage-labels.md`  | modify                                          |
| `scripts/doc-checks.ts`         | modify: `Approved` items may lack a work-spec   |
| `scripts/docs-index.test.ts`    | modify: the cases below                         |
| `scripts/agent-skills.ts`       | modify: four more skills                        |
| `scripts/agent-skills.test.ts`  | modify: the case below                          |
| `scripts/workflow-docs.test.ts` | create: the cases below                         |
| `.claude/skills/*`              | add: the four copies                            |

Existing work-tracks, work-items and work-specs are not rewritten: the new templates apply
to docs reserved after this item. WT-16, reserved earlier on 2026-12-03 and still
`Draft`, may adopt them.

No `CHANGELOG.md` line: it records what changes in the product, and this changes only how
it is built.

## Data model changes

None.

## API contract

None.

## Seams

- **The docs, read as text**, the seam the existing `scripts/*` doc tests use: catches a
  template or `AGENTS.md` that drifts from this spec; misses whether a skill follows them.
- **`indexProblems`** (`scripts/doc-checks.ts`): catches the approval states; misses
  nothing it owns.

## Test plan (written first, in this order)

| #   | Level | Test                                                                                                  | Covers criterion |
| --- | ----- | ----------------------------------------------------------------------------------------------------- | ---------------- |
| 1   | unit  | `indexProblems` accepts an `Approved` item whose work-spec does not exist yet                         | 8                |
| 2   | unit  | `indexProblems` still reports a missing work-spec for an `In progress` or `Done` item                 | 8                |
| 3   | unit  | the work-track template has the `/to-spec` sections, in order                                         | 3                |
| 4   | unit  | the work-item template asks for a vertical slice that fits one session; the work-spec one has "Seams" | 3                |
| 5   | unit  | `AGENTS.md` section 4 names, in order, the skills of steps 2 to 9 and the owner's stop at the track   | 1, 2             |
| 6   | unit  | `CODING_STANDARDS.md` exists; `AGENTS.md` points at it and no longer holds the layering rules         | 4                |
| 7   | unit  | `AGENTS.md` section 7 requires `/code-review`, `/pr` and `/retro`                                     | 5                |
| 8   | unit  | the curated list has the four skills; WS-154's tests still pass on 22                                 | 6                |
| 9   | unit  | `docs/agents/issue-tracker.md` defines the frontier and how `/implement-spec` runs                    | 7                |

## Risks and open questions

1. **`/implement-spec` and hard rule 10** ("one work-item per branch/PR"). The skill builds
   a whole track on one integration branch. Recommended: **keep rule 10**; here
   `/implement-spec` runs the frontier with one session per item, and each item becomes
   its own pull request to `main`, so `main` is the integration branch. Small pull
   requests, each reviewed and green alone. Alternative: an exception to rule 10 for a
   track built with `/implement-spec`, one integration branch and one pull request per
   track; faster to merge, but one large review and one large revert.
2. **What brings a work-spec back to the owner** (section 1, step 6). Recommended: the
   five cases listed. Alternative: also every schema change, even one the track decided.
3. **Risk:** an approval per track lets a session write a work-spec nobody reads before
   code. Mitigated by the five stop cases, `/code-review`'s spec axis, and the pull
   request, which the owner still merges.
4. **Risk:** `AGENTS.md` shrinks but section 4 grows. Net size is checked against the
   300-line limit.

## Deviations

- **`CONTRIBUTING.md` changed too**, though the Files table missed it: its "How a change
  happens" still said the owner approves every work-spec, which contradicted the new
  section 4 (hard rule 11). Found by `/code-review`.
- **`triage-labels.md`** says an item `/triage` adds to an approved track stays `Proposed`
  until the owner approves it: section 6 said `ready-for-agent` is `Approved (with WT-NN)`
  "for an item of an approved track", which read literally would let a skill approve. No
  behaviour beyond the approved text: only the owner approves.
- **The index check** accepts a missing work-spec only for a status line that starts
  `Approved (with WT-`, not any `Approved`: a small change approved with its work-spec
  must have it. Found by `/code-review`; test added.
- **`AGENTS.md` is 275 lines, 27 more than before** (248): criterion 4 asked for it to get
  shorter. Moving the layering rules and test levels saved 10 lines; section 4's flow
  added more. Accepted by the owner on 2026-12-03: the flow is what every agent must see.

## Implementation record

- **Red:** `5ccba8e`, 8 of 30 tests failing in `workflow-docs`, `docs-index` and
  `agent-skills`.
- **Green:** `11fb91f`, 30 of 30.
- **`/code-review`** against `main` (`25e6cf1`), on `11fb91f`. Standards: 7 findings, the
  worst `CONTRIBUTING.md` contradicting section 4. Spec: 11 findings, the worst
  `AGENTS.md` growing instead of shrinking. Fixed in `6798819`, a red test first for the
  index check: `CONTRIBUTING.md`; the index check; the restored text of section 1 (the
  parallel frontier under rule 10, the vertical slice, `/retro`'s targets, the triage
  pointer) and test 5 asserting the five stop cases; `CODING_STANDARDS.md` pointing at
  the hard rules instead of paraphrasing them; out-of-spec lines removed (a rule in
  `CODING_STANDARDS.md`, one in the work-spec template, the coordinator line in
  `issue-tracker.md`); the skill `step` a fixed set matching the `AGENTS.md` table; test
  helpers reusing `sectionHeadings` and named for what they return. Kept: the
  `triage-labels.md` line and `AGENTS.md`'s length (Deviations).
- **Existing tests changed:** none; `docs-index.test.ts` and `agent-skills.test.ts` gained
  cases.
- **Quality gate** on `11fb91f`: `pnpm lint` passed; `pnpm typecheck` errors only in the
  Git-ignored `out/` (as in WS-154); `pnpm format:check` flags only an untracked local
  audit file; `pnpm test` 3421 of 3422, `agents/permissions.integration.test.ts` timing
  out under load and passing alone (2 of 2). On `6798819`: lint and typecheck of the
  changed files, Prettier, and all of `scripts/` (171 of 171). `pnpm test:e2e` not run:
  no app or test file changes, and on this machine it fails on app code identical to a
  green `main` (WS-154); the pull request's CI is the gate of record.
- **`/retro`** is invoked by the owner only (`disable-model-invocation`), so it has not run.

## Follow-ups
