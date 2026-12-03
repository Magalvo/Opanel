import { describe, expect, it } from "vitest";

import { composeProject, composeProjectName } from "./compose-projects";
import { read } from "./doc-checks";

describe("composeProjectName (WS-152)", () => {
  it("reads the top-level name, ignoring comments and nested name keys", () => {
    const yaml = [
      "# name: not-this-one",
      "services:",
      "  db:",
      "    name: nor-this-one",
      "name: opanel-dev # the project",
      "",
    ].join("\n");

    expect(composeProjectName(yaml)).toBe("opanel-dev");
  });

  it("reads a quoted name", () => {
    expect(composeProjectName('name: "opanel"\n')).toBe("opanel");
  });

  it("throws when the file names no project", () => {
    expect(() => composeProjectName("services:\n  db:\n    name: db\n")).toThrow(/name/);
  });
});

describe("the Compose projects (WS-152)", () => {
  const development = () => composeProject(read("compose.yaml"));
  const production = () => composeProject(read("compose.production.yaml"));

  it("runs development as opanel-dev, its data in opanel-dev_db-data", () => {
    expect(development()).toEqual({ name: "opanel-dev", volume: "opanel-dev_db-data" });
  });

  it("keeps the example install as opanel, so no install's data moves", () => {
    expect(production()).toEqual({ name: "opanel", volume: "opanel_db-data" });
  });

  it("never shares a project or a volume between the two", () => {
    expect(development().name).not.toBe(production().name);
    expect(development().volume).not.toBe(production().volume);
  });

  it("names in CONTRIBUTING.md the development volume, and the old one in its move steps", () => {
    const contributing = read("CONTRIBUTING.md");
    const [old, current] = [production().volume, development().volume];

    expect(contributing).toContain(`\`${current}\``);
    expect(contributing).toContain(`-v ${old}:/from:ro -v ${current}:/to`);
    expect(contributing).toContain(`docker volume rm ${old}`);
  });

  it("names in docs/operations.md the example install's project and volume", () => {
    const guide = read("docs/operations.md");
    const install = production();

    expect(guide).toContain(`\`${install.name}\``);
    expect(guide).toContain(`\`${install.volume}\``);
    expect(guide).toContain(`\`${development().name}\``);
  });
});
