# WS-154 — One Claude Code setup on every device

- Status: Approved (approved by the owner on 2026-12-03, with the recommendations of
  questions 1 to 3: copies, the 18 skills of section 2, read-only allowances)
- Work-item: [WI-154](../work-items/WI-154-claude-setup.md)
- Canonical docs: none changed. Builds on WS-060 section 4 (`.claude/` is ignored by
  Prettier and ESLint) and on `docs/agents/` (pull request #164).

## Approach

### 1. `CLAUDE.md` imports `AGENTS.md`

Claude Code reads `CLAUDE.md`; other agents read `AGENTS.md`. A root `CLAUDE.md` holds one
`@AGENTS.md` import and an HTML comment saying that every instruction belongs in
`AGENTS.md`. `AGENTS.md` stays the only constitution, so the two can never disagree. Before
writing it, the implementer reads the Claude Code documentation on memory files and
imports, for the version in use (hard rule 13).

### 2. Real copies of the curated skills

`npx skills add` keeps installing every skill into `.agents/skills/`, pinned by
`skills-lock.json`; that stays the source. `.claude/skills/` stops being symlinks: it holds
real copies of the curated skills only, so a checkout works without symlink rights and
loads only skills that fit the workflow.

`scripts/agent-skills.ts` declares the curated list, one line of why per skill, grouped by
the section 4 step it serves:

| Step                    | Skills                                                                        |
| ----------------------- | ----------------------------------------------------------------------------- |
| 2. Find or propose work | `grilling`, `grill-with-docs`, `to-spec`, `to-tickets`, `triage`, `wayfinder` |
| 3. Draft the work-spec  | `research`, `prototype`, `codebase-design`, `domain-modeling`                 |
| 5. Implement with TDD   | `tdd`, `diagnosing-bugs`                                                      |
| Review and ship         | `code-review`, `pr`, `improve-codebase-architecture`                          |
| Sessions and setup      | `handoff`, `setup-matt-pocock-skills`, `writing-for-agents`                   |

That is 18 of the 41. The list is closed: every skill a curated skill names
(`improve-codebase-architecture` names `codebase-design`, `setup-matt-pocock-skills` names
`wayfinder`, and so on) is curated too. Left out: skills for other kinds of projects
(`scaffold-exercises`, `migrate-to-shoehorn`, `perfect-docs`, `design-motion-principles`,
`setup-ts-deep-modules`, `setup-pre-commit`, `teach`, the four `writing-*` skills but
`writing-for-agents`), ones from the upstream `in-progress` folder (`chief-of-staff`,
`software-factory`, `loop-me`), routers over skills that are left out (`ask-matt`), and
ones the workflow covers another way (`implement` and `implement-spec` by section 5,
`grill-me` by `grilling`, `claude-handoff`, `retro`, `wait-what`, `wizard`,
`to-questionnaire`, `git-guardrails-claude-code` by section 4 below).

`pnpm skills:sync` (`scripts/agent-skills.ts`) copies each curated skill from
`.agents/skills/` to `.claude/skills/`, replacing whatever is there (a symlink, a stub file
or an old copy), and deletes any entry that is not curated. The other agents that read
`.agents/skills/` keep all 41; only Claude Code's view is curated.

### 3. `AGENTS.md` says which skill serves which step

The `## Agent skills` section gains the table above, and two rules: a skill never overrides
`AGENTS.md` (`tdd` follows section 5, `code-review` checks against sections 5 to 7), and
this repository's `code-review` skill takes the place of Claude Code's built-in one.

### 4. A shared `.claude/settings.json`

Committed, and read by every Claude Code session in the repository. It holds only what
must be the same for everyone:

- **allow**: `pnpm` and `corepack pnpm` running `check`, `typecheck`, `lint`,
  `format:check`, `test`, `test:e2e`, `skills:sync`; read-only `git` (`status`, `diff`,
  `log`, `show`, `fetch`, `branch`) and `gh` (`pr view`, `pr checks`, `pr list`);
  `docker compose up -d` and `docker compose ps`.
- **deny**: reading `.env`, `.env.local` and `.env.production` (the committed examples and
  `.env.test` stay readable); `git push --force`, `git push -f`, `git reset --hard`,
  `git clean`, `git branch -D`.

Deny rules in settings, not the `git-guardrails-claude-code` hook: they need no script, so
they work the same on Windows and Unix. Plain `git push` stays allowed, because index
commits (section 4) push to `main`. The exact rule syntax is taken from the Claude Code
settings documentation for the version in use (hard rule 13). Model, theme, output style
and personal allowances stay in each person's `~/.claude/settings.json` or the
repository's `.claude/settings.local.json`, which `.gitignore` gains.

### 5. What Prettier and ESLint read

WS-060 has them skip all of `.claude/`. That stays true for skills and local state;
`.prettierignore` changes `.claude/` to `.claude/*` with `!.claude/settings.json`, so the
one shared file is formatted like the rest. ESLint is unchanged (it reads no JSON there).

## Files

| Path                           | Change                                                          |
| ------------------------------ | --------------------------------------------------------------- |
| `CLAUDE.md`                    | create: the `@AGENTS.md` import                                 |
| `AGENTS.md`                    | modify: the skill table and rules in `## Agent skills`          |
| `scripts/agent-skills.ts`      | create: the curated list, `syncSkills`, the `skills:sync` entry |
| `scripts/agent-skills.test.ts` | create: the tests below                                         |
| `package.json`                 | modify: `skills:sync` script                                    |
| `.claude/skills/*`             | replace: 41 symlinks become 18 directories                      |
| `.claude/settings.json`        | create                                                          |
| `.gitignore`                   | modify: `.claude/settings.local.json`                           |
| `.prettierignore`              | modify: `.claude/*`, `!.claude/settings.json`                   |

## Data model changes

None.

## API contract

None.

## Test plan (written first, in this order)

All in `scripts/agent-skills.test.ts`, run by `pnpm test`, reading the repository like
`scripts/docs-index.test.ts` does. The settings file is parsed with a Zod schema of the
fields the tests rely on (hard rule 4).

| #   | Level | Test                                                                                                       | Covers criterion |
| --- | ----- | ---------------------------------------------------------------------------------------------------------- | ---------------- |
| 1   | unit  | `syncSkills` on a temporary tree copies curated skills, replaces a symlink stub, deletes others            | 4                |
| 2   | unit  | `.claude/skills/` holds exactly the curated names, each a directory, none a symlink                        | 2                |
| 3   | unit  | each curated skill's files are byte-identical to `.agents/skills/<name>`                                   | 2                |
| 4   | unit  | each curated skill is in `skills-lock.json`; each skill a curated `SKILL.md` names is curated              | 3                |
| 5   | unit  | `CLAUDE.md` is the `@AGENTS.md` import and a comment, nothing else                                         | 1                |
| 6   | unit  | `AGENTS.md`'s `## Agent skills` section names every curated skill and no other vendored one                | 5                |
| 7   | unit  | `.claude/settings.json` parses; denies the env files and `git` commands of section 4; no bare `Bash` allow | 6                |
| 8   | unit  | `.gitignore` ignores `.claude/settings.local.json`; Prettier checks `.claude/settings.json`                | 6                |

Criterion 8 (a fresh clone on Windows without symlink rights) is checked by hand once:
`git -c core.symlinks=false clone`, then a Claude Code session lists the 18 skills. The
result goes in the implementation record.

## Risks and open questions

1. **Copies, or keep the symlinks?** Recommended: copies. They work on every checkout and
   test 3 keeps them identical to the source. Alternative: keep symlinks and document
   Developer Mode plus `core.symlinks=true` per device; no duplication, but every new
   Windows device starts broken, as this one did.
2. **The curated list.** Recommended: the 18 in section 2. The owner may add or drop any;
   test 4 then says whether the list is still closed.
3. **Commands the settings allow.** Recommended: the quality gate and read-only commands
   only, so anything that changes state still asks. Alternative: also allow `git commit`
   and `git push`, fewer prompts but no pause before pushing to `main`.
4. **Risk:** the copies double the skill files in the repository (55 files, about 2,700
   lines, for the 18 skills). Accepted for checkouts that always work.
5. **Risk:** Claude Code's settings and memory formats change between versions. Tests 5
   and 7 check only the shape this spec relies on; the implementer re-reads the docs for
   the installed version.

## Deviations

## Implementation record

## Follow-ups
