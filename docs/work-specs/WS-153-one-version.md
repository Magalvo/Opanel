# WS-153 — One version, and the release notes

- Status: Approved (approved by the owner on 2026-12-03, with questions 1 to 4 as recommended)
- Work-item: [WI-153](../work-items/WI-153-one-version.md)
- Canonical docs: [0007](../canonical/0007-releases-and-versioning.md) (new),
  [0004](../canonical/0004-api-conventions.md) (section 8),
  [0005](../canonical/0005-mcp-server.md); work-track
  [WT-15](../work-tracks/WT-15-releases.md) (decisions 1 to 3, 5, 8, 9, 12; P1)

## Approach

### 1. Where it stands

Checked on 2026-12-03 against `main` (`bab7888`), by reading:

- `package.json` and `mcp/package.json` are both `0.0.0` and `private`. No test compares
  them.
- `src/lib/openapi/document.ts` imports `package.json` and sets `info.version` from it;
  `document.test.ts` checks that. `mcp/src/version.ts` reads `mcp/package.json` for the
  server's version and `User-Agent`.
- The account menu (`src/components/app-shell/account-menu.tsx`) shows the name, email and
  role. `src/app/(app)/layout.tsx`, a server component, renders `AppShell` with the
  account.
- The `Dockerfile`'s runtime stage has no `LABEL`. The example install builds the image
  with `build: .` (`docker/production/services.yaml`, `x-app`), and
  `scripts/smoke-production.sh` builds it with `compose up -d --build`.
- There is no `CHANGELOG.md`, no `SECURITY.md`, and doc 0004 section 8 says v1 "may change
  between commits" until the first tagged release.

### 2. One version

1. **`src/lib/version.ts`**: `export const OPANEL_VERSION = packageJson.version`, the one
   place the app reads it. `document.ts` uses it instead of its own import.
2. **`scripts/versions.ts`**: `isVersion(text)` for decision 1's forms, `X.Y.Z` and
   `X.Y.Z-rc.N` (numbers without leading zeros, `N` from 1); item D's workflow will reuse
   it. `0.0.0` is valid: it is the number before the first release.
3. **The account menu**: `AppLayout` passes `OPANEL_VERSION` to `AppShell`, which passes it
   to `AccountMenu`. The menu's label gets a last line, "Opanel 0.0.0", in the same muted
   small text as the role. Only the string reaches the browser, not `package.json`.
4. **The image label**: the `Dockerfile`'s runtime stage declares `ARG OPANEL_VERSION` and
   `LABEL org.opencontainers.image.version=${OPANEL_VERSION}`. The example install passes it
   from the environment (`build: { context: ., args: { OPANEL_VERSION } }` in `x-app`), so
   a build without it gets an empty label (question 1). `scripts/smoke-production.sh`
   exports the version it reads from `package.json` before it builds, and fails unless
   `docker image inspect` shows that label on `opanel-app:local`.

### 3. The release notes

`CHANGELOG.md` at the root, as decision 5 says:

```markdown
# Changelog

What changes in each version of Opanel. The rules are canonical doc 0007.

## Unreleased

### Before you upgrade

Nothing.

### Added

- Separate Compose projects for development and the example install (WI-152).

### Changed

### Fixed

### Security
```

- **`scripts/changelog.ts`** parses it into sections: `Unreleased` first, then versions
  that `isVersion` accepts, newest first, none twice. Every section has the five headings,
  in that order, and nothing else at that level. Every list item names a work-item or
  work-track (`WI-NNN`, `WT-NN`), or a follow-up's audit finding when there is no item.
  "Before you upgrade" is "Nothing." or a list. Item D's workflow reuses the parser to find
  a version's section.
- **What "Unreleased" starts with** (question 2): one line per finished work-track and per
  finished work-item outside a track, written from the index, so that `1.0.0`'s notes say
  what the first release contains.

### 4. The docs

- **Doc 0007, "Releases and versioning"**: decisions 1 to 9 and 12 of WT-15, rewritten as
  lasting rules (status `Approved (2026-12-03, by WT-15 proposal P1)`): what each part of a
  number means, the one number and where it shows, branches and tags, release notes, the
  release workflow, the published image, the compatibility promise, releasing, and
  reporting a vulnerability. Items D and E fill in what they build; this item writes the
  rules.
- **Doc 0004 section 8**: the paragraph "Until the first tagged release…" becomes: from
  `1.0.0`, `/api/v1` changes only as this section allows, and doc 0007 section 8 is the
  whole promise; before `1.0.0`, v1 may still change.
- **Doc 0005**: the MCP package's version is Opanel's (doc 0007), and its tool names and
  inputs change only by adding within one major version.
