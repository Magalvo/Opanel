# WI-154 — One Claude Code setup on every device

- Status: Done (approved by the owner on 2026-12-03, with WS-154; done on 2026-12-03)
- Work-track: none: asked by the owner on 2026-12-03, after the agent skills were vendored
  (pull request #161) and configured for the work-item workflow (pull request #164)
- Depends on: none
- Work-spec: [WS-154](../work-specs/WS-154-claude-setup.md)

## Outcome

Any clone of the repository, on any device and operating system, gives Claude Code the same
instructions, the same curated agent skills and the same shared permissions, with nothing
to set up by hand. The skills that load are the ones that fit the spec-driven workflow
(`AGENTS.md` section 4), and a check fails when the committed setup drifts from what it
declares.

Today the 41 vendored skills reach Claude Code through symlinks in `.claude/skills/`. A
Windows checkout without symlink rights (no Developer Mode) gets one-line text files
instead, so no skill loads; on 2026-12-03 even `git worktree add` failed on them. Nothing
says which skills fit the workflow, and there is no `CLAUDE.md` or shared
`.claude/settings.json`.

## Acceptance criteria

- [ ] `CLAUDE.md` at the root imports `AGENTS.md` and holds no rules of its own.
- [ ] `.claude/skills/` holds real directories, not symlinks, for exactly the curated skills
      declared in one list, each identical to its copy in `.agents/skills/`.
- [ ] Every curated skill is pinned in `skills-lock.json`, and every skill a curated skill
      refers to is curated too.
- [ ] One command copies the curated skills from `.agents/skills/` into `.claude/skills/`
      and removes any other, so updating a skill is: `npx skills` update, then that command.
- [ ] `AGENTS.md` says which curated skill serves which step of section 4, and names every
      curated skill.
- [ ] A committed `.claude/settings.json` allows the quality-gate commands and read-only
      `git` and `gh` commands, and denies reading secret env files and destructive `git`
      commands; personal settings stay in `.claude/settings.local.json`, which Git ignores.
- [ ] `pnpm test` fails when any of the above drifts.
- [ ] A fresh clone on Windows without symlink rights loads the curated skills.

## Notes

- WS-060 section 4 left open "whether `.claude/` settings are ever committed"; this item
  decides it.
