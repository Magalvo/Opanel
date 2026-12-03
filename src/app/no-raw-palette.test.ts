import { readdirSync, readFileSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";

import { describe, expect, it } from "vitest";

// Components use the theme tokens, never a raw Tailwind palette colour (WS-155 test 3).

const SRC = fileURLToPath(new URL("..", import.meta.url));

/** Where raw palette colours are allowed: shadcn/ui's own files, and the labels' palette (WS-108). */
const ALLOWED = [`components${sep}ui${sep}`, `components${sep}labels${sep}label-chip.tsx`];

const RAW =
  /\b(?:bg|text|border|ring|fill|stroke|from|via|to|outline|divide|decoration|shadow)-(?:slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose)-\d{2,3}\b/g;

function sources(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return sources(path);
    return /\.tsx?$/.test(entry.name) && !/\.test\.tsx?$/.test(entry.name) ? [path] : [];
  });
}

describe("raw palette colours (WS-155)", () => {
  it("appear in no component outside src/components/ui and the label chips", () => {
    const found = sources(SRC)
      .map((path) => relative(SRC, path))
      .filter((path) => !ALLOWED.some((allowed) => path.startsWith(allowed)))
      .flatMap((path) =>
        [...readFileSync(join(SRC, path), "utf8").matchAll(RAW)].map(
          (match) => `${path}: ${match[0]}`,
        ),
      );

    expect(found).toEqual([]);
    // Reads every source file: slow when the whole suite runs at once.
  }, 30_000);
});
