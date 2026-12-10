import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { expectFieldHelp } from "@/components/field-help/expect-field-help";
import { InterfaceLanguageProvider } from "@/components/interface-language";

const push = vi.fn();

vi.mock("next/navigation", () => ({ useRouter: () => ({ push, refresh: vi.fn() }) }));

const { SetupForm } = await import("./setup-form");

const fetchMock = vi.fn<typeof fetch>();
const password = "a long enough password";

/** A `201` as the contract describes it: the Admin, signed in. */
const CREATED = {
  id: "0f8b6c1e-3a52-4d7b-9a51-0c1f1c2d3e4f",
  kind: "human",
  name: "Ada Admin",
  email: "ada@example.com",
  role: "admin",
  signedIn: true,
};

function problem(status: number, body: Record<string, unknown>): Response {
  return new Response(
    JSON.stringify({
      type: "about:blank",
      title: "Problem",
      status,
      detail: "A problem.",
      requestId: "0f8b6c1e-3a52-4d7b-9a51-0c1f1c2d3e4f",
      ...body,
    }),
    { status, headers: { "Content-Type": "application/problem+json" } },
  );
}

async function fillAndSubmit(confirmation = password, setupToken?: string) {
  const user = userEvent.setup();
  render(<SetupForm tokenRequired={setupToken !== undefined} />);
  if (setupToken !== undefined) {
    await user.type(screen.getByLabelText("Setup token"), setupToken);
  }
  await user.type(screen.getByLabelText("Name"), "Ada Admin");
  await user.type(screen.getByLabelText("Email"), "ada@example.com");
  await user.type(screen.getByLabelText("Password"), password);
  await user.type(screen.getByLabelText("Confirm password"), confirmation);
  await user.click(screen.getByRole("button", { name: "Create administrator" }));
  return user;
}

