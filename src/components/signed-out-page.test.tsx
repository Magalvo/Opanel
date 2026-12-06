import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { InterfaceLanguageProvider } from "@/components/interface-language";

const refresh = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), refresh }) }));

const { SignedOutPage } = await import("./signed-out-page");

const fetchMock = vi.fn<typeof fetch>();

function clearCookie() {
  document.cookie = "opanel-interface-language=; path=/; max-age=0";
}

function renderPage(language: "en" | "pt-PT" = "en") {
  render(
    <InterfaceLanguageProvider language={language}>
      <SignedOutPage
        title="signedOut.setup.title"
        lines={[
          { key: "signedOut.setup.intro" },
          {
            key: "signedOut.setup.locked",
            codes: { setting: "SETUP_TOKEN", file: ".env.example" },
          },
        ]}
        notice="signedOut.signIn.adminCreated"
      >
        <p>The form</p>
      </SignedOutPage>
    </InterfaceLanguageProvider>,
  );
}

describe("SignedOutPage and its language switch (WS-180)", () => {
  beforeEach(() => {
    refresh.mockReset();
    fetchMock.mockReset();
    vi.stubGlobal("fetch", fetchMock);
    clearCookie();
  });

  afterEach(() => {
    clearCookie();
  });

  it("shows its title, lines, notice and content in the page's language", () => {
    renderPage();

    expect(screen.getByRole("heading", { level: 1, name: "Set up Symdeck" })).toBeInTheDocument();
    expect(
      screen.getByText("Create the administrator account. You will be signed in right away."),
    ).toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent(
      "The administrator was created. Sign in with your password.",
    );
    expect(screen.getByText("SETUP_TOKEN").tagName).toBe("CODE");
    expect(screen.getByText(".env.example").tagName).toBe("CODE");
    expect(screen.getByText("The form")).toBeInTheDocument();
  });

  it("names both languages in their own language", () => {
    renderPage("pt-PT");

    const group = screen.getByRole("radiogroup", { name: "Idioma" });
    expect(group).toBeInTheDocument();
    expect(screen.getByRole("radio", { name: "English" })).toHaveAttribute("lang", "en");
    expect(screen.getByRole("radio", { name: "Português" })).toHaveAttribute("lang", "pt-PT");
    expect(screen.getByRole("radio", { name: "Português" })).toBeChecked();
  });

  it("changes the open page at once, remembers the choice for the next request, and sends nothing", async () => {
    const user = userEvent.setup();
    renderPage();
    expect(screen.getByRole("radio", { name: "English" })).toBeChecked();

    await user.click(screen.getByRole("radio", { name: "Português" }));

    expect(
      screen.getByRole("heading", { level: 1, name: "Configurar o Symdeck" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("radiogroup", { name: "Idioma" })).toBeInTheDocument();
    expect(screen.getByText("SETUP_TOKEN").tagName).toBe("CODE");
    expect(document.documentElement.lang).toBe("pt-PT");
    expect(document.cookie).toContain("opanel-interface-language=pt-PT");
    expect(refresh).toHaveBeenCalledTimes(1);
    expect(fetchMock).not.toHaveBeenCalled();

    await user.click(screen.getByRole("radio", { name: "English" }));

    expect(screen.getByRole("heading", { level: 1, name: "Set up Symdeck" })).toBeInTheDocument();
    expect(document.documentElement.lang).toBe("en");
    expect(document.cookie).toContain("opanel-interface-language=en");
  });
});