- **`docs/agents.md`**, "The contract": the last sentence points to doc 0007 instead.
- **`AGENTS.md` section 8**: two lines, approved with WT-15: a work-item's pull request adds
  its line to `CHANGELOG.md`'s "Unreleased"; a fix for a release branch lands on `main`
  first and is cherry-picked. (Section 4's index commits by pull request belong to item B.)
- **`CONTRIBUTING.md`**, "Commits and pull requests": the changelog line, with an example,
  and that index and docs-only commits add none.
- **`SECURITY.md`**: report privately through GitHub's private vulnerability reporting
  ("Report a vulnerability" on the repository's Security tab), never in a public issue;
  what to include; that only the latest minor release gets fixes, and a `release/X.Y`
  branch only for a security or data-loss fix (WT-15 question 6). The owner turns that
  reporting on in the repository's settings (question 3).

### 5. What is not done

- The version stays `0.0.0`; the release pull request of item E sets `1.0.0-rc.1`.
- No release workflow, no published image, no tags (item D); no ruleset (item B).
- No CI check that a pull request adds a changelog line (question 4).

## Files

| Path                                                | Change                                      |
| --------------------------------------------------- | ------------------------------------------- |
| `src/lib/version.ts`                                | create                                      |
| `src/lib/openapi/document.ts`                       | modify: read `OPANEL_VERSION`               |
| `src/app/(app)/layout.tsx`                          | modify: pass the version                    |
| `src/components/app-shell/app-shell.tsx`            | modify: pass the version on                 |
| `src/components/app-shell/account-menu.tsx`         | modify: show it                             |
| `src/components/app-shell/*.test.tsx`               | modify: the version line                    |
| `scripts/versions.ts`, `scripts/versions.test.ts`   | create                                      |
| `scripts/changelog.ts`, `scripts/changelog.test.ts` | create                                      |
| `Dockerfile`                                        | modify: `ARG` and `LABEL`                   |
| `docker/production/services.yaml`                   | modify: the build argument                  |
| `scripts/smoke-production.sh`                       | modify: export the version, check the label |
| `tests/e2e/profile.spec.ts`                         | modify: the account menu shows the version  |
| `CHANGELOG.md`, `SECURITY.md`                       | create                                      |
| `docs/canonical/0007-releases-and-versioning.md`    | write (reserved)                            |
| `docs/canonical/0004-api-conventions.md`            | modify: section 8                           |
| `docs/canonical/0005-mcp-server.md`                 | modify: the package's version               |
| `docs/agents.md`, `AGENTS.md`, `CONTRIBUTING.md`    | modify                                      |

## Data model changes

None.

## API contract

None. `info.version` already comes from `package.json`; `GET /api/v1/health` is unchanged.

## Test plan (written first, in this order)

| #   | Level | Test                                                                                                                                                                                                                  | Covers criterion |
| --- | ----- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------- |
| 1   | unit  | `isVersion` accepts `0.0.0`, `1.2.3`, `1.0.0-rc.1`; refuses `v1.0.0`, `1.0`, `01.0.0`, `1.0.0-rc.0`, `1.0.0-beta.1`                                                                                                   | 1                |
| 2   | unit  | `package.json`'s version passes `isVersion`, and `mcp/package.json`'s equals it                                                                                                                                       | 1                |
| 3   | unit  | `OPANEL_VERSION` is `package.json`'s version; `document.test.ts` and the MCP version test stay green                                                                                                                  | 2                |
| 4   | unit  | `AccountMenu` shows "Opanel 1.2.3" for the version it is given; `AppShell` passes it on                                                                                                                               | 3                |
| 5   | e2e   | a signed-in person opens the account menu and reads "Opanel" and `package.json`'s version                                                                                                                             | 3                |
| 6   | unit  | the `Dockerfile` declares `ARG OPANEL_VERSION` and the `org.opencontainers.image.version` label in its runtime stage, and the example install passes `OPANEL_VERSION`                                                 | 4                |
| 7   | CI    | `smoke-production.sh` checks the built image's label against `package.json` (the image workflow runs it on this pull request)                                                                                         | 4                |
| 8   | unit  | `parseChangelog` on examples: accepts a valid file; refuses a missing or misplaced "Unreleased", a heading out of order or missing, a version out of order or repeated, an invalid version, and a line naming no item | 5                |
| 9   | unit  | the real `CHANGELOG.md` passes `parseChangelog`                                                                                                                                                                       | 5                |
| 10  | unit  | doc 0007 exists with a section per decision, and doc 0004 section 8 no longer says v1 "may change between commits" without naming `1.0.0`                                                                             | 6                |
| 11  | gate  | the full quality gate, and the image workflow on the pull request                                                                                                                                                     | all              |

## Risks and open questions

1. **The image label when someone builds without the version.** Recommendation: the label
   comes from a build argument that the image workflow (and item D's release workflow)
   passes from `package.json`; an operator's own `docker compose build` leaves it empty,
   and the guide says nothing about it until item D moves installs to the published image.
   Alternative: the guide's build commands also pass it, which needs reading `package.json`
   on the host (with `node` or `sed`) in every build command, for a label that item D makes
   right anyway.
2. **What "Unreleased" starts with.** Recommendation: one line per finished work-track
   (WT-01 to WT-13) and per finished work-item outside one, under "Added", so `1.0.0`'s
   notes say what the first release holds, in about 25 lines. Alternative: start empty
   and let `1.0.0`'s notes say only "The first release", with a link to the index.
3. **Private vulnerability reporting.** `SECURITY.md` points to GitHub's private
   vulnerability reporting, which only the owner can turn on (repository settings, "Code
   security"). Recommendation: the owner turns it on before this item merges, and the
   implementation record says it was checked. Alternative: an email address in
   `SECURITY.md`, which then becomes public.
4. **A CI check for the changelog line?** Recommendation: no, not now. Docs-only pull
   requests, index commits and test fixes add no line, so the check would need exceptions;
   the release pull request is where missing lines are caught. Alternative: a check that a
   pull request touching `src/` or `mcp/src/` changes `CHANGELOG.md`, skippable with a
   label.

- **Risk**: showing the version to every signed-in person tells a Viewer which release an
  install runs, which helps someone looking for a known vulnerability. Accepted by WT-15
  decision 3, which keeps it off the public health endpoint.
- **Risk**: the e2e check reads the menu of a running `next build`; a stale `.next` built
  before the change would show no version. The end-to-end run always builds first.

## Deviations

## Implementation record

## Follow-ups
