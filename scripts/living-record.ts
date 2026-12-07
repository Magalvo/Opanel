// Keeps the living record on the product name Symdeck (WS-193, WT-23 seam 3, canonical
// doc 0011): which tracked files it reads, the old prose name in their prose or comments,
// and the identifiers that stay spelled `opanel` (doc 0011 decision 6).

/**
 * The prose name the product had before doc 0011, as a word, capital first, and the
 * example hostnames that spelled it (decision 12).
 */
const OLD_NAME = /\bOpanel\b|\bopanel\.(?:example|your-company)\.com\b/;

/** The repository keeps its name in every URL (doc 0011 decision 8). */
const REPOSITORY = /Magalvo\/Opanel/g;

/** Read in full when tracked: the license, the example env files and the living documents. */
function isLivingDocument(path: string): boolean {
  if (path === "LICENSE" || path.endsWith(".example")) {
    return true;
  }
  if (!path.endsWith(".md")) {
    return false;
  }
  return !(
    path === "docs/README.md" ||
    path === "docs/canonical/0011-product-name.md" ||
    isWorkDoc(path) ||
    isVendored(path)
  );
}

/** Work-tracks, work-items and work-specs keep their approved wording (decision 10). */
function isWorkDoc(path: string): boolean {
  return /^docs\/work-(tracks|items|specs)\//.test(path);
}

function isVendored(path: string): boolean {
  return /^(vendor|\.agents\/skills|\.claude\/skills)\//.test(path);
}

const SOURCE = /\.(ts|tsx|mts|mjs|js|sh|ya?ml|sql|css)$|(^|\/)(Dockerfile|Caddyfile)$/;

/** Files whose comments are read: our source and configuration. */
function isOwnSource(path: string): boolean {
  return (
    SOURCE.test(path) &&
    !isVendored(path) &&
    !path.startsWith("src/server/db/migrations/") &&
    path !== "pnpm-lock.yaml"
  );
}

export type Reading = "document" | "changelog" | "comments";

/** How the guard reads a tracked file, or `undefined` when it does not. */
export function readingOf(path: string): Reading | undefined {
  if (path === "CHANGELOG.md") {
    return "changelog";
  }
  if (isLivingDocument(path)) {
    return "document";
  }
  return isOwnSource(path) ? "comments" : undefined;
}

/** The text of each line a comment holds; other lines are empty, so numbers stay. */
export function commentText(source: string): string[] {
  return source.split("\n").map((line) => {
    const trimmed = line.trimStart();
    if (/^(\/\/|\/\*|\*|#|--)/.test(trimmed)) {
      return line;
    }
    const marker = /\s(\/\/|#)\s/.exec(line);
    return marker === null ? "" : line.slice(marker.index);
  });
}

/** The changelog's heading: everything before its first version section. */
export function changelogHeading(changelog: string): string {
  const lines = changelog.split("\n");
  const end = lines.findIndex((line) => line.startsWith("## "));
  return (end === -1 ? lines : lines.slice(0, end)).join("\n");
}

/** `path:line` of every line whose text names the old product. */
export function oldNameProblems(path: string, lines: readonly string[]): string[] {
  return lines.flatMap((line, index) =>
    OLD_NAME.test(line.replace(REPOSITORY, "")) ? [`${path}:${String(index + 1)}`] : [],
  );
}

/** Every problem of one tracked file, read the way `readingOf` says. */
export function fileProblems(path: string, text: string): string[] {
  switch (readingOf(path)) {
    case "document":
      return oldNameProblems(path, text.split("\n"));
    case "changelog":
      return oldNameProblems(path, changelogHeading(text).split("\n"));
    case "comments":
      return oldNameProblems(path, commentText(text));
    default:
      return [];
  }
}

/**
 * The identifiers doc 0011 decision 6 keeps. `identifier` is text that `file`, which
 * defines it, must still hold; `renamed` is text that would appear in some tracked file
 * if it were renamed the Symdeck way.
 */
export const STAYED_IDENTIFIERS = [
  {
    identifier: '"x-opanel-permission"',
    file: "src/lib/openapi/document.ts",
    renamed: "x-symdeck-permission",
  },
  {
    identifier: "opanel_app",
    file: "docker/production/init/01-runtime-role.sh",
    renamed: "symdeck_app",
  },
  { identifier: '"opanel_events"', file: "src/lib/schemas/events.ts", renamed: "symdeck_events" },
  {
    identifier: 'COOKIE_PREFIX = "opanel"',
    file: "src/lib/session-cookie.ts",
    renamed: "symdeck.session_token",
  },
  { identifier: "name: opanel-dev", file: "compose.yaml", renamed: "symdeck-dev" },
  { identifier: "name: opanel\n", file: "compose.production.yaml", renamed: "name: symdeck" },
  { identifier: "POSTGRES_DB: opanel\n", file: "compose.yaml", renamed: "POSTGRES_DB: symdeck" },
  {
    identifier: "CREATE DATABASE opanel_test",
    file: "docker/postgres/init/01-create-test-db.sql",
    renamed: "symdeck_test",
  },
  {
    identifier: "-opanel-app:local}",
    file: "docker/production/services.yaml",
    renamed: "symdeck-app",
  },
  {
    identifier: "`opanel_w2_test`",
    file: "src/server/db/testing.ts",
    renamed: "symdeck_w2_test",
  },
  { identifier: "env.OPANEL_URL", file: "mcp/src/config.ts", renamed: "SYMDECK_" },
  { identifier: "export const OPANEL_VERSION", file: "src/lib/version.ts", renamed: "SYMDECK_" },
] as const;

/**
 * Files a renamed spelling may appear in: the work docs, which record decisions, vendored
 * text, and this file, which lists the spellings.
 */
export function mayNameRenamedIdentifier(path: string): boolean {
  return isWorkDoc(path) || isVendored(path) || path === "scripts/living-record.ts";
}
