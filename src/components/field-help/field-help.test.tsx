import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { InterfaceLanguageProvider } from "@/components/interface-language";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";

import { FieldHelp } from "./field-help";
import { FIELD_HELP } from "./texts";

/** A form with a field, its help, another field and a submit button. */
function Form({ onSubmit }: Readonly<{ onSubmit: () => void }>) {
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        onSubmit();
      }}
    >
      <div>
        <label htmlFor="points">Story points</label>
        <FieldHelp field="storyPoints" />
      </div>
      <input id="points" />
      <label htmlFor="other">Other</label>
      <input id="other" />
      <p>Blank space</p>
      <button type="submit">Save</button>
    </form>
  );
}

function renderForm() {
  const onSubmit = vi.fn();
  const user = userEvent.setup();
  render(<Form onSubmit={onSubmit} />);
  const button = screen.getByRole("button", { name: "About story points" });
  return { user, onSubmit, button };
}

function box() {
  return screen.queryByRole("dialog", { name: "About story points" });
}

// WS-151 test 1.
describe("FieldHelp", () => {
  it("is a button named after its field that says whether its box is open", () => {
    const { button } = renderForm();

    expect(button).toHaveAttribute("type", "button");
    expect(button).toHaveAttribute("aria-expanded", "false");
    expect(box()).toBeNull();
  });

  it("opens on a click, shows the field's text, and is announced as a named box", async () => {
    const { user, button } = renderForm();

    await user.click(button);

    expect(button).toHaveAttribute("aria-expanded", "true");
    const shown = box();
    expect(shown).not.toBeNull();
    expect(shown).toHaveAccessibleDescription(FIELD_HELP.storyPoints.text);
  });

  it.each([["{Enter}"], [" "]])("opens with %s from the keyboard", async (key) => {
    const { user, button } = renderForm();

    await user.tab();
    expect(button).toHaveFocus();
    await user.keyboard(key);

    expect(button).toHaveAttribute("aria-expanded", "true");
    expect(box()).not.toBeNull();
  });

  it("closes with Escape and gives the focus back to the button", async () => {
    const { user, button } = renderForm();
    await user.click(button);

    await user.keyboard("{Escape}");

    expect(box()).toBeNull();
    expect(button).toHaveAttribute("aria-expanded", "false");
    expect(button).toHaveFocus();
  });

  it("closes with the button again, which keeps the focus", async () => {
    const { user, button } = renderForm();
    await user.click(button);

    await user.click(button);

    expect(box()).toBeNull();
    expect(button).toHaveFocus();
  });

  it("closes with a click on blank space and gives the focus back to the button", async () => {
    const { user, button } = renderForm();
    await user.click(button);

    await user.click(screen.getByText("Blank space"));

    expect(box()).toBeNull();
    expect(button).toHaveFocus();
  });

  it("closes with a click on another field, which keeps the focus (deviation 2)", async () => {
    const { user, button } = renderForm();
    await user.click(button);

    await user.click(screen.getByLabelText("Other"));

    expect(box()).toBeNull();
    expect(screen.getByLabelText("Other")).toHaveFocus();
  });

  it("submits no form, by click, Enter or Space", async () => {
    const { user, button, onSubmit } = renderForm();

    await user.click(button);
    await user.keyboard("{Escape}");
    await user.keyboard("{Enter}");
    await user.keyboard("{Escape}");
    await user.keyboard(" ");

    expect(onSubmit).not.toHaveBeenCalled();
  });

  it("does not take the click from the field's label", async () => {
    const { user, button } = renderForm();

    await user.click(button);

    expect(screen.getByLabelText("Story points")).not.toHaveFocus();
  });
});

// WS-151 test 2.
describe("FieldHelp in a dialog", () => {
  function renderDialog() {
    const onOpenChange = vi.fn();
    const user = userEvent.setup();
    render(
      <Dialog open onOpenChange={onOpenChange}>
        <DialogContent>
          <DialogTitle>A dialog</DialogTitle>
          <DialogDescription>With a field.</DialogDescription>
          <Form onSubmit={vi.fn()} />
        </DialogContent>
      </Dialog>,
    );
    return { user, onOpenChange };
  }

  it("closes the box with Escape and not the dialog, and the focus stays in the dialog", async () => {
    const { user, onOpenChange } = renderDialog();
    const dialog = screen.getByRole("dialog", { name: "A dialog" });
    const button = within(dialog).getByRole("button", { name: "About story points" });

    await user.click(button);
    expect(box()).not.toBeNull();
    await user.keyboard("{Escape}");

    expect(box()).toBeNull();
    expect(onOpenChange).not.toHaveBeenCalled();
    expect(screen.getByRole("dialog", { name: "A dialog" })).toBeInTheDocument();
    expect(button).toHaveFocus();
  });

  it("keeps the focus in the dialog while the box is open", async () => {
    const { user, onOpenChange } = renderDialog();
    const dialog = screen.getByRole("dialog", { name: "A dialog" });

    await user.click(within(dialog).getByRole("button", { name: "About story points" }));

    const shown = box();
    expect(shown).not.toBeNull();
    const focused = document.activeElement;
    expect(dialog.contains(focused) || shown?.contains(focused)).toBe(true);
    expect(onOpenChange).not.toHaveBeenCalled();
  });
});

// WS-184 test 9: the button's name and the box's text in the reader's language.
describe("FieldHelp in the interface language (WS-184)", () => {
  it("names the button and writes the box in Portuguese, with Portuguese numbers", async () => {
    const user = userEvent.setup();
    render(
      <InterfaceLanguageProvider language="pt-PT">
        <FieldHelp field="storyPoints" />
      </InterfaceLanguageProvider>,
    );

    await user.click(screen.getByRole("button", { name: "Ajuda: pontos de história" }));

    const shown = screen.getByRole("dialog", { name: "Ajuda: pontos de história" });
    expect(shown).toHaveTextContent(
      `De 0 a ${new Intl.NumberFormat("pt-PT").format(999.5)}, em passos de ${new Intl.NumberFormat("pt-PT").format(0.5)}.`,
    );
  });
});
