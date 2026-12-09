import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { InterfaceLanguageProvider } from "@/components/interface-language";

import { Dialog, DialogContent, DialogDescription, DialogTitle } from "./dialog";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "./sheet";

// WS-202 test 2: the close button of every dialog and sheet is named in the interface
// language, and in English with no language provider.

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

// One open at a time: an open modal hides the rest of the page from assistive technology.
describe.each([
  ["a dialog", OpenDialog],
  ["a sheet", OpenSheet],
])("the close button of %s", (_, Open) => {
  it("is named Fechar in Portuguese", () => {
    render(
      <InterfaceLanguageProvider language="pt-PT">
        <Open />
      </InterfaceLanguageProvider>,
    );

    expect(screen.getByRole("button", { name: "Fechar" })).toBeInTheDocument();
    expect(screen.queryByText("Close")).not.toBeInTheDocument();
  });

  it("is named Close without a language provider", () => {
    render(<Open />);

    expect(screen.getByRole("button", { name: "Close" })).toBeInTheDocument();
  });
});
