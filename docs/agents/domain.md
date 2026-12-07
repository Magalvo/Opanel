# Domain docs

How the engineering skills should consume this repo's domain documentation when exploring
the codebase. Symdeck is a single context: one glossary and one set of decisions for the
whole repo, `mcp/` included.

## Before exploring, read these

- **`GLOSSARY.md`** at the repo root.
- **`docs/canonical/`**: Symdeck's ADRs. Read the canonical docs that touch the area you
  are about to work in. Wherever a skill says `docs/adr/`, read `docs/canonical/`.

If `GLOSSARY.md` does not exist, **proceed silently**. Don't flag its absence and don't
create it upfront: `/domain-modeling` (reached via `/grill-with-docs` and
`/improve-codebase-architecture`) creates it when a term actually gets resolved.

## Recording a decision

A new lasting decision is a canonical doc, `docs/canonical/NNNN-slug.md`, from that
directory's `_TEMPLATE.md`. Its number is reserved on `main` like any other doc
(`AGENTS.md` section 4), and it becomes `Approved` only by the owner. Never create
`docs/adr/`.

## Use the glossary's vocabulary

When your output names a domain concept (in a work-item title, a refactor proposal, a
hypothesis, a test name), use the term as defined in `GLOSSARY.md`. Don't drift to synonyms
the glossary explicitly avoids.

If the concept you need isn't in the glossary yet, that's a signal: either you're inventing
language the project doesn't use (reconsider) or there's a real gap (note it for
`/domain-modeling`).

## Flag conflicts with canonical docs

If your output contradicts a canonical doc, stop and raise it rather than silently
overriding (`AGENTS.md` section 6, rule 11):

> _Contradicts canonical doc 0002 (live sync), but worth reopening because…_
