// The release workflow's one command (WS-195 section 3): it reads the facts the workflow
// gathered into files, validates them, and prints what scripts/release.ts decides.
//
//   tsx scripts/release-cli.ts refusals <version> <ref> <facts directory> [--report-only]
//   tsx scripts/release-cli.ts tags <version>
//   tsx scripts/release-cli.ts sources <version> <tags file> <fallback commit>
//   tsx scripts/release-cli.ts notes <version> <image reference>
//   tsx scripts/release-cli.ts flags <draft|publish> <version> <tags file>
//   tsx scripts/release-cli.ts cleanup <versions file> <digest> <since>
//
// `cleanup` (WS-197) reads the package's versions, JSON objects {id, name, created_at, tags}
// one per line, and prints the ids to delete, one per line, or `package` when they are the
// whole package, or nothing.
//
// The facts directory holds, one item per line: `tags` (every tag of the repository),
// `releases` (every release's tag), `image-tags` (the published image's tags), `check-runs`
// (JSON objects {name, status, conclusion}) and `statuses` (JSON objects {context, state}).
//
// And, for whoever prepares a release pull request (WS-196 section 5, docs/releasing.md):
//
//   tsx scripts/release-cli.ts prepare <version>
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

import { z } from "zod";

import { prepareChangelog } from "./changelog";
import { read, ROOT } from "./doc-checks";
import {
  commitChecks,
  imageCleanup,
  imageTags,
  releaseFlags,
  releaseNotes,
  releaseRefusals,
  upgradeSources,
} from "./release";

const CheckRun = z.object({
  name: z.string(),
  status: z.string(),
  conclusion: z.string().nullable(),
});
const Status = z.object({ context: z.string(), state: z.string() });
const Package = z.object({ version: z.string() });
// GitHub gives an untagged version's tags as an empty list; null is taken as one too.
const PackageVersion = z.object({
  id: z.number().int(),
  name: z.string(),
  created_at: z.iso.datetime(),
  tags: z
    .array(z.string())
    .nullable()
    .transform((tags) => tags ?? []),
});
const DIGEST = /^sha256:[0-9a-f]{64}$/;
const DIGEST_REFERENCE = /^[a-z0-9./:-]+:[\w.-]+@sha256:[0-9a-f]{64}$/;

function lines(path: string): string[] {
  return readFileSync(path, "utf8")
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line !== "");
}

function jsonLines<T>(path: string, schema: z.ZodType<T>): T[] {
  return lines(path).map((line) => schema.parse(JSON.parse(line)));
}

function packageVersion(path: string): string {
  return Package.parse(JSON.parse(read(path))).version;
}

/** The commands `run` knows. */
export const COMMANDS = [
  "refusals",
  "tags",
  "sources",
  "flags",
  "notes",
  "prepare",
  "cleanup",
] as const;

const TOP_LEVEL_VERSION = /^( {2}"version": )"[^"]*"/m;

/** A package file's text with its top-level version replaced, and nothing else changed. */
function withVersion(path: string, text: string, version: string): string {
  Package.parse(JSON.parse(text));
  if (!TOP_LEVEL_VERSION.test(text)) throw new Error(`${path} has no top-level "version"`);
  return text.replace(TOP_LEVEL_VERSION, `$1"${version}"`);
}

/**
 * A release pull request's edits in a checkout (WS-196 section 5): the version in both
 * package files, and the changelog moved or copied under it. Everything is decided before
 * anything is written, so a refusal changes nothing. It never commits or calls GitHub.
 */
export function prepareRelease(root: string, version: string): string {
  const text = (file: string) => readFileSync(join(root, file), "utf8");
  const edits: [string, string][] = [
    ["CHANGELOG.md", prepareChangelog(text("CHANGELOG.md"), version)],
    ["package.json", withVersion("package.json", text("package.json"), version)],
    ["mcp/package.json", withVersion("mcp/package.json", text("mcp/package.json"), version)],
  ];
  for (const [file, edited] of edits) writeFileSync(join(root, file), edited);
  return [
    `Prepared ${version}: ${edits.map(([file]) => file).join(", ")}.`,
    "Next: pnpm openapi:generate, then git diff --stat must list only the files of a release",
    "pull request (docs/releasing.md, step 2).",
  ].join("\n");
}

/** Runs one command; returns its output and whether it succeeded. */
export function run(args: readonly string[]): { output: string; ok: boolean } {
  const [name, ...rest] = args;
  // The list and the cases below stay one: TypeScript fails on a case the list lacks, and
  // the default branch on an entry the cases lack.
  const command = z.enum(COMMANDS, { error: `unknown command: ${name ?? "(none)"}` }).parse(name);
  const version = z.string().min(1).parse(rest[0]);
  switch (command) {
    case "refusals": {
      const ref = z.string().min(1).parse(rest[1]);
      const directory = z.string().min(1).parse(rest[2]);
      const reportOnly = rest.includes("--report-only");
      const refusals = releaseRefusals({
        version,
        ref,
        packageVersion: packageVersion("package.json"),
        mcpVersion: packageVersion("mcp/package.json"),
        changelog: read("CHANGELOG.md"),
        tags: lines(join(directory, "tags")),
        releases: lines(join(directory, "releases")),
        imageTags: lines(join(directory, "image-tags")),
        checks: commitChecks(
          { check_runs: jsonLines(join(directory, "check-runs"), CheckRun) },
          { statuses: jsonLines(join(directory, "statuses"), Status) },
        ),
      });
      if (refusals.length === 0) return { output: `${version} may be released.`, ok: true };
      const text = [
        `${version} may not be released from ${ref}:`,
        ...refusals.map((refusal) => `- ${refusal}`),
      ].join("\n");
      return { output: reportOnly ? `Dry run, would refuse.\n${text}` : text, ok: reportOnly };
    }
    case "tags":
      return { output: imageTags(version).join("\n"), ok: true };
    case "sources": {
      const tags = lines(z.string().min(1).parse(rest[1]));
      const fallback = z.string().min(1).parse(rest[2]);
      return { output: upgradeSources(version, tags, fallback).join("\n"), ok: true };
    }
    case "flags": {
      const when = z.enum(["draft", "publish"]).parse(rest[0]);
      const of = z.string().min(1).parse(rest[1]);
      const tags = lines(z.string().min(1).parse(rest[2]));
      return { output: releaseFlags(of, tags)[when].join("\n"), ok: true };
    }
    case "notes": {
      const reference = z.string().regex(DIGEST_REFERENCE).parse(rest[1]);
      return { output: releaseNotes(read("CHANGELOG.md"), version, reference), ok: true };
    }
    case "prepare":
      return { output: prepareRelease(ROOT, version), ok: true };
    case "cleanup": {
      // Here the first argument is the versions file, not a version.
      const versionsFile = version;
      const versions = jsonLines(versionsFile, PackageVersion);
      const digest = z.string().regex(DIGEST).parse(rest[1]);
      const since = z.iso.datetime().parse(rest[2]);
      const cleanup = imageCleanup(versions, digest, since);
      switch (cleanup.kind) {
        case "versions":
          return { output: cleanup.ids.join("\n"), ok: true };
        case "package":
          return { output: "package", ok: true };
        case "nothing":
          return { output: "", ok: true };
      }
    }
    default: {
      const missing: never = command;
      throw new Error(`no case for the command ${String(missing)}`);
    }
  }
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  const { output, ok } = run(process.argv.slice(2));
  (ok ? process.stdout : process.stderr).write(`${output}\n`);
  process.exitCode = ok ? 0 : 1;
}
