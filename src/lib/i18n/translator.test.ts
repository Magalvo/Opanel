import { describe, expect, it } from "vitest";

import { translate } from "./index";
import { catalogs } from "./messages";
import { createTranslator } from "./translator";

// A catalog of its own, so a gap in Portuguese can be shown: the app's catalog has none.
const t = createTranslator({
  en: {
    "test.hello": "Hello, {name}.",
    "test.untranslated": "Only in English",
    "test.due": "Due on {date}",
    "test.tasks": { one: "{count} task for {name}", other: "{count} tasks for {name}" },
  },
  "pt-PT": {
    "test.hello": "Olá, {name}.",
    "test.due": "Prazo a {date}",
    "test.tasks": { one: "{count} tarefa de {name}", other: "{count} tarefas de {name}" },
  },
});

describe("translate", () => {
  it("resolves the English source and the European Portuguese sentence", () => {
    expect(t("en", "test.hello", { name: "Ada" })).toBe("Hello, Ada.");
    expect(t("pt-PT", "test.hello", { name: "Ada" })).toBe("Olá, Ada.");
  });

  it("resolves a missing Portuguese sentence to the English one, never to its key", () => {
    expect(t("pt-PT", "test.untranslated")).toBe("Only in English");
  });

  it("reads an unknown language as English", () => {
    expect(t("pt-BR", "test.hello", { name: "Ada" })).toBe("Hello, Ada.");
    expect(t("fr", "test.untranslated")).toBe("Only in English");
    expect(t("", "test.hello", { name: "Ada" })).toBe("Hello, Ada.");
  });

  it("puts a name, a number and a date where each language's sentence has its place", () => {
    expect(t("en", "test.due", { date: "Dec 1, 2026" })).toBe("Due on Dec 1, 2026");
    expect(t("pt-PT", "test.due", { date: "01/12/2026" })).toBe("Prazo a 01/12/2026");
    expect(t("en", "test.tasks", { count: 3, name: "Ada" })).toBe("3 tasks for Ada");
  });

  it("chooses the plural form of the language from the count", () => {
    expect(t("en", "test.tasks", { count: 1, name: "Ada" })).toBe("1 task for Ada");
    expect(t("en", "test.tasks", { count: 0, name: "Ada" })).toBe("0 tasks for Ada");
    expect(t("pt-PT", "test.tasks", { count: 1, name: "Ada" })).toBe("1 tarefa de Ada");
    expect(t("pt-PT", "test.tasks", { count: 2, name: "Ada" })).toBe("2 tarefas de Ada");
  });

  it("resolves the app's own catalog in both languages", () => {
    expect(translate("en", "profile.title")).toBe("Profile");
    expect(translate("pt-PT", "profile.title")).toBe("Perfil");
    expect(translate("xx", "profile.title")).toBe("Profile");
  });

  // WI-190: the key comparison is the shipping gate (WT-22 decision 8). A missing
  // Portuguese sentence still reads as English at runtime (above); this test keeps the gap
  // from landing.
  it("has a European Portuguese sentence for every English key in the app catalog", () => {
    const english = Object.keys(catalogs.en).sort();
    const portuguese = Object.keys(catalogs["pt-PT"]).sort();
    expect(portuguese).toEqual(english);
  });
});
