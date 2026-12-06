import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

const navigation = vi.hoisted(() => ({ pathname: "/" }));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: vi.fn(), refresh: vi.fn(), push: vi.fn() }),
  usePathname: () => navigation.pathname,
}));

const { AppShell } = await import("./app-shell");
const { InterfaceLanguageProvider } = await import("@/components/interface-language");

const account = {
  id: "0f8b6c1e-3a52-4d7b-9a51-0c1f1c2d3e4f",
  kind: "human" as const,
  name: "Ada Admin",
  email: "ada@example.com",
  role: "admin",
};

function renderShell(canManageAccounts = false, canManageAgents = false) {
  return render(
    <AppShell
      defaultSidebarOpen
      account={account}
      version="1.2.3"
      canManageAccounts={canManageAccounts}
      canManageAgents={canManageAgents}
    >
      <p>page content</p>
    </AppShell>,
  );
}

describe("AppShell", () => {
  beforeEach(() => {
    navigation.pathname = "/";
    vi.stubGlobal(
      "fetch",
      vi.fn(() => Promise.resolve(Response.json({}))),
    );
  });

  it("passes the version to the account menu (WS-153)", async () => {
    const user = userEvent.setup();
    renderShell();

    await user.click(screen.getByRole("button", { name: /Account menu/ }));

    expect(screen.getByRole("menu")).toHaveTextContent("Symdeck 1.2.3");
  });

  it("renders the page inside the main region", () => {
    renderShell();

    expect(within(screen.getByRole("main")).getByText("page content")).toBeInTheDocument();
  });

  it("has a top bar with the sidebar and theme controls", () => {
    renderShell();

    const topBar = screen.getByRole("banner");
    expect(within(topBar).getByRole("button", { name: "Toggle sidebar" })).toBeInTheDocument();
    expect(within(topBar).getByRole("button", { name: "Theme" })).toBeInTheDocument();
  });

  it("has the account menu of the signed-in account in the top bar", () => {
    renderShell();

    const topBar = screen.getByRole("banner");
    expect(within(topBar).getByRole("button", { name: "Account menu, AA" })).toHaveTextContent(
      "AA",
    );
  });

  it("has a main navigation area whose links, for someone who is not an Admin, are Projects, Tasks and Teams", () => {
    renderShell();

    const navigation = screen.getByRole("navigation", { name: "Main" });
    expect(
      within(navigation)
        .getAllByRole("link")
        .map((link) => link.textContent),
    ).toEqual(["Projects", "Tasks", "Teams"]);
  });

  it("shows a Projects link to /projects first, to everyone (WS-036)", () => {
    for (const canManageAccounts of [false, true]) {
      const { unmount } = renderShell(canManageAccounts);

      const links = within(screen.getByRole("navigation", { name: "Main" })).getAllByRole("link");
      expect(links[0]).toHaveTextContent("Projects");
      expect(links[0]).toHaveAttribute("href", "/projects");
      unmount();
    }
  });

  it("shows a Tasks link to /tasks after Projects, to everyone (WS-130)", () => {
    for (const canManageAccounts of [false, true]) {
      const { unmount } = renderShell(canManageAccounts);

      const links = within(screen.getByRole("navigation", { name: "Main" })).getAllByRole("link");
      expect(links[1]).toHaveTextContent("Tasks");
      expect(links[1]).toHaveAttribute("href", "/tasks");
      unmount();
    }
  });

  it("shows a Teams link to /teams to everyone (WS-035)", () => {
    for (const canManageAccounts of [false, true]) {
      const { unmount } = renderShell(canManageAccounts);

      const navigation = screen.getByRole("navigation", { name: "Main" });
      expect(within(navigation).getByRole("link", { name: "Teams" })).toHaveAttribute(
        "href",
        "/teams",
      );
      unmount();
    }
  });

  it("shows a People link to /people only to someone who can manage accounts", () => {
    renderShell(true);

    const navigation = screen.getByRole("navigation", { name: "Main" });
    expect(within(navigation).getByRole("link", { name: "People" })).toHaveAttribute(
      "href",
      "/people",
    );
  });

  it("shows no People link to anyone else", () => {
    renderShell(false);

    expect(screen.queryByRole("link", { name: "People" })).not.toBeInTheDocument();
  });

  it("shows an Agents link to /agents after People, only with agents:manage (WS-077)", () => {
    renderShell(true, true);

    const navigation = screen.getByRole("navigation", { name: "Main" });
    expect(within(navigation).getByRole("link", { name: "Agents" })).toHaveAttribute(
      "href",
      "/agents",
    );
    expect(
      within(navigation)
        .getAllByRole("link")
        .map((link) => link.textContent),
    ).toEqual(["Projects", "Tasks", "Teams", "People", "Agents"]);
  });

  it("shows no Agents link without agents:manage, even with accounts:manage (WS-077)", () => {
    renderShell(true, false);

    expect(screen.queryByRole("link", { name: "Agents" })).not.toBeInTheDocument();
  });

  it("shows the brand as a link to the home page", () => {
    renderShell();

    expect(screen.getByRole("link", { name: "Symdeck" })).toHaveAttribute("href", "/");
  });

  it.each(["/teams", "/teams/frontend"])(
    "marks Teams as the current page on %s, and no other link (WS-155)",
    (pathname) => {
      navigation.pathname = pathname;
      renderShell(true, true);

      const nav = screen.getByRole("navigation", { name: "Main" });
      const teams = within(nav).getByRole("link", { name: "Teams" });
      expect(teams).toHaveAttribute("aria-current", "page");
      expect(teams).toHaveAttribute("data-active", "true");
      for (const link of within(nav).getAllByRole("link")) {
        if (link === teams) continue;
        expect(link).not.toHaveAttribute("aria-current");
        expect(link).not.toHaveAttribute("data-active", "true");
      }
    },
  );

  it("marks no link as current on a page outside the navigation (WS-155)", () => {
    navigation.pathname = "/profile";
    renderShell(true, true);

    const nav = screen.getByRole("navigation", { name: "Main" });
    for (const link of within(nav).getAllByRole("link")) {
      expect(link).not.toHaveAttribute("aria-current");
    }
  });
});

describe("AppShell in Português (WS-181 test 2)", () => {
  beforeEach(() => {
    navigation.pathname = "/";
    vi.stubGlobal(
      "fetch",
      vi.fn(() => Promise.resolve(Response.json({}))),
    );
  });

  it("names the navigation, its links, the sidebar trigger and the theme menu in Português", async () => {
    const user = userEvent.setup();
    render(
      <InterfaceLanguageProvider language="pt-PT">
        <AppShell
          defaultSidebarOpen
          account={account}
          version="1.2.3"
          canManageAccounts
          canManageAgents
        >
          <p>page content</p>
        </AppShell>
      </InterfaceLanguageProvider>,
    );

    const nav = screen.getByRole("navigation", { name: "Principal" });
    expect(
      within(nav)
        .getAllByRole("link")
        .map((link) => link.textContent),
    ).toEqual(["Projetos", "Tarefas", "Equipas", "Pessoas", "Agentes"]);
    const topBar = screen.getByRole("banner");
    expect(
      within(topBar).getByRole("button", { name: "Mostrar ou ocultar a barra lateral" }),
    ).toBeInTheDocument();

    await user.click(within(topBar).getByRole("button", { name: "Tema" }));

    expect(screen.getAllByRole("menuitemradio").map((item) => item.textContent)).toEqual([
      "Claro",
      "Escuro",
      "Sistema",
    ]);
  });
});
