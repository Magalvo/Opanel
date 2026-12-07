# WS-193 — The living record names Symdeck

- Status: Done (approved within WT-23 by the implementing session on 2026-12-07; done on
  2026-12-07)
- Work-item: [WI-193](../work-items/WI-193-living-record.md)
- Canonical docs: [0011](../canonical/0011-product-name.md)

## Approach

Doc 0011 decisions 3, 6, 8 to 12, and WT-23's implementation decisions, settle every
spelling here. This item renames prose only; no code identifier changes.

1. **Living documents.** Where they name the product, these say Symdeck: `README.md`,
   `AGENTS.md`, `CONTRIBUTING.md`, `SECURITY.md`, `mcp/README.md`, the add-on READMEs,
   `docs/agents.md`, `docs/mcp.md`, `docs/operations.md`, `docs/agents/`, and the
   canonical docs other than 0005 (done by WI-192) and 0011 (the decision itself, which
   names a stored project called Opanel). The changelog's heading paragraph says Symdeck.
   Its entries record changes as they were made and keep their wording (decision 3 names
   the heading only).
2. **Example hostnames** become `symdeck.example.com` and `symdeck.your-company.com`
   (decision 12, and the follow-up from WS-192 so the guides match the MCP server's own
   message).
3. **What stays.** Every identifier in decision 6 (`opanel_app`, `opanel_events`,
   `x-opanel-permission`, `opanel.session_token`, the Compose projects, the databases,
   `opanel-app`, every `OPANEL_` variable), so a command that uses one keeps it. The
   repository URL `github.com/Magalvo/Opanel` and `ghcr.io/magalvo/opanel` (decision 8),
   and a checkout's directory in an example path, such as `/path/to/opanel/mcp/dist`
   or `/srv/opanel`, which is the repository's name. Test fixtures: the project Opanel,
   key `OPA`, and a checkout folder named `Opanel` in the worktree tests (decision 9).
4. **License.** `Copyright (c) 2026 Symdeck contributors`.
5. **Comments we wrote** that name the product say Symdeck, in `src`, `mcp/src`,
   `scripts`, `addons`, the Dockerfile, the Compose files, the Caddyfile and
   `pnpm-workspace.yaml`, including the sentence on the vendored Count Up file. Upstream
   text in a vendored file, and the vendored agent skills, stay. A test title that names
   the product (not a fixture) says Symdeck too, as decision 9 asks of assertions about
   the product's own name.
6. **The guard** (WT-23 seam 3) is `scripts/living-record.test.ts`. It lists the tracked
   files with `git ls-files`, so it reads what the repository holds and nothing ignored.
   - It reads every living Markdown document: not `docs/README.md` (the index commit
     renames it), not work-tracks, work-items or work-specs, not doc 0011, not the
     vendored skills (`vendor/`, `.agents/skills/`, `.claude/skills/`), and of the
     changelog only the text before its first version section.
   - It reads `LICENSE` and the example env files (`*.example`) in full, and the comments
     of our source and configuration files: a line
     that starts with a comment marker (`//`, `/*`, `*`, `#`, `--`), or the part of a line
     after ` //` or ` #`. Applied migrations (decision 7) and the generated
     `docs/api/openapi.json` are not ours to edit, and are skipped.
   - It fails on the capitalised prose name as a word, once a repository URL
     (`Magalvo/Opanel`) is taken out, and on the old example hostnames
     `opanel.example.com` and `opanel.your-company.com`. Lower-case identifiers never match, so decision 6
     needs no allow-list.
   - It fails when a stayed identifier was renamed: each identifier of decision 6 is still
     in the file that defines it, and its Symdeck spelling (`symdeck_app`,
     `x-symdeck-permission`, `SYMDECK_URL`, ...) is in no tracked file outside the work
     docs.

## Files

| Path                                                                                      | Change                      |
| ----------------------------------------------------------------------------------------- | --------------------------- |
| `scripts/living-record.ts`, `scripts/living-record.test.ts`                               | create: the guard           |
| `README.md`, `AGENTS.md`, `CONTRIBUTING.md`, `SECURITY.md`, `CHANGELOG.md`, `LICENSE`     | modify: product name        |
| `docs/agents.md`, `docs/mcp.md`, `docs/operations.md`, `docs/agents/*.md`                 | modify: product name, hosts |
| `docs/canonical/0001`, `0003`, `0004`, `0006`, `0007`, `0008`, `0009`, `0010`             | modify: product name        |
| `mcp/README.md`, `addons/posthog/README.md`                                               | modify: product name, hosts |
| Comments in `src`, `mcp/src`, `scripts`, `addons`, Docker, Compose, Caddy, pnpm workspace | modify: product name        |

