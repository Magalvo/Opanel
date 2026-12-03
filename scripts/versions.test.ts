import { describe, expect, it } from "vitest";

import { read } from "./doc-checks";
import { isVersion } from "./versions";

describe("isVersion (WS-153)", () => {
  it.each(["0.0.0", "1.2.3", "10.20.30", "1.0.0-rc.1", "2.1.0-rc.12"])("accepts %s", (text) => {
    expect(isVersion(text)).toBe(true);
  });

  it.each([
    "v1.0.0",
    "1.0",
    "01.0.0",
    "1.00.0",
    "1.0.0-rc.0",
    "1.0.0-rc.01",
    "1.0.0-beta.1",
    "1.0.0-rc",
    " 1.0.0",
    "",
  ])("refuses %j", (text) => {
    expect(isVersion(text)).toBe(false);
  });
});

describe("one version (WS-153)", () => {
  const version = (path: string) => (JSON.parse(read(path)) as { version: string }).version;

  it("keeps a valid version in package.json", () => {
    expect(isVersion(version("package.json"))).toBe(true);
  });

  it("repeats it in mcp/package.json", () => {
    expect(version("mcp/package.json")).toBe(version("package.json"));
  });
});

describe("the image's version label (WS-153)", () => {
  it("labels the runtime stage of the Dockerfile with the OPANEL_VERSION build argument", () => {
    const runtime = read("Dockerfile").split(/^FROM .* AS runtime$/m)[1] ?? "";

    expect(runtime).toMatch(/^ARG OPANEL_VERSION$/m);
    expect(runtime).toMatch(/^LABEL org\.opencontainers\.image\.version=\$\{OPANEL_VERSION\}$/m);
  });

  it("passes OPANEL_VERSION to the build in the example install", () => {
    expect(read("docker/production/services.yaml")).toMatch(
      /^ {4}args:\n {6}OPANEL_VERSION: \$\{OPANEL_VERSION:-\}$/m,
    );
  });

  it("checks the label in the smoke test, against package.json", () => {
    const smoke = read("scripts/smoke-production.sh");

    expect(smoke).toContain("export OPANEL_VERSION=");
    expect(smoke).toContain("org.opencontainers.image.version");
  });
});
