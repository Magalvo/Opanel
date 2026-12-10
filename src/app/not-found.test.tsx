import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { translatorFor } from "@/lib/i18n";

// WS-202 section 5: the not-found page and its title in the request's interface language
// (the e2e journey, test 5, covers Next's routing to it and the document language).

const language = vi.hoisted(() => ({ current: "en" }));
vi.mock("@/server/auth/interface-language", () => ({
  getTranslator: () =>
    Promise.resolve({ language: language.current, t: translatorFor(language.current) }),
}));

const { default: NotFound, generateMetadata } = await import("./not-found");

describe("the not-found page", () => {
  it("is written in Portuguese, with a link home, and titled so", async () => {
    language.current = "pt-PT";
    render(await NotFound());

    expect(screen.getByRole("heading", { level: 1, name: "Página não encontrada" })).toBeVisible();
    expect(screen.getByText(/^Este endereço não leva a lado nenhum\./)).toBeVisible();
    expect(screen.getByRole("link", { name: "Ir para a página inicial" })).toHaveAttribute(
      "href",
      "/",
    );
    expect((await generateMetadata()).title).toBe("Página não encontrada");
  });

  it("is written in English for an English reader", async () => {
    language.current = "en";
    render(await NotFound());

    expect(screen.getByRole("heading", { level: 1, name: "Page not found" })).toBeVisible();
    expect(screen.getByRole("link", { name: "Go to the home page" })).toBeVisible();
    expect((await generateMetadata()).title).toBe("Page not found");
  });
});
