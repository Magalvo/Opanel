import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { translatorFor } from "@/lib/i18n";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }) }));
const language = vi.hoisted(() => ({ current: "en" }));
vi.mock("@/server/auth/interface-language", () => ({
  getTranslator: () =>
    Promise.resolve({ language: language.current, t: translatorFor(language.current) }),
}));

const { default: AcceptPage, generateMetadata } = await import("./page");

describe("the /accept page", () => {
  it("renders without a database and asks browsers not to send a referrer", async () => {
    render(<AcceptPage />);

    expect(await screen.findByText("This link is not valid.")).toBeInTheDocument();
    expect((await generateMetadata()).referrer).toBe("no-referrer");
  });

  it("is titled in the request's language (WS-180)", async () => {
    expect((await generateMetadata()).title).toBe("Choose a password");

    language.current = "pt-PT";
    expect((await generateMetadata()).title).toBe("Escolher uma palavra-passe");
  });
});
