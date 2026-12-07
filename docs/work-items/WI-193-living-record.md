# WI-193 — The living record names Symdeck

- Status: Done (with WT-23, approved by the owner on 2026-12-06; done on 2026-12-07)
- Work-track: [WT-23](../work-tracks/WT-23-product-name.md)
- Depends on: [WI-191](WI-191-person-sees-symdeck.md),
  [WI-192](WI-192-agent-tools-and-packages.md)
- Work-spec: [WS-193](../work-specs/WS-193-living-record.md)

## What to build

The living record names Symdeck, and a test keeps it there. Living documents other than
doc 0005, the license, the changelog heading, and a comment we wrote that names the
product all use Symdeck. A repository URL, a stayed identifier, the docs index, and an
approved work-track, work-item, or work-spec keep the spelling they have. Upstream text
in a vendored file stays; the sentence we added on the vendored Count Up file uses
Symdeck.

## Acceptance criteria

- [ ] The README files, `AGENTS.md`, `CONTRIBUTING.md`, `SECURITY.md`, the canonical docs
      other than doc 0005, `docs/agents`, `docs/agents.md`, `docs/mcp.md`, the operations
      guide, the add-on READMEs, and the changelog heading say Symdeck where they name
      the product.
- [ ] The operations guide's example hostnames use Symdeck. A command in that guide that
      uses a stayed identifier from doc 0011 decision 6 keeps that identifier.
- [ ] The license reads `Copyright (c) 2026 Symdeck contributors`.
- [ ] A comment we wrote that names the product says Symdeck, including the license
      sentence on the vendored Count Up file. Upstream vendored text is unchanged.
- [ ] The guard test (WT-23 seam 3) fails when a living document it reads still uses the
      old prose name outside a repository URL or a stayed identifier, and fails when a
      stayed identifier was renamed. It does not read the docs index, and it does not
      read work-tracks, work-items, or work-specs.
- [ ] Work-tracks, work-items, and work-specs are not rewritten. No migration.

## Notes

This item starts only after WI-191 and WI-192 have merged, so the guard sees the
glossary and doc 0005 already renamed. It does not edit `docs/README.md`. When it is
done, the owner is asked for the index commit in WT-23's exit: the docs index title, and
any row title that still names the old product.
