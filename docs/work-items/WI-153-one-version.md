# WI-153 — One version, and the release notes

- Status: Done (approved by the owner on 2026-12-03, with WS-153; done on 2026-12-03)
- Work-track: [WT-15](../work-tracks/WT-15-releases.md), item C (decisions 1 to 3, 5, 8, 9
  and 12; proposal P1)
- Depends on: none
- Work-spec: [WS-153](../work-specs/WS-153-one-version.md)

## Outcome

Opanel has one version number, kept in one place, readable by people, agents and
operators, and a written record of what each version changes. What a number promises is a
canonical doc.

Today `package.json` and `mcp/package.json` each say `0.0.0` and nothing checks that they
agree; the OpenAPI document and the MCP server read them, but the app shows no version and
the image has no version label. There are no release notes, no versioning rules and no
way to report a vulnerability privately.

After this item the app's version is `package.json`'s, the MCP package repeats it and a
test fails when they disagree, and the version shows in the account menu and in the image's
`org.opencontainers.image.version` label. `CHANGELOG.md` holds the notes, with an
"Unreleased" section that every work-item's pull request adds its line to. Doc 0007 holds
the rules of WT-15, and `SECURITY.md` says how to report a vulnerability. The number itself
stays `0.0.0` until the release pull request of item E.

## Acceptance criteria

- [x] `package.json`'s version follows decision 1 (`X.Y.Z` or `X.Y.Z-rc.N`), and a test
      fails when `mcp/package.json`'s differs from it.
- [x] The OpenAPI document's `info.version` and the MCP server's `User-Agent` are that
      version (both already read it; the tests stay).
- [x] A signed-in person sees "Opanel <version>" in the account menu.
- [x] The image built by the image workflow carries the version in its
      `org.opencontainers.image.version` label, and the smoke test fails when it does not.
- [x] `CHANGELOG.md` exists with an "Unreleased" section and the headings of decision 5,
      and a test fails when its structure breaks those rules or a line names no work-item or
      work-track.
- [x] Doc 0007 holds decisions 1 to 9 and 12; doc 0004 section 8, doc 0005,
      `docs/agents.md`, `AGENTS.md` section 8 and `CONTRIBUTING.md` say what P1 lists for
      them.
- [x] `SECURITY.md` says how to report a vulnerability privately and which versions get
      fixes.
- [x] The full quality gate passes.

## Notes

- Decisions for the owner are in WS-153, "Risks and open questions".
- `GET /api/v1/health` does not show the version (WT-15 decision 3).
- Item B (protecting `main`) and item D (the release workflow and the published image) are
  separate work-items.
