import { render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import HomePage from "./page";

describe("HomePage", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("shows the Home heading", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(() => Promise.resolve(Response.json({ items: [], nextCursor: null }))),
    );
    render(<HomePage />);

    expect(await screen.findByRole("heading", { level: 1, name: "Home" })).toBeVisible();
  });
});
