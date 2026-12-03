import { describe, expect, it } from "vitest";

import packageJson from "../../package.json";
import { OPANEL_VERSION } from "./version";

describe("OPANEL_VERSION (WS-153)", () => {
  it("is package.json's version, the one place it is kept", () => {
    expect(OPANEL_VERSION).toBe(packageJson.version);
  });
});
