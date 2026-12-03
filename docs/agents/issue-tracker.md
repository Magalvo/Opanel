# Issue tracker: work-item docs

Opanel tracks its work as markdown docs in this repository, following the spec-driven
workflow in `AGENTS.md` section 4. It does not use GitHub Issues: do not run
`gh issue create`, and do not open a parallel backlog anywhere else.

## What the skills' words mean here

| Skill term       | In Opanel                                                        |
| ---------------- | ---------------------------------------------------------------- |
| Spec (a feature) | A work-track, `docs/work-tracks/WT-NN-slug.md`                   |
| Ticket / issue   | A work-item, `docs/work-items/WI-NNN-slug.md`                    |
| Implementation   | The work-item's work-spec, `docs/work-specs/WS-NNN-slug.md`      |
| Blocked by       | The work-item's `Depends on:` line                               |
| Triage state     | The doc's `Status:` line (see `triage-labels.md`)                |
| Comments         | Dated entries under the doc's `## Notes` heading                 |
| Lasting decision | A canonical doc, `docs/canonical/NNNN-slug.md` (see `domain.md`) |

Each new doc starts from the `_TEMPLATE.md` in its directory.

## When a skill says "publish to the issue tracker"

1. Reserve the number first, exactly as `AGENTS.md` section 4 describes ("Reserve a
   number"): a docs-only commit on `main` that adds the doc from its template and its row
   in `docs/README.md`. Ask the owner before pushing to `main`.
2. Fill in the doc on a branch that starts from that commit. A work-item branch never
   edits `docs/README.md`.
3. A spec becomes one work-track; its tickets become work-items that name it on their
   `Work-track:` line, published blockers first so `Depends on:` can name real numbers.

## When a skill says "fetch the relevant ticket"

Read `docs/work-items/WI-NNN-*.md`, then its work-spec if one exists, its work-track, and
the canonical docs they cite. The owner normally passes the number (`WI-NNN`).

## Wayfinding operations

Used by `/wayfinder`. Decision tickets are questions, not shippable work, so they are not
work-items. The map and its tickets are working notes under `.scratch/<effort>/`:

- **Map**: `.scratch/<effort>/map.md` (the Notes / Decisions-so-far / Fog body).
- **Child ticket**: `.scratch/<effort>/issues/NN-<slug>.md`, numbered from `01`, with a
  `Type:` line (`research`/`prototype`/`grilling`/`task`) and a `Status:` line
  (`claimed`/`resolved`).
- **Blocking**: a `Blocked by: NN, NN` line near the top. A ticket is unblocked when every
  file it lists is `resolved`.
- **Frontier**: the open, unblocked, unclaimed files in `.scratch/<effort>/issues/`; first
  by number wins.
- **Claim**: set `Status: claimed` and save before any work.
- **Resolve**: append the answer under `## Answer`, set `Status: resolved`, and add a gist
  and link to the map's Decisions-so-far.

When the way is clear, the outcome lands in the real docs: lasting decisions as canonical
docs, the work as a work-track and its work-items, each through the steps above.
