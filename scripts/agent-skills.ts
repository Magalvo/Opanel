// WS-178: publish the curated project skills as real directories for the three clients.
import { cpSync, mkdirSync, readdirSync, rmSync, statSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

import { z } from "zod";

import { ROOT } from "./doc-checks";

/** The rows of the skill table in AGENTS.md ("Which skill, when"), by section 4 step. */
export type SkillStep = "sharpen" | "spec" | "build" | "ship" | "incoming" | "session";

export interface AgentSkill {
  readonly name: string;
  readonly step: SkillStep;
  readonly why: string;
}

/** The curated skills, in the rows of the AGENTS.md skill table (WS-154, WS-157). */
export const AGENT_SKILLS: readonly AgentSkill[] = [
  { name: "grill-with-docs", step: "sharpen", why: "grill, recording terms and decisions" },
  { name: "grilling", step: "sharpen", why: "stress-test a plan before it is written down" },
  { name: "prototype", step: "sharpen", why: "a throwaway answer to a design question" },
  { name: "research", step: "sharpen", why: "facts from primary sources, rule 13" },
  { name: "to-questionnaire", step: "sharpen", why: "questions only someone else can answer" },
  { name: "wayfinder", step: "sharpen", why: "chart work too big for one session" },
  { name: "to-spec", step: "spec", why: "a conversation becomes a work-track" },
  { name: "to-tickets", step: "spec", why: "a work-track becomes work-items" },
  { name: "codebase-design", step: "spec", why: "deep-module vocabulary for seams" },
  { name: "domain-modeling", step: "spec", why: "the glossary and canonical docs" },
  { name: "implement", step: "build", why: "/implement WI-NNN: one work-item, end to end" },
  { name: "implement-spec", step: "build", why: "a track's frontier, one session per item" },
  { name: "tdd", step: "build", why: "red, green, refactor (section 5)" },
  { name: "diagnosing-bugs", step: "build", why: "a loop for hard bugs" },
  { name: "code-review", step: "ship", why: "review against standards and the work-spec" },
  { name: "pr", step: "ship", why: "the pull request body" },
  { name: "retro", step: "ship", why: "after a work-item, improve the environment" },
  { name: "triage", step: "incoming", why: "incoming work into work-items" },
  { name: "improve-codebase-architecture", step: "incoming", why: "find deepening opportunities" },
  { name: "handoff", step: "session", why: "pass a session on to the next" },
  { name: "setup-matt-pocock-skills", step: "session", why: "re-run the docs/agents/ setup" },
  { name: "writing-for-agents", step: "session", why: "editing AGENTS.md and skills" },
];

/** Files and links relative to a skill directory, without following links. */
export function skillFiles(directory: string): string[] {
  return readdirSync(directory, { withFileTypes: true })
    .flatMap((entry) =>
      entry.isDirectory() && !entry.isSymbolicLink()
        ? skillFiles(join(directory, entry.name)).map((file) => `${entry.name}/${file}`)
        : [entry.name],
    )
    .sort();
}

/** Replaces each target with copies of the named skills from the source. */
export function syncSkills(
  source: string,
  targets: readonly string[],
  names: readonly string[],
): void {
  for (const name of names) {
    const manifest = join(source, name, "SKILL.md");
    if (!statSync(manifest, { throwIfNoEntry: false })?.isFile()) {
      throw new Error(`Missing skill manifest: ${manifest}`);
    }
  }
  for (const target of targets) {
    mkdirSync(target, { recursive: true });
    for (const entry of readdirSync(target)) {
      rmSync(join(target, entry), { recursive: true, force: true });
    }
    for (const name of names) {
      cpSync(join(source, name), join(target, name), { recursive: true, dereference: true });
    }
  }
}

/** The skills of `known` that markdown names, as a slash command or a code span. */
export function skillReferences(markdown: string, known: readonly string[]): string[] {
  return known.filter((name) => {
    const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    return new RegExp(`[/\`]${escaped}(?![\\w-])`).test(markdown);
  });
}

const lockSchema = z.object({ skills: z.record(z.string(), z.unknown()) });

/** The skill names skills-lock.json pins. */
export function lockedSkills(json: string): string[] {
  return Object.keys(lockSchema.parse(JSON.parse(json)).skills);
}

const commandHookSchema = z.object({
  type: z.literal("command"),
  command: z.string(),
  args: z.array(z.string()).optional(),
  timeout: z.number().optional(),
});

const settingsSchema = z.object({
  permissions: z.object({
    allow: z.array(z.string()),
    deny: z.array(z.string()),
  }),
  // The session-start hook (WS-175).
  hooks: z
    .object({
      SessionStart: z
        .array(z.object({ matcher: z.string().optional(), hooks: z.array(commandHookSchema) }))
        .optional(),
    })
    .optional(),
});

/** The parts of `.claude/settings.json` this repository relies on. */
export function claudeSettings(json: string): z.infer<typeof settingsSchema> {
  return settingsSchema.parse(JSON.parse(json));
}

function main(): void {
  const names = AGENT_SKILLS.map((skill) => skill.name);
  const targets = [join(ROOT, ".agents", "skills"), join(ROOT, ".claude", "skills")];
  syncSkills(join(ROOT, "vendor", "agent-skills"), targets, names);
  process.stdout.write(
    `Copied ${String(names.length)} skills into .agents/skills/ and .claude/skills/.\n`,
  );
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main();
}
