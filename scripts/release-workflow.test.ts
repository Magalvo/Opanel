// The release workflow's text (WS-195 seam 2): what it may do and in what order. It does not
// run the workflow: the pull request's dry run and item E's first release do.
import { describe, expect, it } from "vitest";

import { read } from "./doc-checks";
import { IMAGE } from "./release";

const WORKFLOW = ".github/workflows/release.yml";

/** The workflow's jobs, by id, each with its text up to the next job. */
function jobs(yaml: string): Map<string, string> {
  const body = yaml.slice(yaml.indexOf("\njobs:\n"));
  const found = new Map<string, string>();
  const matches = [...body.matchAll(/^ {2}([\w-]+):\s*$/gm)];
  for (const [index, match] of matches.entries()) {
    const end = matches[index + 1]?.index ?? body.length;
    found.set(match[1] ?? "", body.slice(match.index, end));
  }
  return found;
}

describe(".github/workflows/release.yml (WS-195 section 4)", () => {
  const yaml = read(WORKFLOW);
  const byId = jobs(yaml);
  const publish = byId.get("publish") ?? "";

  it("runs by hand with a version and a dry run on by default, and as a dry run on its pull requests", () => {
    const on = yaml.slice(yaml.indexOf("\non:\n"), yaml.indexOf("\nconcurrency:"));
    expect(on).toMatch(/workflow_dispatch:\n\s+inputs:\n\s+version:/);
    expect(on).toMatch(/dry_run:\n(?:\s+\w+: .*\n)*?\s+default: true/);
    expect(on).toMatch(/pull_request:\n\s+paths:/);
    expect(on).not.toMatch(/\bpush:|\bschedule:|\brelease:/);
  });

  it("runs one release at a time and never cancels one", () => {
    expect(yaml).toMatch(/concurrency:\n\s+group: release\n\s+cancel-in-progress: false/);
  });

  it("reads only, except in the publish job, which a dry run skips", () => {
    expect(yaml).toMatch(/^permissions:\n {2}contents: read\n/m);
    for (const [id, text] of byId) {
      if (id === "publish") continue;
      expect(text, id).not.toMatch(/: write/);
    }
    expect(publish).toMatch(/if: needs\.refuse\.outputs\.dry_run == 'false'/);
    expect(publish).toMatch(/contents: write/);
    expect(publish).toMatch(/packages: write/);
    expect(publish).toMatch(/id-token: write/);
    expect(publish).toMatch(/attestations: write/);
  });

  it("names its jobs so the refusals leave them out of the commit's checks", () => {
    for (const [id, text] of byId) {
      expect(text, id).toMatch(/\n {4}name: "Release: /);
    }
  });

  it("refuses, builds and checks the image, rehearses the upgrades, then publishes", () => {
    expect([...byId.keys()]).toEqual(["refuse", "image", "upgrade", "publish"]);
    expect(byId.get("image")).toMatch(/needs: refuse/);
    expect(byId.get("upgrade")).toMatch(/needs: \[refuse, image\]/);
    expect(publish).toMatch(/needs: \[refuse, image, upgrade\]/);
  });

  it("builds once, for linux/amd64, with the version in the label, and runs every image check on it", () => {
    const image = byId.get("image") ?? "";
    expect(image.match(/docker build /g)).toHaveLength(1);
    expect(image).toMatch(/--platform linux\/amd64/);
    expect(image).toMatch(/--build-arg "OPANEL_VERSION=\$VERSION"/);
    for (const script of ["smoke-production", "smoke-proxy", "rehearse-backup"]) {
      expect(image).toContain(`bash scripts/${script}.sh`);
    }
    expect(byId.get("upgrade")).toContain("bash scripts/rehearse-upgrade.sh");
    expect(byId.get("upgrade")).toMatch(/OPANEL_UPGRADE_FROM: \$\{\{ matrix\.from \}\}/);
  });

  it("publishes in the order of WS-195: draft, image, attestation, tag, release, X.Y", () => {
    const steps = [
      "gh release create",
      'skopeo copy --preserve-digests "dir:',
      "actions/attest-build-provenance@",
      'git push "git@github.com:',
      "gh release edit",
      "Move X.Y",
    ].map((step) => publish.indexOf(step));
    expect(steps).not.toContain(-1);
    expect(steps).toEqual(steps.toSorted((a, b) => a - b));
    expect(publish).toMatch(/gh release create .*--draft/);
    expect(publish).toMatch(/git tag -a /);
  });

  // GitHub Actions cannot bypass a ruleset here; the deploy key can (WS-195 section 2a).
  it("pushes only the tag with the deploy key of the environment release", () => {
    expect(publish).toMatch(/\n {4}environment: release\n/);
    expect(publish.match(/secrets\.RELEASE_TAG_KEY/g)).toHaveLength(1);
    const tag = publish.slice(publish.indexOf("id: tag"), publish.indexOf("gh release edit"));
    expect(tag).toContain("RELEASE_TAG_KEY");
    expect(tag).toMatch(/git push "git@github\.com:/);
    expect(tag).toContain("github.com ssh-ed25519 ");
    expect(yaml.match(/secrets\./g)).toHaveLength(1);
  });

  // Cancelled too; and a tag step that was cancelled may have pushed the tag (WS-195 review).
  const AFTER_TAG = `contains(fromJSON('["success", "cancelled"]'), steps.tag.outcome)`;
  it("cleans up before the tag, and says how to finish after it", () => {
    expect(publish).toContain(`if: (failure() || cancelled()) && !${AFTER_TAG}`);
    expect(publish).toContain(`if: (failure() || cancelled()) && ${AFTER_TAG}`);
  });

  it("prints the finishing command with the Latest flag releaseFlags decides (WS-196 review)", () => {
    const finish = publish.slice(publish.indexOf("Say how to finish the release"));
    expect(finish).toContain("release-cli.ts flags publish");
    expect(finish).not.toContain("with --latest for a release");
  });

  it("removes the image's versions, the attestation's included, by the image's name", () => {
    const cleanup = publish.slice(publish.indexOf("Remove what this run published"));
    expect(cleanup).toContain("${IMAGE##*/}");
    expect(cleanup).not.toContain("container/symdeck");
    // Since the draft, as imageCleanup takes it (WS-197 section 2).
    expect(cleanup).toContain(`"$DIGEST" "$SINCE"`);
  });

  it("runs every script with pipefail", () => {
    expect(yaml).toMatch(/^defaults:\n {2}run:\n {4}shell: bash\n/m);
  });

  it("checks again, with the publish job's token, that no image has the version", () => {
    const check = publish.slice(publish.indexOf("Check that nothing is released"));
    expect(check.slice(0, check.indexOf("Draft the GitHub release"))).toContain("skopeo inspect");
  });

  it("takes the release's flags from scripts/release.ts, and the -rc. rule nowhere else", () => {
    expect(publish).toContain("release-cli.ts flags draft");
    expect(publish).toContain("release-cli.ts flags publish");
    expect(yaml).not.toContain("-rc.*");
  });

  it("never passes a token on a command line", () => {
    expect(yaml).not.toMatch(/--creds/);
  });

  it("says in a dry run what it would publish", () => {
    expect(byId.get("image")).toContain("What a release would publish");
  });

  it("rehearses from the same fallback commit as scripts/rehearse-upgrade.sh", () => {
    const fallback = /^FALLBACK_COMMIT=(\w+)$/m.exec(read("scripts/rehearse-upgrade.sh"))?.[1];
    expect(fallback).toBeDefined();
    expect(yaml).toContain(`"\${RUNNER_TEMP}/facts/tags" ${fallback ?? ""} `);
  });

  it("publishes the image scripts/release.ts names", () => {
    expect(yaml).toContain(`
  IMAGE: ${IMAGE}
`);
  });

  it("never tags latest, and pins every action by commit", () => {
    expect(yaml).not.toMatch(/:latest\b/);
    for (const match of yaml.matchAll(/^\s+(?:- )?uses: (\S+)/gm)) {
      expect(match[1]).toMatch(/@[0-9a-f]{40}$/);
    }
  });

  it("never puts an input straight into a script", () => {
    for (const match of yaml.matchAll(/run: [|>]?([\s\S]*?)(?=\n {6}- |\n {2}\w|$)/g)) {
      expect(match[1]).not.toMatch(/\$\{\{\s*(?:inputs|github\.event)\./);
    }
  });
});

describe(".github/workflows/release.yml on the first publish (WS-197)", () => {
  const yaml = read(WORKFLOW);
  const byId = jobs(yaml);
  const publish = byId.get("publish") ?? "";
  const LOGIN = 'docker login ghcr.io --username "$ACTOR" --password-stdin <<<"$GH_TOKEN"';
  // What actions/attest's @sigstore/oci reads: Docker's config, auths["ghcr.io"] (section 1).
  const CHECK = `.auths["ghcr.io"].auth // .auths["ghcr.io"].identitytoken`;

  it("signs in with docker login, the token on standard input, before the draft release", () => {
    const login = publish.indexOf(LOGIN);
    expect(login).toBeGreaterThan(-1);
    expect(login).toBeLessThan(publish.indexOf("gh release create"));
    expect(login).toBeLessThan(publish.indexOf("actions/attest-build-provenance@"));
  });

  it("checks Docker's config holds what the attestation reads, before the draft and in a dry run", () => {
    const check = publish.indexOf(CHECK);
    expect(check).toBeGreaterThan(publish.indexOf(LOGIN));
    expect(check).toBeLessThan(publish.indexOf("gh release create"));
    const refuse = byId.get("refuse") ?? "";
    expect(refuse).toContain(LOGIN);
    expect(refuse.indexOf(CHECK)).toBeGreaterThan(refuse.indexOf(LOGIN));
    expect(yaml).toContain('"$HOME/.docker/config.json"');
  });

  it("lets scripts/release.ts choose the versions to delete, and never deletes the package", () => {
    const cleanup = publish.slice(publish.indexOf("Remove what this run published"));
    expect(cleanup).toContain("release-cli.ts cleanup");
    expect(cleanup).not.toMatch(/select\(\.name ==/);
    expect(cleanup).toContain("/packages/container/${IMAGE##*/}/settings");
    expect(cleanup).toContain("Delete this package");
    // The one deletion of the registry is of a version, never of the package (question 1).
    expect(yaml.match(/-X DELETE \S+/g)).toEqual(['-X DELETE "${versions}/${id}"']);
  });
});

describe(".github/workflows/ci.yml on a release branch (WS-196 section 3)", () => {
  it("runs on a push to main and to release/**, so a release branch's commit gets its gate", () => {
    const yaml = read(".github/workflows/ci.yml");
    const on = yaml.slice(yaml.indexOf("\non:\n"), yaml.indexOf("\nconcurrency:"));
    expect(on).toMatch(/push:\n\s+branches: \[main, "release\/\*\*"\]/);
    expect(yaml).toMatch(/\n {4}name: Quality gate\n/);
  });
});
