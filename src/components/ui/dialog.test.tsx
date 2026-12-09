import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { InterfaceLanguageProvider } from "@/components/interface-language";

import { Dialog, DialogContent, DialogDescription, DialogTitle } from "./dialog";

// WS-202 test 2: a dialog's close button is named in the interface language, and in English
// with no language provider.

function OpenDialog() {
  return (
    <Dialog open>
      <DialogContent>
        <DialogTitle>A dialog</DialogTitle>
        <DialogDescription>Its text.</DialogDescription>
      </DialogContent>
    </Dialog>
  );
}

describe("a dialog's close button", () => {
  it("is named Fechar in Portuguese", () => {
    render(
      <InterfaceLanguageProvider language="pt-PT">
        <OpenDialog />
      </InterfaceLanguageProvider>,
    );

    expect(screen.getByRole("button", { name: "Fechar" })).toBeInTheDocument();
    expect(screen.queryByText("Close")).not.toBeInTheDocument();
  });

  it("is named Close without a language provider", () => {
    render(<OpenDialog />);

    expect(screen.getByRole("button", { name: "Close" })).toBeInTheDocument();
  });
});
