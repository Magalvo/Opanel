# WI-178 — Shared project skills for Codex, Claude Code and Grok Build

- Status: Done (approved by the owner on 2026-12-05; done on 2026-12-05)
- Work-track: none
- Depends on: none
- Work-spec: [WS-178](../work-specs/WS-178-shared-agent-skills.md)

## What to build

A fresh Opanel checkout exposes the same 22 project skills in Codex, Claude Code and Grok Build. Contributors update the two generated directories with `pnpm skills:sync`. The repository keeps all 41 imported skills and their lock entries so the project can revise its selection later.

## Acceptance criteria

- [ ] One existing list selects the 22 project skills. Both discovery directories contain exactly that selection as real directories.
- [ ] A single `pnpm skills:sync` regenerates both directories from the versioned source and produces identical results on repeated runs.
- [ ] All 41 imported skills and their lock entries survive the migration. The documented update workflow imports changes outside the live discovery directories before publishing the chosen skills.
- [ ] The 12 manually invoked skills remain manual in all three clients. The remaining project skills retain their current invocation policy.
- [ ] Automated checks detect missing, extra or changed files in either generated directory. A checkout is usable without running a setup command.

## Notes

The owner agreed to retain the 41 imports, publish the same 22 to all three clients and preserve explicit invocation for the 12 manual skills.
