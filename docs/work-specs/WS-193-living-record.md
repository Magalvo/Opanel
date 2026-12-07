# WS-193 — The living record names Symdeck

- Status: Approved (within WT-23, by the implementing session on 2026-12-07)
- Work-item: [WI-193](../work-items/WI-193-living-record.md)
- Canonical docs: [0011](../canonical/0011-product-name.md)

## Approach

Doc 0011 decisions 3, 6, 8 to 12, and WT-23's implementation decisions, settle every
spelling here. This item renames prose only; no code identifier changes.

1. **Living documents.** Where they name the product, these say Symdeck: `README.md`,
   `AGENTS.md`, `CONTRIBUTING.md`, `SECURITY.md`, `mcp/README.md`, the add-on READMEs,
   `docs/agents.md`, `docs/mcp.md`, `docs/operations.md`, `docs/agents/`, and the
   canonical docs other than 0005 (done by WI-192) and 0011 (the decision itself, which
   names a stored project called Opanel). The changelog's heading paragraph says Symdeck.
   Its entries record changes as they were made and keep their wording (decision 3 names
   the heading only).
2. **Example hostnames** become `symdeck.example.com` and `symdeck.your-company.com`
   (decision 12, and the follow-up from WS-192 so the guides match the MCP server's own
   message).
3. **What stays.** Every identifier in decision 6 (`opanel_app`, `opanel_events`,
   `x-opanel-permission`, `opanel.session_token`, the Compose projects, the databases,
   `opanel-app`, every `OPANEL_` variable), so a command that uses one keeps it. The
   repository URL `github.com/Magalvo/Opanel` and `ghcr.io/magalvo/opanel` (decision 8),
   and a checkout's directory in an example path, such as `/path/to/opanel/mcp/dist`
   or `/srv/opanel`, which is the repository's name. Test fixtures: the project Opanel,
   key `OPA`, and a checkout folder named `Opanel` in the worktree tests (decision 9).
4. **License.** `Copyright (c) 2026 Symdeck contributors`.
5. **Comments we wrote** that name the product say Symdeck, in `src`, `mcp/src`,
   `scripts`, `addons`, the Dockerfile, the Compose files, the Caddyfile and
   `pnpm-workspace.yaml`, including the sentence on the vendored Count Up file. Upstream
   text in a vendored file, and the vendored agent skills, stay. A test title that names
   the product (not a fixture) says Symdeck too, as decision 9 asks of assertions about
   the product's own name.
6. **The guard** (WT-23 seam 3) is `scripts/living-record.test.ts`. It lists the tracked
   files with `git ls-files`, so it reads what the repository holds and nothing ignored.
   - It reads every living Markdown document: not `docs/README.md` (the index commit
     renames it), not work-tracks, work-items or work-specs, not doc 0011, not the
     vendored skills (`vendor/`, `.agents/skills/`, `.claude/skills/`), and of the
     changelog only the text before its first version section.
   - It reads `LICENSE`, and the comments of our source and configuration files: a line
     that starts with a comment marker (`//`, `/*`, `*`, `#`, `--`), or the part of a line
     after ` //` or ` #`. Applied migrations (decision 7) and the generated
     `docs/api/openapi.json` are not ours to edit, and are skipped.
   - It fails on the capitalised prose name as a word, once a repository URL
     (`Magalvo/Opanel`) is taken out. Lower-case identifiers never match, so decision 6
     needs no allow-list.
   - It fails when a stayed identifier was renamed: each identifier of decision 6 is still
     in the file that defines it, and its Symdeck spelling (`symdeck_app`,
     `x-symdeck-permission`, `SYMDECK_URL`, ...) is in no tracked file outside the work
     docs.

## Files

| Path                                                                                      | Change                      |
| ----------------------------------------------------------------------------------------- | --------------------------- |
| `scripts/living-record.ts`, `scripts/living-record.test.ts`                               | create: the guard           |
| `README.md`, `AGENTS.md`, `CONTRIBUTING.md`, `SECURITY.md`, `CHANGELOG.md`, `LICENSE`     | modify: product name        |
| `docs/agents.md`, `docs/mcp.md`, `docs/operations.md`, `docs/agents/*.md`                 | modify: product name, hosts |
| `docs/canonical/0001`, `0003`, `0004`, `0006`, `0007`, `0008`, `0009`, `0010`             | modify: product name        |
| `mcp/README.md`, `addons/posthog/README.md`                                               | modify: product name, hosts |
| Comments in `src`, `mcp/src`, `scripts`, `addons`, Docker, Compose, Caddy, pnpm workspace | modify: product name        |

## Data model changes

None. No migration.

## API contract

None.

## Seams

WT-23 seam 3, the living record: the guard above, over the files the repository tracks.
Catches the old prose name in a living document, the license or a comment we wrote, and a
renamed stayed identifier. Misses the rendered interface (seam 1, WI-191), the tool list
(seam 2, WI-192), a comment whose marker the heuristic does not see (for example a JSX
comment `{/* */}` in the middle of a line), and stored names.

## Test plan (written first, in this order)

| #   | Level | Test                                                                                                           | Covers criterion         |
| --- | ----- | -------------------------------------------------------------------------------------------------------------- | ------------------------ |
| 1   | unit  | `oldNameProblems` flags the prose name in prose and in a comment, and not in a repository URL or an identifier | Guard                    |
| 2   | unit  | The files it reads leave out the index, the work docs, doc 0011, vendored skills and the changelog's versions  | Guard, work docs kept    |
| 3   | unit  | No living document, the license or a comment we wrote names the old product                                    | Documents, license, code |
| 4   | unit  | Each stayed identifier is still in its defining file, and its Symdeck spelling is nowhere                      | Stayed identifiers       |

The existing drift tests (`scripts/operations-guide.test.ts`, `scripts/agents-guide.test.ts`,
`mcp/src/guide.test.ts`, `scripts/docs-index.test.ts`) keep the guides' commands in step.

## Risks and open questions

None for the owner: doc 0011 settles each spelling here. Code identifiers outside
decision 6 that spell `opanel` (the interface-language cookie, the DOM events
`opanel:task-changed`, the `opanel.invalid` probe origin, global keys) are not prose and
not this item's; see Follow-ups.

## Deviations

## Implementation record

## Code review

## Follow-ups