## Data model changes

None. No migration.

## API contract

None.

## Seams

WT-23 seam 3, the living record: the guard above, over the files the repository tracks.
Catches the old prose name in a living document, the license or a comment we wrote, and a
renamed stayed identifier. Misses the rendered interface (seam 1, WI-191), the tool list
(seam 2, WI-192), a comment whose marker the heuristic does not see (for example a JSX
comment `{/* */}` in the middle of a line), and stored names.

## Test plan (written first, in this order)

| #   | Level | Test                                                                                                           | Covers criterion         |
| --- | ----- | -------------------------------------------------------------------------------------------------------------- | ------------------------ |
| 1   | unit  | `oldNameProblems` flags the prose name in prose and in a comment, and not in a repository URL or an identifier | Guard                    |
| 2   | unit  | The files it reads leave out the index, the work docs, doc 0011, vendored skills and the changelog's versions  | Guard, work docs kept    |
| 3   | unit  | No living document, the license or a comment we wrote names the old product                                    | Documents, license, code |
| 4   | unit  | Each stayed identifier is still in its defining file, and its Symdeck spelling is nowhere                      | Stayed identifiers       |

The existing drift tests (`scripts/operations-guide.test.ts`, `scripts/agents-guide.test.ts`,
`mcp/src/guide.test.ts`, `scripts/docs-index.test.ts`) keep the guides' commands in step.

## Risks and open questions

None for the owner: doc 0011 settles each spelling here. Code identifiers outside
decision 6 that spell `opanel` (the interface-language cookie, the DOM events
`opanel:task-changed`, the `opanel.invalid` probe origin, global keys) are not prose and
not this item's; see Follow-ups.

## Deviations

- The guard also fails on the old example hostnames, and reads the example env files in
  full, not only their comments: their `APP_URL` and `OPANEL_SITE` examples are hostnames
  decision 12 renames, and a comment-only reading would not have kept them renamed. Added
  in the Green step and after review; the text above is corrected.
- The per-worker test database (`opanel_w2_test`, from `src/server/db/testing.ts`) and the
  version constant `OPANEL_VERSION` were added to the stayed identifiers after review, so
  every identifier decision 6 names is checked.
- Two test titles that name the product, not a fixture, say Symdeck:
  `addons/posthog/tests/bodies.test.ts` ("a Symdeck token") and
  `src/server/auth/auth.integration.test.ts` ("Better Auth on Symdeck's tables").
- The cloud environment setup script quoted in `CONTRIBUTING.md` and doc 0009 section 5
  says Symdeck in its comment and its message. The copy saved in the owner's Claude Code
  cloud environment is outside the repository and still says the old name until the owner
  pastes the new one (Follow-ups).

## Implementation record

- **Reproduced first:** the guard, run on `main` before any rename, named 148 lines in 43
  files: living documents, the license, the changelog heading and our comments.
- **Red:** `69308e1`, 1 failed (the living record) and 8 passed in
  `scripts/living-record.test.ts`. The hostname case was added red in the Green step: it
  failed on the first pattern, then passed once the pattern took the hostnames.
- **Green:** `d42ad53` (renames, hostnames, test titles), `3f88fce` (changelog line).
  Review fixes: `1e1fe09`.
- **Existing tests changed:** none in what they assert. Two test titles above, renamed.
  The fixture project Opanel, key `OPA`, the fixture URLs `opanel.example.com` and
  `opanel.internal` in the MCP, proxy and route tests, and the checkout folder `Opanel` in
  the worktree tests stay (decision 9).
- **Quality gate:** on `3f88fce`, `pnpm check` passed. `pnpm test`: 4039 passed and 1
  failed, `project-frame.test.tsx` ("reads the project again after a reconnect", no event
  source opened), under load; it passes alone (14 of 14), and this item changes no code it
  runs. An earlier run of `scripts` and `mcp/src` alone had 1 failure that did not repeat
  on the rerun (449 of 449).
- On `aa64725` (`main` had not moved): `pnpm check` passed; `pnpm test` 4040 of 4040.
  `pnpm test:e2e`: 163 passed and 17 failed on the 5 s timeout while another worktree's
  end-to-end server ran (port 20998); `--last-failed` once that port was free: 11 passed
  and 8 failed (boards slow to show their cards); `--last-failed --workers=1`: all 10
  passed. This item changes no code those journeys run.

