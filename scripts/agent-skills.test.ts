// WS-154 and WS-178: both discovery directories mirror the selected source skills.
import {
  existsSync,
  lstatSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { afterEach, describe, expect, it } from "vitest";

import {
  AGENT_SKILLS,
  claudeSettings,
  lockedSkills,
  skillFiles,
  skillReferences,
  syncSkills,
} from "./agent-skills";
import { read, ROOT } from "./doc-checks";

const CURATED = AGENT_SKILLS.map((skill) => skill.name);
const VENDORED = join(ROOT, "vendor", "agent-skills");
const OUTPUTS = [join(ROOT, ".agents", "skills"), join(ROOT, ".claude", "skills")];

function vendoredNames(): string[] {
  return readdirSync(VENDORED, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name);
}

describe("syncSkills", () => {
  let temporary: string | undefined;
  afterEach(() => {
    if (temporary) rmSync(temporary, { recursive: true, force: true });
  });

  it("publishes the selected skills to both clients and replaces stale files", () => {
    temporary = mkdtempSync(join(tmpdir(), "agent-skills-"));
    const source = join(temporary, "source");
    const target = join(temporary, "target");
    const sharedTarget = join(temporary, "shared");
    for (const name of ["a", "b", "c"]) {
      mkdirSync(join(source, name, "nested"), { recursive: true });
      writeFileSync(join(source, name, "SKILL.md"), `# ${name}\n`);
      writeFileSync(join(source, name, "nested", "more.md"), `more ${name}\n`);
    }
    mkdirSync(target);
    // What Git writes for a symlink on a checkout without symlink rights.
    writeFileSync(join(target, "a"), "../../.agents/skills/a");
    mkdirSync(join(target, "old"));
    writeFileSync(join(target, "old", "SKILL.md"), "# old\n");
    mkdirSync(join(sharedTarget, "unselected"), { recursive: true });

    for (const run of ["first", "second"]) {
      syncSkills(source, [target, sharedTarget], ["a", "b"]);

      for (const output of [target, sharedTarget]) {
        expect(readdirSync(output).sort(), run).toEqual(["a", "b"]);
        for (const name of ["a", "b"]) {
          expect(lstatSync(join(output, name)).isDirectory()).toBe(true);
          expect(skillFiles(join(output, name))).toEqual(skillFiles(join(source, name)));
          expect(readFileSync(join(output, name, "SKILL.md"), "utf8")).toBe(`# ${name}\n`);
          expect(readFileSync(join(output, name, "nested", "more.md"), "utf8")).toBe(
            `more ${name}\n`,
          );
        }
      }
    }
  });

  it("keeps both outputs intact if a selected source has no manifest", () => {
    temporary = mkdtempSync(join(tmpdir(), "agent-skills-"));
    const source = join(temporary, "source");
    mkdirSync(join(source, "missing"), { recursive: true });
    const targets = [join(temporary, "first"), join(temporary, "second")];
    for (const target of targets) {
      mkdirSync(target);
      writeFileSync(join(target, "previous.md"), "previous output\n");
    }

    expect(() => {
      syncSkills(source, targets, ["missing"]);
    }).toThrow(/missing.*SKILL\.md/);
    for (const target of targets) {
      expect(readdirSync(target)).toEqual(["previous.md"]);
      expect(readFileSync(join(target, "previous.md"), "utf8")).toBe("previous output\n");
    }
  });

  it("includes unexpected links when listing a generated skill's files", () => {
    temporary = mkdtempSync(join(tmpdir(), "agent-skills-"));
    const output = join(temporary, "output");
    const linked = join(temporary, "linked");
    mkdirSync(output);
    mkdirSync(linked);
    writeFileSync(join(output, "SKILL.md"), "# Skill\n");
    writeFileSync(join(linked, "hidden.md"), "# Linked file\n");
    symlinkSync(linked, join(output, "extra"), "junction");

    expect(skillFiles(output)).toEqual(["SKILL.md", "extra"]);
  });
});

describe("the curated skills (WS-154 and WS-178)", () => {
  it("both outputs hold exactly the curated skills, as real directories", () => {
    for (const output of OUTPUTS) {
      const entries = readdirSync(output).sort();
      expect(entries, output).toEqual([...CURATED].sort());
      for (const name of entries) {
        const stat = lstatSync(join(output, name));
        expect(stat.isSymbolicLink(), name).toBe(false);
        expect(stat.isDirectory(), name).toBe(true);
      }
    }
  });

  it("test 3: each copy is byte-identical to its vendored source", () => {
    for (const name of CURATED) {
      const source = skillFiles(join(VENDORED, name));
      for (const output of OUTPUTS) {
        expect(skillFiles(join(output, name)), name).toEqual(source);
        for (const file of source) {
          const generated = join(output, name, file);
          expect(lstatSync(generated).isFile(), generated).toBe(true);
          expect(
            readFileSync(generated).equals(readFileSync(join(VENDORED, name, file))),
            generated,
          ).toBe(true);
        }
      }
    }
  });

  it("test 4: each curated skill is pinned, and the skills it names are curated too", () => {
    const lock = lockedSkills(read("skills-lock.json"));
    const vendored = vendoredNames();
    expect(vendored.toSorted()).toEqual(lock.toSorted());
    for (const name of CURATED) {
      expect(lock, name).toContain(name);
      const markdown = skillFiles(join(VENDORED, name))
        .filter((file) => file.endsWith(".md"))
        .map((file) => readFileSync(join(VENDORED, name, file), "utf8"))
        .join("\n");
      const missing = skillReferences(markdown, vendored).filter(
        (reference) => reference !== name && !CURATED.includes(reference),
      );
      expect(missing, `${name} names skills that are not curated`).toEqual([]);
    }
  });

  it("preserves the explicit-only policy for the 12 manual skills in both outputs", () => {
    const manual = [
      "grill-with-docs",
      "handoff",
      "implement",
      "implement-spec",
      "improve-codebase-architecture",
      "retro",
      "setup-matt-pocock-skills",
      "to-questionnaire",
      "to-spec",
      "to-tickets",
      "triage",
      "wayfinder",
    ];
    for (const output of OUTPUTS) {
      const claudeAndGrok = CURATED.filter((name) => {
        const manifest = readFileSync(join(output, name, "SKILL.md"), "utf8");
        const frontmatter = manifest.split(/^---\s*$/m)[1] ?? "";
        return /^disable-model-invocation: true$/m.test(frontmatter);
      });
      const codex = CURATED.filter((name) => {
        const metadata = join(output, name, "agents", "openai.yaml");
        return (
          existsSync(metadata) &&
          /^policy:\r?\n  allow_implicit_invocation: false\r?$/m.test(
            readFileSync(metadata, "utf8"),
          )
        );
      });
      expect(claudeAndGrok.toSorted(), output).toEqual(manual);
      expect(codex.toSorted(), output).toEqual(manual);
    }
  });

  it("WS-157 test 8: curates the four skills of the work method, 22 in all", () => {
    expect(CURATED).toEqual(
      expect.arrayContaining(["implement", "implement-spec", "retro", "to-questionnaire"]),
    );
    expect(CURATED).toHaveLength(22);
  });

  it("finds a skill named in a slash command or a code span, not inside a longer name", () => {
    const known = ["implement", "implement-spec", "tdd"];
    expect(skillReferences("Run `/implement-spec`, then `tdd`.", known).sort()).toEqual([
      "implement-spec",
      "tdd",
    ]);
  });
});

describe("CLAUDE.md (WS-154 test 5)", () => {
  it("only imports AGENTS.md", () => {
    const withoutComments = read("CLAUDE.md")
      .replace(/<!--[\s\S]*?-->/g, "")
      .trim();
    expect(withoutComments).toBe("@AGENTS.md");
  });
});

describe("AGENTS.md (WS-154 test 6)", () => {
  it("names every curated skill in its Agent skills section, and no other vendored one", () => {
    const agents = read("AGENTS.md");
    const start = agents.indexOf("## Agent skills");
    expect(start).toBeGreaterThan(-1);
    const next = agents.indexOf("\n## ", start + 1);
    const section = agents.slice(start, next === -1 ? undefined : next);
    const named = new Set([...section.matchAll(/`([\w-]+)`/g)].map((match) => match[1]));
    for (const name of CURATED) expect(named.has(name), name).toBe(true);
    const others = vendoredNames().filter((name) => !CURATED.includes(name) && named.has(name));
    expect(others).toEqual([]);
  });
});

describe(".claude/settings.json (WS-154 test 7)", () => {
  const settings = () => claudeSettings(read(".claude/settings.json"));

  it("denies reading the secret env files and the destructive git commands", () => {
    expect(settings().permissions.deny).toEqual(
      expect.arrayContaining([
        "Read(.env)",
        "Read(.env.local)",
        "Read(.env.production)",
        "Bash(git push --force *)",
        "Bash(git push -f *)",
        "Bash(git reset --hard *)",
        "Bash(git clean *)",
        "Bash(git branch -D *)",
      ]),
    );
  });

  it("allows the quality gate, and nothing that commits, pushes or runs any command", () => {
    const allow = settings().permissions.allow;
    expect(allow).toEqual(
      expect.arrayContaining([
        "Bash(pnpm check)",
        "Bash(pnpm test *)",
        "Bash(corepack pnpm check)",
      ]),
    );
    for (const rule of allow) {
      expect(rule, rule).not.toMatch(/^Bash(?:\(\*\))?$/);
      expect(rule, rule).not.toMatch(/git (?:commit|push)|gh pr (?:create|merge)/);
    }
  });
});

describe("what Git and Prettier read (WS-154 test 8)", () => {
  const lines = (path: string) =>
    read(path)
      .split(/\r?\n/)
      .map((line) => line.trim());

  it("ignores the personal settings, and formats the shared ones", () => {
    expect(lines(".gitignore")).toContain(".claude/settings.local.json");
    const prettier = lines(".prettierignore");
    expect(prettier).toContain(".claude/*");
    expect(prettier).toContain("!.claude/settings.json");
    expect(prettier).toContain("!.claude/launch.json"); // WS-177
    expect(prettier).not.toContain(".claude/");
  });
});
