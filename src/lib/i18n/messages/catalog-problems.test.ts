import { readdirSync } from "node:fs";

import { describe, expect, it } from "vitest";

import { type CatalogArea, catalogProblems } from "./catalog-problems";
import { areas, catalogs } from "./index";

describe("catalogProblems", () => {
  it("refuses a key defined in two areas, naming the key and both areas", () => {
    expect(
      catalogProblems([
        { name: "board", messages: { en: { "x.title": "Board" }, "pt-PT": {} } },
        { name: "time", messages: { en: { "time.now": "now" }, "pt-PT": {} } },
        { name: "backlog", messages: { en: { "x.title": "Backlog" }, "pt-PT": {} } },
      ]),
    ).toEqual([{ problem: "repeated", key: "x.title", areas: ["board", "backlog"] }]);
  });

  it("refuses a key defined in three areas once for each later area, paired with the first", () => {
    expect(
      catalogProblems([
        { name: "board", messages: { en: { "x.title": "Board" }, "pt-PT": {} } },
        { name: "backlog", messages: { en: { "x.title": "Backlog" }, "pt-PT": {} } },
        { name: "time", messages: { en: { "x.title": "Time" }, "pt-PT": {} } },
      ]),
    ).toEqual([
      { problem: "repeated", key: "x.title", areas: ["board", "backlog"] },
      { problem: "repeated", key: "x.title", areas: ["board", "time"] },
    ]);
  });

  it("refuses a pt-PT key that its own area does not define in en, naming the key and the area", () => {
    expect(
      catalogProblems([
        { name: "board", messages: { en: { "board.title": "Board" }, "pt-PT": {} } },
        {
          name: "time",
          messages: { en: { "time.now": "now" }, "pt-PT": { "board.title": "Quadro" } },
        },
      ]),
    ).toEqual([{ problem: "untranslatable", key: "board.title", area: "time" }]);
  });

  it("finds no problem in the real areas", () => {
    expect(catalogProblems(areas)).toEqual([]);
  });
});

type AreaFile = CatalogArea["messages"];

/** Every area file in this folder, read from the folder itself rather than from `index.ts`. */
async function areaFiles(): Promise<AreaFile[]> {
  const names = readdirSync(new URL(".", import.meta.url)).filter(
    (name) => name.endsWith(".ts") && !name.endsWith(".test.ts") && name !== "index.ts",
  );
  const modules = await Promise.all(
    names.map(
      async (name) => (await import(`./${name.slice(0, -3)}.ts`)) as Record<string, unknown>,
    ),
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