describe("SetupForm", () => {
  beforeEach(() => {
    push.mockReset();
    fetchMock.mockReset();
    vi.stubGlobal("fetch", fetchMock);
  });

  it("shows a message and sends nothing when the confirmation does not match", async () => {
    await fillAndSubmit("something else entirely");

    expect(screen.getByText("The passwords do not match.")).toBeInTheDocument();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("posts name, email and password, without the confirmation, and goes to the app", async () => {
    fetchMock.mockResolvedValue(Response.json(CREATED, { status: 201 }));

    await fillAndSubmit();

    await waitFor(() => {
      expect(push).toHaveBeenCalledWith("/");
    });
    const [url, init] = fetchMock.mock.calls[0] ?? [];
    expect(url).toBe("/api/v1/setup");
    expect(init?.method).toBe("POST");
    expect(JSON.parse(typeof init?.body === "string" ? init.body : "{}")).toEqual({
      name: "Ada Admin",
      email: "ada@example.com",
      password,
    });
  });

  it("shows the page's sentence for each field error of a 400, not the wire's (WS-180)", async () => {
    fetchMock.mockResolvedValue(
      problem(400, {
        code: "invalid_request",
        errors: [
          { path: "name", message: "Wire-Name-Text" },
          { path: "email", message: "Invalid email address" },
          { path: "password", message: "Must be at least 12 characters" },
        ],
      }),
    );

    await fillAndSubmit();

    expect(await screen.findByText("Enter a valid email address.")).toBeInTheDocument();
    expect(screen.getByText("Use 1 to 100 characters.")).toBeInTheDocument();
    expect(screen.getByText("Use 12 to 128 characters.")).toBeInTheDocument();
    expect(screen.queryByText("Invalid email address")).not.toBeInTheDocument();
    expect(screen.queryByText("Wire-Name-Text")).not.toBeInTheDocument();
    expect(push).not.toHaveBeenCalled();
  });

  it("says the installation is already set up on a 404", async () => {
    fetchMock.mockResolvedValue(problem(404, { code: "not_found" }));

    await fillAndSubmit();

    expect(
      await screen.findByText(
        "This installation is already set up. If you just created the administrator, sign in.",
      ),
    ).toBeInTheDocument();
  });

  it("asks to try again in a moment on a 429 and keeps the values (WS-056)", async () => {
    fetchMock.mockResolvedValue(
      new Response(
        JSON.stringify({
          type: "about:blank",
          title: "Too Many Requests",
          status: 429,
          code: "server_busy",
          detail: "The server is busy. Try again in a moment.",
          requestId: "0f8b6c1e-3a52-4d7b-9a51-0c1f1c2d3e4f",
        }),
        {
          status: 429,
          headers: { "Content-Type": "application/problem+json", "Retry-After": "1" },
        },
      ),
    );

    await fillAndSubmit();

    expect(
      await screen.findByText("The server is busy. Try again in a moment."),
    ).toBeInTheDocument();
    expect(screen.getByLabelText("Email")).toHaveValue("ada@example.com");
    expect(push).not.toHaveBeenCalled();
  });

  it("goes to the sign-in page with a notice when the Admin exists but no session was made (WS-057)", async () => {
    fetchMock.mockResolvedValue(
      Response.json(
        {
          id: "0f8b6c1e-3a52-4d7b-9a51-0c1f1c2d3e4f",
          kind: "human",
          name: "Ada Admin",
          email: "ada@example.com",
          role: "admin",
          signedIn: false,
        },
        { status: 201 },
      ),
    );

    await fillAndSubmit();

    await waitFor(() => {
      expect(push).toHaveBeenCalledWith("/sign-in?notice=admin-created");
    });
  });

  it.each([
    ["a server error", () => Promise.resolve(problem(500, { code: "internal_error" }))],
    ["a network error", () => Promise.reject(new TypeError("Failed to fetch"))],
  ])("says the administrator may already exist on %s (WS-057)", async (_case, respond) => {
    fetchMock.mockImplementationOnce(respond);

    await fillAndSubmit();

    expect(
      await screen.findByText(
        "We could not confirm the setup. The administrator may already exist: try signing in.",
      ),
    ).toBeInTheDocument();
  });

  it("disables the button while the request is in flight", async () => {
    fetchMock.mockReturnValue(new Promise<Response>(() => undefined));

    await fillAndSubmit();

    expect(screen.getByRole("button", { name: /Creating/ })).toBeDisabled();
  });

  describe("with a setup token required (WS-050)", () => {
    const token = "the-setup-token-0123456789abcdef";

    it("shows no setup token field when none is required, and sends none", async () => {
      fetchMock.mockResolvedValue(Response.json(CREATED, { status: 201 }));

      await fillAndSubmit();

      expect(screen.queryByLabelText("Setup token")).not.toBeInTheDocument();
      const [, init] = fetchMock.mock.calls[0] ?? [];
      expect(JSON.parse(typeof init?.body === "string" ? init.body : "{}")).not.toHaveProperty(
        "setupToken",
      );
    });

    it("shows the field and sends its value as setupToken", async () => {
      fetchMock.mockResolvedValue(Response.json(CREATED, { status: 201 }));

      await fillAndSubmit(password, token);

      const [, init] = fetchMock.mock.calls[0] ?? [];
      expect(JSON.parse(typeof init?.body === "string" ? init.body : "{}")).toEqual({
        setupToken: token,
        name: "Ada Admin",
        email: "ada@example.com",
        password,
      });
      await waitFor(() => {
        expect(push).toHaveBeenCalledWith("/");
      });
    });

    it("on 403 invalid_setup_token, says so under the field and keeps the other values", async () => {
      fetchMock.mockResolvedValue(problem(403, { code: "invalid_setup_token" }));

      await fillAndSubmit(password, token);

      const field = screen.getByLabelText("Setup token");
      expect(await screen.findByText("The setup token is not correct.")).toBeInTheDocument();
      expect(field).toHaveAttribute("aria-invalid", "true");
      expect(screen.getByLabelText("Name")).toHaveValue("Ada Admin");
      expect(screen.getByLabelText("Email")).toHaveValue("ada@example.com");
    });

    // WS-204: another 403 reads its Problem sentence, under the form, not at the token.
    it("on any other 403, says its Problem sentence under the form", async () => {
      fetchMock.mockResolvedValue(problem(403, { code: "forbidden" }));

      await fillAndSubmit(password, token);

      expect(await screen.findByText("You are not allowed to do this.")).toBeInTheDocument();
      expect(screen.queryByText("The setup token is not correct.")).not.toBeInTheDocument();
    });
  });

  // WS-151 test 4: help next to the password only.
  it("has help next to the password only, and sends the same with its box open (WS-151)", async () => {
    fetchMock.mockResolvedValue(Response.json(CREATED, { status: 201 }));
    const user = userEvent.setup();
    const { container } = render(<SetupForm tokenRequired={false} />);

    expectFieldHelp(container, [["Password", "password"]]);
    await user.type(screen.getByLabelText("Name"), "Ada Admin");
    await user.type(screen.getByLabelText("Email"), "ada@example.com");
    await user.click(screen.getByRole("button", { name: "About password" }));
    await user.type(screen.getByLabelText("Password"), password);
    await user.type(screen.getByLabelText("Confirm password"), password);
    await user.click(screen.getByRole("button", { name: "Create administrator" }));

    await waitFor(() => {
      expect(push).toHaveBeenCalledWith("/");
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [, init] = fetchMock.mock.calls[0] ?? [];
    expect(JSON.parse(typeof init?.body === "string" ? init.body : "{}")).toEqual({
      name: "Ada Admin",
      email: "ada@example.com",
      password,
    });
  });
});

describe("SetupForm in Português (WS-180)", () => {
  beforeEach(() => {
    fetchMock.mockReset();
    vi.stubGlobal("fetch", fetchMock);
  });

  it("labels its fields and says a field error in the catalog's Portuguese", async () => {
    fetchMock.mockResolvedValue(
      problem(400, {
        code: "invalid_request",
        errors: [{ path: "email", message: "Invalid email address" }],
      }),
    );
    const user = userEvent.setup();
    render(
      <InterfaceLanguageProvider language="pt-PT">
        <SetupForm tokenRequired />
      </InterfaceLanguageProvider>,
    );

    await user.type(screen.getByLabelText("Token de configuração"), "a token");
    await user.type(screen.getByLabelText("Nome"), "Ada Admin");
    await user.type(screen.getByLabelText("Email"), "ada@example.com");
    await user.type(screen.getByLabelText("Palavra-passe"), password);
    await user.type(screen.getByLabelText("Confirmar palavra-passe"), "something else");
    await user.click(screen.getByRole("button", { name: "Criar administrador" }));
    expect(screen.getByText("As palavras-passe não coincidem.")).toBeInTheDocument();

    await user.clear(screen.getByLabelText("Confirmar palavra-passe"));
    await user.type(screen.getByLabelText("Confirmar palavra-passe"), password);
    await user.click(screen.getByRole("button", { name: "Criar administrador" }));

    expect(await screen.findByText("Introduza um endereço de email válido.")).toBeInTheDocument();
  });
});
