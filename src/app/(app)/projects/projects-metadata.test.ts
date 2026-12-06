import { describe, expect, it, vi } from "vitest";

import { translatorFor } from "@/lib/i18n";

// WS-186 test 8: the projects list and a project's settings are titled in the reader's
// interface language.

const language = vi.hoisted(() => ({ current: "en" }));
vi.mock("@/server/auth/interface-language", () => ({
  getTranslator: () =>
    Promise.resolve({ language: language.current, t: translatorFor(language.current) }),
}));
vi.mock("@/server/auth/session", () => ({ requireAccount: vi.fn() }));
vi.mock("@/server/auth/actor", () => ({ can: vi.fn() }));

const projects = await import("./page");
const settings = await import("./[projectKey]/settings/page");

describe("the projects pages' titles", () => {
  it("follow the interface language", async () => {
    language.current = "en";
    expect((await projects.generateMetadata()).title).toBe("Projects");
    expect((await settings.generateMetadata()).title).toBe("Project settings");

    language.current = "pt-PT";
    expect((await projects.generateMetadata()).title).toBe("Projetos");
    expect((await settings.generateMetadata()).title).toBe("Definições do projeto");
  });
});
