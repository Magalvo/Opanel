import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { InterfaceLanguageProvider } from "@/components/interface-language";

import ErrorPage from "./error";

// WS-202 test 4: a page that fails says so in the interface language, and "Try again" tries
// the failed segment again.

describe("the error page", () => {
  it("is written in Portuguese, and Tentar novamente tries again", async () => {
    const retry = vi.fn();
    render(
      <InterfaceLanguageProvider language="pt-PT">
        <ErrorPage error={new Error("boom")} reset={vi.fn()} retry={retry} />
      </InterfaceLanguageProvider>,
    );

    expect(screen.getByRole("heading", { level: 1, name: "Algo correu mal" })).toBeVisible();
    await userEvent.setup().click(screen.getByRole("button", { name: "Tentar novamente" }));
    expect(retry).toHaveBeenCalledOnce();
  });

  it("is written in English without a language provider, and shows no error detail", () => {
    render(<ErrorPage error={new Error("secret detail")} reset={vi.fn()} retry={vi.fn()} />);

    expect(screen.getByRole("heading", { level: 1, name: "Something went wrong" })).toBeVisible();
    expect(screen.getByRole("button", { name: "Try again" })).toBeVisible();
    expect(screen.queryByText(/secret detail/)).not.toBeInTheDocument();
  });
});
