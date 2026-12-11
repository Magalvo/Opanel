import { readdirSync } from "node:fs";

import { describe, expect, it } from "vitest";

import { catalogs } from "./index";

type AreaFile = { en: Record<string, unknown>; "pt-PT": Record<string, unknown> };

/** Every area file in this folder, read from the folder itself rather than from `index.ts`. */
async function areaFiles(): Promise<AreaFile[]> {
  const names = readdirSync(new URL(".", import.meta.url)).filter(
    (name) => name.endsWith(".ts") && !name.endsWith(".test.ts") && name !== "index.ts",
  );
  const modules = await Promise.all(
    names.map(async (name) => (await import(`./${name.slice(0, -3)}.ts`)) as Record<string, unknown>),
  );
  return modules.flatMap((module) =>
    Object.values(module).filter(
      (value): value is AreaFile =>
        typeof value === "object" && value !== null && "en" in value && "pt-PT" in value,
    ),
  );
}

describe("catalogs", () => {
  it("hold every sentence of every area file, and nothing else", async () => {
    const files = await areaFiles();
    expect(files).not.toHaveLength(0);
    expect(catalogs.en).toEqual(Object.assign({}, ...files.map((file) => file.en)));
    expect(catalogs["pt-PT"]).toEqual(Object.assign({}, ...files.map((file) => file["pt-PT"])));
  });
});
