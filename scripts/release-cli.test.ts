import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { afterEach, describe, expect, it } from "vitest";

import { IMAGE } from "./release";
import { run } from "./release-cli";

const directories: string[] = [];

function facts(files: Record<string, string>): string {
  const directory = mkdtempSync(join(tmpdir(), "release-facts-"));
  directories.push(directory);
  const all = {
    tags: "",
    releases: "",
    "image-tags": "",
    "check-runs": "",
    statuses: "",
    ...files,
  };
  for (const [name, text] of Object.entries(all)) writeFileSync(join(directory, name), text);
  return directory;
}

afterEach(() => {
  for (const directory of directories.splice(0)) rmSync(directory, { recursive: true });
});

describe("release-cli (WS-195 section 3)", () => {
  it("refuses the repository's own version, with every reason, from the facts files", () => {
    const directory = facts({
      "check-runs": '{"name":"Quality gate","status":"completed","conclusion":"failure"}\n',
      statuses: '{"context":"legacy","state":"pending"}\n',
    });
    const { output, ok } = run(["refusals", "1.0.0", "main", directory]);
    expect(ok).toBe(false);
    expect(output).toMatch(/^1\.0\.0 may not be released from main:/);
    expect(output).toMatch(/- package\.json says/);
    expect(output).toMatch(/- the check Quality gate is not green/);
    expect(output).toMatch(/- the check legacy is not green/);
  });

  it("only reports the refusals in a dry run", () => {
    const { output, ok } = run(["refusals", "1.0.0", "main", facts({}), "--report-only"]);
    expect(ok).toBe(true);
    expect(output).toMatch(/^Dry run, would refuse\./);
  });

  it("refuses facts that are not what GitHub gives", () => {
    expect(() =>
      run(["refusals", "1.0.0", "main", facts({ "check-runs": '{"name":1}\n' })]),
    ).toThrow();
  });

  it("prints the image's tags, one per line", () => {
    expect(run(["tags", "1.2.3"]).output).toBe("1.2.3\n1.2");
  });

  it("prints where the upgrade rehearsal starts", () => {
    const directory = facts({ tags: "v1.0.0\nv1.1.0\n" });
    expect(run(["sources", "1.2.0", join(directory, "tags"), "4da0784"]).output).toBe(
      "v1.1.0\nv1.0.0",
    );
  });

  it("takes an image reference only by tag and digest", () => {
    expect(() => run(["notes", "1.0.0", `${IMAGE}:1.0.0`])).toThrow();
  });
});

describe("release-cli flags (WS-195 review)", () => {
  it("prints the flags for the draft and for publishing, one per line", () => {
    const directory = facts({ tags: "v1.0.4\nv1.1.0\n" });
    expect(run(["flags", "publish", "1.0.5", join(directory, "tags")]).output).toBe(
      "--latest=false",
    );
    expect(run(["flags", "draft", "1.2.0-rc.1", join(directory, "tags")]).output).toBe(
      "--prerelease",
    );
  });
});
