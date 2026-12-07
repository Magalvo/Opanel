# Project skills

Edit skill sources in `vendor/agent-skills/`. `scripts/agent-skills.ts` selects the project skills from that collection. Run `pnpm skills:sync` after changing either the source or the selection, and commit both generated directories with the change.

Codex and Grok Build discover the selection from `.agents/skills/`. Claude Code uses `.claude/skills/`. Both directories are committed as real copies so a fresh checkout can use them immediately. `pnpm test` checks the selection, the generated files and the invocation policy.

Skills that require explicit invocation carry `disable-model-invocation: true` in `SKILL.md` for Claude Code and Grok Build and `policy.allow_implicit_invocation: false` in `agents/openai.yaml` for Codex. Keep both settings when updating a manual skill.

## Update an upstream skill

1. Create a temporary directory outside the Symdeck tree. Copy `skills-lock.json` into it and copy the contents of `vendor/agent-skills/` into its `.agents/skills/`.
2. From the temporary directory, run `npx skills@1.10.1 update --project --yes <skill-name>` for the skill you want to update. With the name omitted, the command checks every project skill recorded in the lock.
3. Review the staged skill files and `skills-lock.json`. Check the invocation settings and any newly referenced skills before accepting the changes.
4. Replace each corresponding directory in `vendor/agent-skills/` with the reviewed directory so files removed upstream are removed locally too. Copy the reviewed lockfile to the Symdeck root. Run `pnpm skills:sync` from Symdeck and commit the source, lockfile and generated changes together.
