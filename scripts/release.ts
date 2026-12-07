// The decisions of the release workflow (WS-195, doc 0007 sections 6 to 8): whether a
// version may be released from a commit, the image's tags, where the upgrade rehearsal
// starts from, and the release's notes. Pure functions: .github/workflows/release.yml reads
// the facts from git, GitHub and the registry, and scripts/release-cli.ts hands them here.
import { CHANGELOG_HEADINGS, changelogProblems, changelogSection, UNRELEASED } from "./changelog";
import { compareVersions, isVersion } from "./versions";

/** The published image (WS-195 question 1). */
export const IMAGE = "ghcr.io/magalvo/symdeck";

/** A check of the commit: a check run, or a commit status mapped to one. */
export interface CommitCheck {
  readonly name: string;
  readonly status: string;
  readonly conclusion: string | null;
}

export interface ReleaseFacts {
  readonly version: string;
  /** The branch the workflow runs from: `main` or `release/X.Y`. */
  readonly ref: string;
  readonly packageVersion: string;
  readonly mcpVersion: string;
  readonly changelog: string;
  /** Every tag of the repository. */
  readonly tags: readonly string[];
  /** The tag names of every GitHub release, drafts included. */
  readonly releases: readonly string[];
  /** The tags of the published image; empty when it does not exist yet. */
  readonly imageTags: readonly string[];
  readonly checks: readonly CommitCheck[];
}

/** The release workflow's own jobs start with this, and are left out of the checks. */
export const OWN_JOB_PREFIX = "Release: ";
const GREEN = new Set(["success", "neutral", "skipped"]);

function isCandidate(version: string): boolean {
  return version.includes("-rc.");
}

function minorOf(version: string): string {
  return version.split(".").slice(0, 2).join(".");
}

/** The versions of the `v*` tags that name one. */
function releasedVersions(tags: readonly string[]): string[] {
  return tags
    .filter((tag) => tag.startsWith("v"))
    .map((tag) => tag.slice(1))
    .filter(isVersion);
}

function refRefusal(version: string, ref: string): string | null {
  if (ref === "main") return null;
  const patch = Number(version.split(".")[2]?.split("-")[0]);
  if (ref === `release/${minorOf(version)}` && !isCandidate(version) && patch > 0) return null;
  return `${version} cannot be released from ${ref}: the workflow runs only from main, or from release/X.Y for a patch of X.Y that is not a release candidate (doc 0007 section 4)`;
}

/** Every reason the version may not be released from this commit; empty when it may. */
export function releaseRefusals(facts: ReleaseFacts): string[] {
  const { version } = facts;
  const refusals: string[] = [];
  if (!isVersion(version)) {
    refusals.push(`${version} is not a version (doc 0007 section 1)`);
  } else {
    const tag = `v${version}`;
    if (
      facts.tags.includes(tag) ||
      facts.releases.includes(tag) ||
      facts.imageTags.includes(version)
    ) {
      refusals.push(
        `${version} is already released: a tag, a GitHub release or an image tag has it`,
      );
    }
    const newer = releasedVersions(facts.tags).filter(
      (released) =>
        minorOf(released) === minorOf(version) && compareVersions(released, version) > 0,
    );
    if (newer.length > 0) {
      refusals.push(
        `${version} is not newer than ${newer.join(", ")}, already released in ${minorOf(version)}`,
      );
    }
    const ref = refRefusal(version, facts.ref);
    if (ref) refusals.push(ref);
  }
  if (facts.packageVersion !== version) {
    refusals.push(`package.json says ${facts.packageVersion}, not ${version}`);
  }
  if (facts.mcpVersion !== version) {
    refusals.push(`mcp/package.json says ${facts.mcpVersion}, not ${version}`);
  }
  for (const problem of changelogProblems(facts.changelog)) {
    refusals.push(`CHANGELOG.md: ${problem} (doc 0007 section 5)`);
  }
  if (changelogSection(facts.changelog, version) === null) {
    refusals.push(`CHANGELOG.md has no section ${version}`);
  }
  const checks = facts.checks.filter((check) => !check.name.startsWith(OWN_JOB_PREFIX));
  for (const check of checks) {
    if (check.status !== "completed" || !GREEN.has(check.conclusion ?? "")) {
      refusals.push(
        `the check ${check.name} is not green on this commit (${check.conclusion ?? check.status})`,
      );
    }
  }
  if (!checks.some((check) => check.name === "Quality gate" && check.conclusion === "success")) {
    refusals.push("this commit has no green Quality gate");
  }
  return refusals;
}

interface CheckRuns {
  readonly check_runs: readonly CommitCheck[];
}
interface Statuses {
  readonly statuses: readonly { readonly context: string; readonly state: string }[];
}