## Code review

`/code-review` against `origin/main`, both axes, on `3f88fce`.

Standards: no hard violation.

1. The work-docs pattern was written twice: fixed with `isWorkDoc` (`1e1fe09`).
2. The guard's own exemption was in the test, not in `mayNameRenamedIdentifier`: moved.
3. The `renamed` field mixed whole spellings and fragments: answered. It is text a rename
   would leave in some tracked file, so a fragment is enough. The doc comment on
   `STAYED_IDENTIFIERS` now says so.
4. A `KEY=value` line in an example env file was not read: fixed, those files are read in
   full. The trailing-comment heuristic can match inside a string and misses a mid-line
   `/* */`: answered. It errs toward reading too much, and the Seams section names what it
   misses.
5. The test's `"Opa" + "nel"` needed a reason: commented.

Spec:

1. The per-worker test database and the version constant were not among the stayed
   identifiers: added (`1e1fe09`).
2. Lower-case file names in commands, `opanel-dockerd.log` in the cloud setup script and
   the backup file `opanel-<time>.dump` in the operations guide, still spell `opanel`:
   answered. They are names inside commands, not prose or hostnames. Decision 12 renames
   prose and example hostnames and keeps commands, and the backup name is shared with
   `scripts/rehearse-backup.sh`, which the guide's drift test checks. Recorded under
   Follow-ups.
3. Leaving doc 0011 unread: answered in the approach. It names a stored project called
   Opanel, and it is the record of the rename.

## Follow-ups

Each was read, not run, unless it says so.

- **Code identifiers outside decision 6 that spell `opanel`:** the interface-language
  cookie `opanel-interface-language` (a stored value: renaming it resets each person's
  choice), the DOM events `opanel:task-changed` and `opanel:task-deleted`, the probe
  origin `opanel.invalid`, the global keys `opanelTokenRateLimiter`, `__opanelEventHub` and
  `opanel.safeConsole`, and the listen connection's `application_name` `opanel-events`.
  Doc 0011 decision 1 ("code identifiers that spell the prose name in lower case spell
  `symdeck`") and decision 6 (machine identifiers stay) both seem to apply. The owner
  decides whether doc 0011 adds them to decision 6, or a work-item renames those that
  store nothing.
- **File names in commands:** `opanel-dockerd.log` (cloud setup script) and
  `opanel-<time>.dump` (operations guide and `scripts/rehearse-backup.sh`) stay, as
  described in the Code review. Whether they move is the owner's call. They are not
  decision-6 identifiers, and moving them touches a rehearsal script.
- **The owner's cloud environment script:** paste the updated script from doc 0009
  section 5 into the Claude Code cloud environment, so its message says Symdeck.
- **Index commit (WT-23 exit):** the docs index title `# Opanel docs index`, and
  `scripts/docs-index.test.ts`, which asserts it, change together on `main`.
- **Catalogue check (WS-191 retro proposal 3):** not built here. Doc 0011 decision 14 lets
  a catalogue sentence spell Symdeck literally, so a test that forbids the literal new name
  in `src/lib/i18n/messages/` needs an owner decision first. A test that forbids only the
  old name there is within decision 1. It would extend seam 3 to the catalogues, which
  WI-187 and WI-189 are editing now, so it is better added after they merge.

### From `/retro`

The `retro` skill is user-invoked only (`disable-model-invocation`), so this session,
started by the coordinator, followed its categories by hand on this item's record.
Proposals, in order of severity, none done here:

1. **Automated checks: a rename track without a list of all identifiers.** Doc 0011
   decision 6 lists the identifiers that stay, but not the others that spell the old name
   (the first follow-up above). The review found them only by reading. Before a rename
   track is approved, a `git grep -i` of the old name, grouped by kind (prose, stored
   value, machine identifier, fixture), could go into the canonical doc, so every
   occurrence has a decision.
2. **Process: the gate under parallel sessions.** One unit test failed under load and
   passed alone, as in WS-192. The "run e2e one worktree at a time" rule could extend to
   `pnpm test` while another worktree runs its suite, or the follow-up from WS-192 on
   worker count could be taken up.
3. **Process: `/retro` cannot run in a session that another session started.** AGENTS.md
   section 7 asks for `/retro`, and section 4 step 6 has a fresh session build each item,
   but the skill is user-invoked only, so a session started by the coordinator cannot call
   it, the same gap as WS-191's first retro proposal. Either `docs/agents/skills.md` says
   such a session follows the skill's categories by hand and records that, or the skill
   allows model invocation.
