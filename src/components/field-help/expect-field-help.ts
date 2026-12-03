import { within } from "@testing-library/react";
import { expect } from "vitest";

/**
 * WS-151 test 4: the help buttons in `scope` are exactly these, in this order, each in the
 * row of its field's label. A field is `[label, name]`: the label's text and the field's
 * name in the button's ("About story points").
 */
export function expectFieldHelp(
  scope: HTMLElement,
  fields: readonly (readonly [label: string, name: string])[],
): void {
  const buttons = within(scope).queryAllByRole("button", { name: /^About / });
  expect(buttons.map((button) => button.getAttribute("aria-label"))).toEqual(
    fields.map(([, name]) => `About ${name}`),
  );
  fields.forEach(([label], index) => {
    const row = buttons[index]?.parentElement;
    expect(row, label).toBeInstanceOf(HTMLElement);
    if (row instanceof HTMLElement) {
      expect(within(row).getByText(label, { exact: true })).toBeInTheDocument();
    }
  });
}