/** The commit's check runs and its combined statuses, as one list of checks. */
export function commitChecks(runs: CheckRuns, statuses: Statuses): CommitCheck[] {
  return [
    ...runs.check_runs.map(({ name, status, conclusion }) => ({ name, status, conclusion })),
    ...statuses.statuses.map(({ context, state }) =>
      state === "pending"
        ? { name: context, status: "in_progress", conclusion: null }
        : { name: context, status: "completed", conclusion: state },
    ),
  ];
}

/** The image's tags: `X.Y.Z` and `X.Y`, or only its own for a release candidate. */
export function imageTags(version: string): string[] {
  return isCandidate(version) ? [version] : [version, minorOf(version)];
}

/**
 * Where the upgrade rehearsal starts from: the previous release and `X.0.0`, as `v*` tags,
 * release candidates left out; the fallback commit when there is neither.
 */
export function upgradeSources(
  version: string,
  tags: readonly string[],
  fallback: string,
): string[] {
  const older = releasedVersions(tags)
    .filter((released) => !isCandidate(released) && compareVersions(released, version) < 0)
    .sort(compareVersions);
  const sources = new Set<string>();
  const previous = older.at(-1);
  if (previous) sources.add(`v${previous}`);
  const first = `${version.split(".")[0] ?? ""}.0.0`;
  if (older.includes(first)) sources.add(`v${first}`);
  return sources.size > 0 ? [...sources] : [fallback];
}

/**
 * The flags of the GitHub release: a release candidate is drafted as a pre-release; a
 * release becomes the latest only when it is newer than every release, so a patch of an
 * older line leaves the latest where it is.
 */
export function releaseFlags(
  version: string,
  tags: readonly string[],
): { draft: string[]; publish: string[] } {
  if (isCandidate(version)) return { draft: ["--prerelease"], publish: ["--latest=false"] };
  const newest = releasedVersions(tags)
    .filter((released) => !isCandidate(released))
    .every((released) => compareVersions(released, version) < 0);
  return { draft: [], publish: [newest ? "--latest" : "--latest=false"] };
}

/** The GitHub release's text: the changelog's section, then the image by tag and digest. */
export function releaseNotes(changelog: string, version: string, reference: string): string {
  const section = changelogSection(changelog, version);
  if (section === null) throw new Error(`CHANGELOG.md has no section ${version}`);
  return [
    section,
    "",
    "### Image",
    "",
    `For \`linux/amd64\`, with GitHub's build provenance attestation. Name it in your env file`,
    '(docs/operations.md, "Install" and "Upgrade"):',
    "",
    "```",
    `OPANEL_IMAGE=${reference}`,
    "```",
    "",
  ].join("\n");
}

/**
 * What a release pull request changes, and nothing else (WS-196 section 1): the version in
 * both package files, the OpenAPI document generated from it, and the changelog.
 */
export const RELEASE_PR_FILES = [
  "package.json",
  "mcp/package.json",
  "docs/api/openapi.json",
  "CHANGELOG.md",
] as const;

/** An "Unreleased" section with nothing in it, as a release leaves it. */
const EMPTY_UNRELEASED = [
  `## ${UNRELEASED}`,
  "",
  ...CHANGELOG_HEADINGS.flatMap((heading) =>
    heading === "Before you upgrade"
      ? [`### ${heading}`, "", "Nothing.", ""]
      : [`### ${heading}`, ""],
  ),
].join("\n");

/**
 * The changelog of a release pull request (WS-196 section 5, doc 0007 section 5): a release
 * moves "Unreleased" under its version, below a new empty "Unreleased"; a release candidate
 * copies it there and leaves it, so the release's own section still holds everything.
 */
export function prepareChangelog(markdown: string, version: string): string {
  if (!isVersion(version)) throw new Error(`${version} is not a version (doc 0007 section 1)`);
  if (changelogSection(markdown, version) !== null) {
    throw new Error(`CHANGELOG.md already has a section ${version}`);
  }
  const titles = [...markdown.matchAll(/^## (.*)$/gm)];
  const at = titles.findIndex((match) => match[1]?.trim() === UNRELEASED);
  const start = titles[at]?.index;
  if (start === undefined) throw new Error(`CHANGELOG.md has no section ${UNRELEASED}`);
  const end = titles[at + 1]?.index ?? markdown.length;
  const heading = `## ${UNRELEASED}`;
  const body = markdown.slice(start + markdown.slice(start).indexOf("\n") + 1, end);
  if (!/^- /m.test(body)) {
    throw new Error(`CHANGELOG.md: "${UNRELEASED}" has nothing to release`);
  }
  const block = `${heading}\n${body}`.replace(/\n*$/, "\n\n");
  const section = `## ${version}\n${body}`.replace(/\n*$/, "\n\n");
  const replaced = isCandidate(version) ? block + section : `${EMPTY_UNRELEASED}\n${section}`;
  const result = (markdown.slice(0, start) + replaced + markdown.slice(end)).replace(/\n+$/, "\n");
  const problems = changelogProblems(result);
  if (problems.length > 0) {
    throw new Error(`CHANGELOG.md after ${version}: ${problems.join("; ")}`);
  }
  return result;
}
