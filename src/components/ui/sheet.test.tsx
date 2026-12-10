import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { InterfaceLanguageProvider } from "@/components/interface-language";

import { Sheet, SheetContent, SheetDescription, SheetTitle } from "./sheet";

// WS-202 test 2: a sheet's close button is named in the interface language, and in English
// with no language provider.

function OpenSheet() {
  return (
    <Sheet open>
      <SheetContent>
        <SheetTitle>A sheet</SheetTitle>
        <SheetDescription>Its text.</SheetDescription>
      </SheetContent>
    </Sheet>
  );
}

describe("a sheet's close button", () => {
  it("is named Fechar in Portuguese", () => {
    render(
      <InterfaceLanguageProvider language="pt-PT">
        <OpenSheet />
      </InterfaceLanguageProvider>,
    );

    expect(screen.getByRole("button", { name: "Fechar" })).toBeInTheDocument();
    expect(screen.queryByText("Close")).not.toBeInTheDocument();
  });

  it("is named Close without a language provider", () => {
    render(<OpenSheet />);

    expect(screen.getByRole("button", { name: "Close" })).toBeInTheDocument();
  });
});
