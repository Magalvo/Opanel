import { act, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const refresh = vi.fn();

vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh, push: vi.fn(), replace: vi.fn() }),
}));

const { InterfaceLanguageFollower, InterfaceLanguageProvider, useInterfaceLanguage } =
  await import("./interface-language");

const fetchMock = vi.fn<typeof fetch>();

function me(interfaceLanguage: "en" | "pt-PT") {
  return Response.json({
    id: "0f8b6c1e-3a52-4d7b-9a51-0c1f1c2d3e4f",
    kind: "human",
    name: "Ada",
    email: "ada@example.com",
    role: "member",
    permissions: [],
    projectIds: null,
    interfaceLanguage,
  });
}

function Title() {
  const { t } = useInterfaceLanguage();
  return <h1>{t("profile.title")}</h1>;
}

function becomeVisible() {
  act(() => {
    document.dispatchEvent(new Event("visibilitychange"));
  });
}

describe("useInterfaceLanguage", () => {
  it("is English with no provider", () => {
    render(<Title />);

    expect(screen.getByRole("heading", { name: "Profile" })).toBeInTheDocument();
  });

  it("speaks the provider's language and writes it as the document language", () => {
    render(
      <InterfaceLanguageProvider language="pt-PT">
        <Title />
      </InterfaceLanguageProvider>,
    );

    expect(screen.getByRole("heading", { name: "Perfil" })).toBeInTheDocument();
    expect(document.documentElement.lang).toBe("pt-PT");
  });

  it("follows a new language from the server, as a refresh brings it", () => {
    const { rerender } = render(
      <InterfaceLanguageProvider language="en">
        <Title />
      </InterfaceLanguageProvider>,
    );

    rerender(
      <InterfaceLanguageProvider language="pt-PT">
        <Title />
      </InterfaceLanguageProvider>,
    );

    expect(screen.getByRole("heading", { name: "Perfil" })).toBeInTheDocument();
  });
});

describe("InterfaceLanguageFollower", () => {
  beforeEach(() => {
    refresh.mockReset();
    fetchMock.mockReset();
    vi.stubGlobal("fetch", fetchMock);
  });

  function renderFollower() {
    render(
      <InterfaceLanguageProvider language="en">
        <InterfaceLanguageFollower />
        <Title />
      </InterfaceLanguageProvider>,
    );
  }

  it("takes up a language changed in another tab when this tab becomes visible", async () => {
    fetchMock.mockResolvedValue(me("pt-PT"));
    renderFollower();

    becomeVisible();

    expect(await screen.findByRole("heading", { name: "Perfil" })).toBeInTheDocument();
    expect(document.documentElement.lang).toBe("pt-PT");
    expect(refresh).toHaveBeenCalledTimes(1);
    expect(fetchMock.mock.calls[0]?.[0]).toBe("/api/v1/me");
  });

  it("does nothing more when the account holds the language the page shows", async () => {
    fetchMock.mockResolvedValue(me("en"));
    renderFollower();

    becomeVisible();

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledTimes(1);
    });
    expect(screen.getByRole("heading", { name: "Profile" })).toBeInTheDocument();
    expect(refresh).not.toHaveBeenCalled();
  });

  it("writes the document language in the same commit as the copy (WS-180)", async () => {
    // The language seen at the moment the heading changes, before any later task runs:
    // what `findByRole` sees when it resolves on that change.
    document.documentElement.lang = "en";
    fetchMock.mockResolvedValue(me("pt-PT"));
    renderFollower();
    const heading = screen.getByRole("heading", { name: "Profile" });
    const seen: string[] = [];
    const observer = new MutationObserver(() => {
      seen.push(`${heading.textContent ?? ""} ${document.documentElement.lang}`);
    });
    observer.observe(heading, { childList: true, characterData: true, subtree: true });

    becomeVisible();

    try {
      await waitFor(() => {
        expect(seen.length).toBeGreaterThan(0);
      });
      expect(seen[0]).toBe("Perfil pt-PT");
    } finally {
      observer.disconnect();
    }
  });

  it("asks nothing before the tab becomes visible", () => {
    renderFollower();

    expect(fetchMock).not.toHaveBeenCalled();
  });
});
