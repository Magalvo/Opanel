import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { AccountAvatar, avatarColourClass, initials } from "./account-avatar";

describe("initials (WS-171 test 1)", () => {
  it("uses the first and last word, and one word as one character", () => {
    expect(initials("Ada Lovelace")).toBe("AL");
    expect(initials("Cher")).toBe("C");
    expect(initials("  Grace   Hopper ")).toBe("GH");
  });
});

describe("avatar colour (WS-171 test 2)", () => {
  it("maps a known id to a fixed class", () => {
    // 1729 modulo 6 is 1, and 1730 modulo 6 is 2. The classes are literals.
    expect(avatarColourClass("00000000-0000-4000-8000-000000000001")).toBe(
      "bg-avatar-2 text-avatar-fg",
    );
    expect(avatarColourClass("00000000-0000-4000-8000-000000000002")).toBe(
      "bg-avatar-3 text-avatar-fg",
    );
  });
});

describe("AccountAvatar (WS-171)", () => {
  it("shows the initials on that colour, hidden from the accessible name", () => {
    render(<AccountAvatar accountId="00000000-0000-4000-8000-000000000001" name="Ada Lovelace" />);

    const avatar = screen.getByText("AL");
    expect(avatar).toHaveAttribute("data-avatar");
    expect(avatar).toHaveAttribute("aria-hidden", "true");
    expect(avatar).toHaveClass("bg-avatar-2", "text-avatar-fg");
  });
});
