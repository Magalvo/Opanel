# WS-178 — Shared project skills for Codex, Claude Code and Grok Build

- Status: Done (approved by the owner on 2026-12-05; done on 2026-12-05)
- Work-item: [WI-178](../work-items/WI-178-shared-agent-skills.md)
- Canonical docs: none

## Approach

WS-154 introduced one curated list and generated copies for Claude Code. WS-157 expanded that list to 22. Extend the existing sync command to publish the same list to both discovery directories.

Move the 41 imported skill directories to `vendor/agent-skills/` with their supporting files. Keep `skills-lock.json` at the repository root and keep the existing selection in `scripts/agent-skills.ts`. Treat `.agents/skills/` and `.claude/skills/` as generated directories and commit their real copies so they work on Windows and are available immediately after checkout. Document where to make edits and run `pnpm skills:sync`.

Check that each selected source directory has its manifest before modifying either output. Reuse the existing copy logic and verify that running the command again produces the same files. Keep `disable-model-invocation: true` in the manual skills' `SKILL.md` frontmatter for Claude Code and Grok Build and `policy.allow_implicit_invocation: false` in their `agents/openai.yaml` for Codex.

Before finalizing the upstream update instructions, verify the installer and lockfile behavior for the selected installer version in an isolated staging directory. Document how to stage and review the imported directories and lock changes, refresh the versioned source, then regenerate the outputs. A normal sync runs entirely from checked-in files.

## Files

| Path                           | Change                                                    |
| ------------------------------ | --------------------------------------------------------- |
| `vendor/agent-skills/`         | Store the 41 imported skill directories                   |
| `.agents/skills/`              | Commit generated copies of the 22 selected skills         |
| `.claude/skills/`              | Regenerate copies from the new source                     |
| `scripts/agent-skills.ts`      | Publish the selection to both directories                 |
| `scripts/agent-skills.test.ts` | Extend the existing checks to both outputs and invocation |
| `AGENTS.md`                    | Update the section on skill locations with owner approval |
| `README.md`                    | Describe the shared sync command                          |
| `docs/agents/`                 | Document how to update the imported skills                |

## Data model changes

None.

## API contract

None.

## Seams

Exercise the sync entry point against a temporary tree with two output directories. Check the actual versioned directories and lockfile in the existing Vitest suite. Verify client discovery separately because filesystem checks cannot establish what each client offers in its selector.

## Test plan (written first, in this order)

| #   | Level       | Test                                                                                 |
| --- | ----------- | ------------------------------------------------------------------------------------ |
| 1   | Unit        | Sync writes the same selected files to both targets and replaces stale output        |
| 2   | Unit        | A missing selected manifest leaves both outputs untouched                            |
| 3   | Unit        | A second sync produces the same directories and bytes                                |
| 4   | Integration | Both committed outputs match the selected source files and invocation metadata       |
| 5   | Integration | The versioned source and lock agree, and the selection includes its skill references |
| 6   | Manual      | Check discovery in all three clients and exercise one manual and one automatic skill |

## Risks and open questions

- Grok Build documents discovery by surface. Record the version and surface used for verification. Check the terminal catalog with `grok inspect` and verify the project selector on the surface the team uses.
- Some skill instructions refer to client-specific tools. The discovery check covers visibility and invocation. Porting individual workflows that rely on those tools requires its own scope if the check exposes a gap.

## Deviations

## Implementation record

- **Red:** The publication test failed because the sync function accepted only one destination. The missing-manifest test then showed that a skill without `SKILL.md` was copied anyway. The repository checks failed with 41 entries in `.agents/skills/` and no vendored source directory. A review regression test also showed that directory links in a generated skill were followed during file comparison.
- **Green:** `pnpm skills:sync` copied 22 skills to each destination. Comparing the migration against `main` confirmed all 132 original files and 41 lock entries are intact. The skill and index tests pass, including the missing-manifest check, a second sync and the check for unexpected links.
- **Upstream update:** `skills@1.10.1 update --project --yes code-review` ran from a temporary Git checkout seeded with the 41 imported skills and the lockfile. It reported the skill up to date and retained all 41 directories and lock entries. The test did not require a change to the checked-in lockfile.
- **Quality gate:** `pnpm check` passed after fixing a lint finding in the new test. The first `pnpm test` run, concurrent with other checks, reported four failures in existing networking and database tests. Those four files passed in isolation and the full rerun passed all 3,612 tests. Playwright passed all 165 tests.
- **Codex:** App Server `skills/list` in 0.173.0-alpha.4.1 reported 22 enabled project skills, including `implement` and `tdd`.
- **Grok Build:** On Windows, 3.33.23 listed 44 rows under Opanel in Customize because it displays both copies. The composer offered single results for `/implement` and `/tdd` on the local WI-178 branch. No prompt was submitted.
- **Claude Code:** In Claude Desktop 6.28899.6 on Windows, the local Opanel composer offered `/implement` and `/tdd` with the project label. The two manifests in `.claude/skills/` are byte-identical on `main` and the WI-178 branch. No prompt was submitted.
- **Code review:** The spec review verified the exact imported and generated Git trees. Follow-up fixes updated the README, documented whole-directory replacement for upstream updates and made the tests detect unexpected links. The standards review found work had started in the primary checkout. The branch is moved to its own worktree for subsequent work, and the primary checkout returns to `main`.

## Follow-ups

- Check whether a future Grok Build release deduplicates entries in Customize. The command selector already presents single entries in the tested release.
