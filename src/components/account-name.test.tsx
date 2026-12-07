import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { AccountName } from "./account-name";
import { InterfaceLanguageProvider } from "./interface-language";

describe("AccountName (WS-074)", () => {
  it("shows a human's name and nothing else", () => {
    const { container } = render(<AccountName account={{ name: "Ada Lovelace", kind: "human" }} />);

    expect(container).toHaveTextContent(/^Ada Lovelace$/);
    expect(screen.queryByText("Agent")).not.toBeInTheDocument();
  });

  it("follows an agent's name with an Agent badge whose icon is hidden", () => {
    const { container } = render(<AccountName account={{ name: "QA Bot", kind: "agent" }} />);

    expect(container).toHaveTextContent(/^QA Bot\s*Agent$/);
    const badge = screen.getByText("Agent");
    expect(badge).toHaveAttribute("data-slot", "badge");
    const icon = badge.querySelector("svg");
    expect(icon).not.toBeNull();
    expect(icon).toHaveAttribute("aria-hidden", "true");
  });
});

// WS-184 test 9: the badge in the reader's language; the name stays as stored.
describe("AccountName in the interface language (WS-184)", () => {
  it("calls an agent Agente in Portuguese", () => {
    const { container } = render(
      <InterfaceLanguageProvider language="pt-PT">
        <AccountName account={{ name: "QA Bot", kind: "agent" }} />
      </InterfaceLanguageProvider>,
    );

    expect(container).toHaveTextContent(/^QA Bot\s*Agente$/);
  });
});
