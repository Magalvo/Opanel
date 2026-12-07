// CHANGELOG.md (WS-153, doc 0007 section 5): "Unreleased" first, then each version, newest
// first; in each, five headings in a fixed order; each line names its work-item or
// work-track. Item D's release workflow reads a version's section with changelogSection.
import { compareVersions, isVersion } from "./versions";

export const UNRELEASED = "Unreleased";
export const CHANGELOG_HEADINGS = [
  "Before you upgrade",
  "Added",
  "Changed",
  "Fixed",
  "Security",
] as const;

const ITEM = /\b(?:WI-\d{3}|WT-\d{2})\b/;

interface Section {
  readonly title: string;
  readonly lines: readonly string[];
}

function sections(markdown: string): Section[] {
  const found: { title: string; lines: string[] }[] = [];
  for (const line of markdown.split(/\r?\n/)) {
    const title = /^## (.*)$/.exec(line)?.[1];
    if (title !== undefined) {
      found.push({ title: title.trim(), lines: [] });
    } else {
      found.at(-1)?.lines.push(line);
    }
  }
  return found;
}

function sectionProblems({ title, lines }: Section): string[] {
  const problems: string[] = [];
  const headings: string[] = [];
  const bodies = new Map<string, string[]>();
  // A list item, with the lines it wraps onto (indented by two spaces).
  const items: string[] = [];
  for (const line of lines) {
    const heading = /^### (.*)$/.exec(line)?.[1];
    if (heading !== undefined) {
      headings.push(heading.trim());
      bodies.set(heading.trim(), []);
      continue;
    }
    if (line.trim() === "") continue;
    const current = headings.at(-1);
    if (current === undefined) {
      problems.push(`${title}: text before its first heading: ${line}`);
      continue;
    }
    bodies.get(current)?.push(line);
    if (line.startsWith("- ")) {
      items.push(line);
    } else if (line.startsWith("  ") && items.length > 0) {
      items[items.length - 1] = `${items.at(-1) ?? ""} ${line.trim()}`;
    }
  }
  for (const item of items) {
    if (!ITEM.test(item)) {
      problems.push(`${title}: a line names no work-item or work-track: ${item}`);
    }
  }
  if (headings.join("|") !== CHANGELOG_HEADINGS.join("|")) {
    problems.push(
      `${title}: the headings must be ${CHANGELOG_HEADINGS.join(", ")}, in that order (found: ${headings.join(", ") || "none"})`,
    );
  }
  const before = bodies.get("Before you upgrade") ?? [];
  const isNothing = before.length === 1 && before[0] === "Nothing.";
  const isList = before.length > 0 && before.every((line) => /^(?:- | {2})/.test(line));
  if (!isNothing && !isList) {
    problems.push(`${title}: "Before you upgrade" must be "Nothing." or a list of steps`);
  }
  return problems;
}

/** Every way the changelog breaks doc 0007 section 5; empty when it follows it. */
export function changelogProblems(markdown: string): string[] {
  const found = sections(markdown);
  const problems: string[] = [];
  if (found[0]?.title !== UNRELEASED) {
    problems.push(`the first section must be "${UNRELEASED}"`);
  }
  const seen = new Set<string>();
  let previous: string | null = null;
  for (const [index, section] of found.entries()) {
    problems.push(...sectionProblems(section));
    if (index === 0 && section.title === UNRELEASED) continue;
    if (section.title === UNRELEASED) {
      problems.push(`"${UNRELEASED}" must be the first section, and only once`);
      continue;
    }
    if (!isVersion(section.title)) {
      problems.push(`${section.title}: not a version (doc 0007 section 1)`);
      continue;
    }
    if (seen.has(section.title)) {
      problems.push(`${section.title}: listed twice`);
    } else if (previous !== null && compareVersions(section.title, previous) >= 0) {
      problems.push(`${section.title}: out of order, versions go newest first`);
    }
    seen.add(section.title);
    previous = section.title;
  }
  return problems;
}

/** A version's section, without its `##` title, or null when it has none. */
export function changelogSection(markdown: string, version: string): string | null {
  const section = sections(markdown).find((candidate) => candidate.title === version);
  return section ? section.lines.join("\n").trim() : null;
}

const [BEFORE_YOU_UPGRADE] = CHANGELOG_HEADINGS;

/** An "Unreleased" section with nothing in it, as a release leaves it. */
const EMPTY_UNRELEASED = [
  `## ${UNRELEASED}`,
  "",
  ...CHANGELOG_HEADINGS.flatMap((heading) =>
    heading === BEFORE_YOU_UPGRADE
      ? [`### ${heading}`, "", "Nothing.", ""]
      : [`### ${heading}`, ""],
  ),
].join("\n");

/**
 * The changelog of a release pull request (WS-196 section 5, doc 0007 section 5): a release
 * moves "Unreleased" under its version, below a new empty "Unreleased"; a release candidate
 * copies it there and leaves it, so the release's own section still holds everything. It
 * writes LF line endings, as the repository keeps them.
 */
export function prepareChangelog(changelog: string, version: string): string {
  if (!isVersion(version)) throw new Error(`${version} is not a version (doc 0007 section 1)`);
  const markdown = changelog.replace(/\r\n/g, "\n");
  if (changelogSection(markdown, version) !== null) {
    throw new Error(`CHANGELOG.md already has a section ${version}`);
  }
  const titles = [...markdown.matchAll(/^## (.*)$/gm)];
  const at = titles.findIndex((match) => match[1]?.trim() === UNRELEASED);
  const start = titles[at]?.index;
  if (start === undefined) throw new Error(`CHANGELOG.md has no section ${UNRELEASED}`);
  const end = titles[at + 1]?.index ?? markdown.length;
  const lineEnd = markdown.indexOf("\n", start);
  const body = lineEnd === -1 || lineEnd > end ? "" : markdown.slice(lineEnd + 1, end);
  if (!/^- /m.test(body)) {
    throw new Error(`CHANGELOG.md: "${UNRELEASED}" has nothing to release`);
  }
  const kept = `## ${UNRELEASED}\n${body}`.replace(/\n*$/, "\n\n");
  const released = `## ${version}\n${body}`.replace(/\n*$/, "\n\n");
  const candidate = version.includes("-rc.");
  const replaced = candidate ? kept + released : `${EMPTY_UNRELEASED}\n${released}`;
  const result = (markdown.slice(0, start) + replaced + markdown.slice(end)).replace(/\n+$/, "\n");
  const problems = changelogProblems(result);
  if (problems.length > 0) {
    throw new Error(`CHANGELOG.md after ${version}: ${problems.join("; ")}`);
  }
  return result;
}
