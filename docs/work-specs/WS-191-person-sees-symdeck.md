# WS-191 — A person sees Symdeck

- Status: Done (approved within WT-23 by the implementing session on 2026-12-06; done on
  2026-12-06)
- Work-item: [WI-191](../work-items/WI-191-person-sees-symdeck.md)
- Canonical docs: [0011](../canonical/0011-product-name.md)

## Approach

One constant holds the prose name from doc 0011 decision 1. Every sentence a person reads
in this item uses it, so the brand, the document title, the version line, the system
speaker, the signed-out headings, the agent explanation, and the operator's schema and
startup sentences cannot drift apart. The mark beside the brand is the name's first
letter, and it stays hidden from the accessible name. Comments that mention the product,
machine identifiers, and a stored project name are left for their own decisions (doc 0011
decisions 6, 9, and 11; WI-193).

## Files

| Path                                                   | Change                                                    |
| ------------------------------------------------------ | --------------------------------------------------------- |
| `src/lib/product-name.ts`                              | create: the prose name                                    |
| Interface modules that show the product name           | modify: read the constant                                 |
| `src/server/db/schema-version.ts`, `src/server/env.ts` | modify: operator sentences                                |
| `GLOSSARY.md`                                          | modify: title and the two sentences that name the product |
| The seam tests below                                   | modify: expect Symdeck                                    |
| `CHANGELOG.md`                                         | modify: one Unreleased line                               |

## Data model changes

None.

## API contract

None. The OpenAPI title is WI-192.

## Seams

WT-23 seam 1, what a person sees. Catches the brand, the document title, the version
line, the system speaker, the agent explanation, the signed-out headings, and the
operator sentences that name the product. Misses the documents, the tools, and the
packages (seams 2 and 3). A project fixture named Opanel is not this seam.

## Test plan (written first, in this order)

| #   | Level       | Test                                                         | Covers criterion               |
| --- | ----------- | ------------------------------------------------------------ | ------------------------------ |
| 1   | unit        | Home brand link and account-menu version line                | Brand and version              |
| 2   | integration | Root layout document title                                   | Document title                 |
| 3   | unit        | Activity sentence and system comment with no actor           | System speaker                 |
| 4   | unit        | Agents empty state and the new-agent description             | Agent explanation              |
| 5   | e2e         | Sign-in heading, and the account menu on the profile journey | Signed-out heading and version |
| 6   | unit        | Schema mismatch sentences                                    | Operator sentence              |

## Risks and open questions

None for the owner. The signed-out headings and the operator sentences are interface
sentences that name the product (WT-23 implementation decisions); they were not a separate
bullet on the work-item, and they follow the same constant. Comments stay in WI-193.

## Deviations

Page titles that never named the product stay as they are (`Home`, `Projects`, and the
rest). The root document title, which was the product name, is Symdeck. A template that
would put the product name on every tab is a new sentence, and doc 0011 decision 14
renames a sentence where it lives rather than adding the name to titles that did not
have it. The setup headings and the two startup sentences gained assertions in the
review pass; they were already using the constant.

After `main` took in WI-180 and WI-181 (WT-22), the sign-in and setup headings, the setup
title and the account menu's labels live in the interface catalogue. The four catalogue
sentences that name the product (`signedOut.signIn.heading` and `signedOut.setup.title`,
in English and European Portuguese) are built from `PRODUCT_NAME` in
`src/lib/i18n/messages/signed-out.ts`, so the name stays in one place (doc 0011 decision 1)
in both languages; the pages take WI-180's `SignedOutPage` as they are on `main`. WI-180's
tests that read those headings now expect Symdeck.

## Implementation record

- **Reproduced first:** the seam tests expected Symdeck and received Opanel. Ten failed
  across the brand, the version line, the system speaker, the agent sentences, and the
  schema sentences, before any production code changed.
- **Red:** `cb19f7f`, ten failures.
- **Existing tests changed:** the account-menu version line, the shell brand link and
  version line, the activity sentence with no actor, the system-comment speaker (the
  stored body "From Opanel" stays), the agents empty state and the new-agent description,
  the schema mismatch sentences, the profile end-to-end version line, and the sign-in
  heading. The root layout test gained the document title.
- **Quality gate:** `pnpm typecheck`, `pnpm lint`, and `pnpm format:check` passed.
  `pnpm exec vitest run --project unit --project ui` passed, 2361 tests. The integration
  and end-to-end runs need Docker, which this machine does not have, so the layout
  integration test and the two end-to-end assertions were not executed here.
- **Merge of `main` (2026-12-06, coordinator session):** conflicts in `CHANGELOG.md` (both
  lines kept), the sign-in and setup pages (`main`'s `SignedOutPage` taken), and the
  account menu (translated role kept, `PRODUCT_NAME` on the version line). The full gate,
  integration and end-to-end included, ran on the merged result on Windows with Docker.

## Follow-ups

None. Comments that still say the old name, and the living documents, are WI-193.
Machine identifiers and the packages are WI-192.

### From `/retro` (2026-12-07, written by the coordinator session)

The implementing session (Cursor) ran no `/retro`, so the coordinator wrote this one from
the record: the branch's commits, this work-spec, pull request #202, and the merge of
`main` on 2026-12-06. In order of severity. Each is a proposal, not done here.

1. **Automated checks: a work-spec can reach `Done` with no review record and no retro.**
   This work-spec mentions a "review pass" but records no `/code-review` findings or
   answers, and it had no `/retro` until this one. AGENTS.md section 7 asks for both. A
   check in `scripts/docs-index.test.ts` could require, in a work-spec marked `Done` from a
   chosen date on, a review record and a "From `/retro`" heading (or "None" with a reason).
2. **Information access: an item built where the project's skills and database are not.**
   `docs/agents/skills.md` publishes the skills for Codex, Claude Code and Grok Build; it
   does not name Cursor, which built this item. The Cursor environment also had no Docker,
   so the integration and end-to-end runs first happened in CI and then on the
   coordinator's merge. Either name Cursor in `docs/agents/skills.md` with how it finds the
   skills and a database (as doc 0009 does for a Claude cloud session), or say there that
   items go to the listed tools only.
3. **Automated checks: the product name written into catalogue sentences.** WT-22 moved
   the sign-in and setup headings into the catalogue with the literal name, while this
   item moved the same headings to `PRODUCT_NAME`. The clash did not show as a text
   conflict; it was found by reading the merge. A unit test that no file in
   `src/lib/i18n/messages/` contains the literal product name (old or new) would have
   caught it, and keeps doc 0011 decision 1 true for every later catalogue.
4. **Navigation: two approved tracks changing the same sentences.** WT-23 was approved on
   2026-12-06 while WT-22 was translating the same screens; neither track names the other.
   When a track is approved while another is in progress, its work-items' Notes (or the
   index's "Where the project stands") could name the shared files and which track adapts.
5. **Process: status lines changed on `main` after the merge.** The pull request merged
   with WI-191 and WS-191 still `Approved`; their `Done` lines came in the index commit
   `982d89e`, which AGENTS.md section 4 limits to `docs/README.md`. WI-192 merged the same
   way. Either the pull request sets `Done` before it merges (the `pr` skill could check),
   or section 4 allows an index commit to close a merged item's status lines.
