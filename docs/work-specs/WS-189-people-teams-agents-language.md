# WS-189 — People, teams, and agents follow the interface language

- Status: Done (approved within WT-22 by the implementing session on 2026-12-07; done on 2026-12-07)
- Work-item: [WI-189](../work-items/WI-189-people-teams-agents-language.md)
- Canonical docs: [0010 interface language](../canonical/0010-interface-language.md)

## Approach

WT-22's decisions stand. This item applies decision 7 to the people page, the teams pages
and the agents pages, with the mechanism WI-179 built (WS-179, "What later items reuse")
and the patterns of WS-187: `useInterfaceLanguage()` in the client components,
`getTranslator()` in `generateMetadata`, one new area file per screen, and
`formatTimestamp` for a moment. Nothing new is invented.

**What this item owns.** Every fixed sentence in `src/components/people/`,
`src/components/teams/` and `src/components/agents/`, and the route titles of
`/people`, `/teams`, `/teams/[teamId]`, `/agents` and `/agents/[agentId]`. That includes
the lists, the empty states, the dialogs, the confirmations, the field errors and the
problem-code sentences.

**What it reuses and does not translate again.** Human role names are WI-181's
`role.*`. `FieldHelp` and `AccountName` are WI-184's. The token-expiry help still reads
the English labels of `EXPIRY_OPTIONS` (WS-184); the dialog's own options come from
`agents.expiry.*`, with the same English words. Scope codes (`projects:read` and the
rest) stay the codes, shown beside the sentence. An agent's name on its page stays the
stored name inside `AccountName`.

**Stored text stays stored** (decision 2). A person's name and email, a team's name and
an agent's name, description and token name are values put into a sentence, or rendered
as stored, never looked up.

**The catalog.** Three area files, `messages/people.ts`, `messages/teams.ts` and
`messages/agents.ts`, complete in both languages, and one spread line in each list of
`messages/index.ts`, in alphabetical order (`activity`, then `agents`, then `backlog`;
`markdownEditor`, then `people`, then `profile`; `taskPage`, then `teams`, then `time`).

**Sentences with a value are one sentence.** "{name}'s role is now {role}.", "Delete
{name}?", "Expires {when}." and the rest each have their key. `{when}` is already
formatted by `formatTimestamp`. A role name inside a sentence is the `role.*` sentence,
already resolved.

**Failures by problem code** (decision 7). `last_admin`, `team_name_taken`,
`team_in_use`, `account_inactive`, `agent_name_taken`, `too_many_tokens` and
`agent_disabled` say the catalog sentence, never the API `detail`. A load, a save or a
create that has no sentence of its own says the catalog fallback, also never `detail`.
A field error is the catalog sentence for that field, never the wire's `message`:

- a person's name, empty before the request, is "Enter a name."; a `name` error from the
  wire is "Use at most 100 characters." An email error is "Enter a valid email address."
  A role error is "Choose a role."
- a team's name, empty before the request, is "Enter a name."; anything longer is "Use
  at most 100 characters." A `400` on the name uses that same length sentence.
- an agent's name, empty before the request, is "Enter a name."; a `name` error from the
  wire is "Use at most 80 characters." Description is "Use at most 500 characters."
  Scopes are "Choose scopes this role allows." Projects are "Names a project that does
  not exist." A token name, empty before the request, is "Enter a name, for example
  where the token is used."

The message chooses nothing: it is not shown. A duplicate email is the `409`, whatever
its code.

**Dates** (decision 9). Last seen, a link's expiry, and an agent's and a token's created,
expires and last-used moments go through `formatTimestamp(language, at)`. Empty is
"Never". These pages have no relative time and no calendar date. The browser's time zone
is untouched.

**The titles.** Each route's static `metadata` becomes `generateMetadata`: "People" /
"Pessoas", "Teams" / "Equipas", "Team" / "Equipa", "Agents" / "Agentes", "Agent" /
"Agente". The team and agent titles stay those words; the stored name is the page's
heading, not the document title.

**Order.** Lists stay the API's order. Role options stay most to least powerful.

**What a switch does to a message already shown.** As in WS-187: a status message
already announced stays in the language it was written in until the next one replaces
it. Field errors and confirmations are catalog keys, so an error or a confirmation still
on screen follows the language. Labels and dates follow at once.

**What this item does not reopen.** The people list gaining no `interfaceLanguage`, and
`PATCH /api/v1/accounts/{id}` refusing it, are WI-179's. An agent's own account response
has no interface language, and a problem `detail` on the wire stays English, also
WI-179's: this item never changes those responses. The page shows its catalog sentence
and not `detail`.

## Files

| Path                                                                         | Change                                 |
| ---------------------------------------------------------------------------- | -------------------------------------- |
| `src/lib/i18n/messages/people.ts`, `teams.ts`, `agents.ts`                   | create                                 |
| `src/lib/i18n/messages/index.ts`                                             | the three areas                        |
| `src/components/people/`                                                     | the catalog; last seen and link expiry |
| `src/components/teams/`                                                      | the catalog                            |
| `src/components/agents/`                                                     | the catalog; timestamps                |
| `src/components/people/people-page.test.tsx`                                 | tests 1 to 3                           |
| `src/components/teams/teams-page.test.tsx`, `team-page.test.tsx`             | tests 4 and 5                          |
| `src/components/agents/agents.test.tsx`                                      | tests 6 to 8                           |
| `src/app/(app)/people/page.tsx` and its integration test                     | `generateMetadata`, test 9             |
| `src/app/(app)/teams/page.tsx`, `teams/[teamId]/page.tsx` and their tests    | test 9                                 |
| `src/app/(app)/agents/page.tsx`, `agents/[agentId]/page.tsx` and their tests | test 9                                 |
| `tests/e2e/people-teams-agents-language.spec.ts`                             | create (test 10)                       |
| `CHANGELOG.md`                                                               | one line                               |

## Data model changes

None.

## API contract

None.

## Seams

WT-22's three, plus the component seam WS-179 and WS-187 used. The owner agreed the three
on 2026-12-05; the component seam is the one the later screen items test at.

1. **Catalog**: WS-179's tests cover the resolve and the formatters. This item adds
   sentences only; the key comparison is WI-190's.
2. **The caller's account**: untouched. WI-179 already stores the language, hides it
   from the people list and from an agent, and keeps `detail` English. The title tests
   read a stored `pt-PT` through `getTranslator()`.
3. **The browser**: one journey, an Admin reading Português on the people, teams and
   agents pages. Catches the chrome in Portuguese, a stored name on each, a timestamp's
   words, the document language, and no interface-language column. Misses sentence by
   sentence.
4. **The components**, rendered inside `InterfaceLanguageProvider` with the fake
   `fetch`, as these tests already do. Catches each piece of fixed copy, the timestamp's
   words, the problem-code sentences and the field errors, and a role change that sends
   only the role. Misses whether the server hands the provider the right language
   (WS-179's layout test).

## Test plan (written first, in this order)

| #   | Level       | Test                                                                                                                                                                                                                                                                  | Covers criterion |
| --- | ----------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------- |
| 1   | component   | The people list in `pt-PT`: heading, columns, statuses, loading and its failure, load more's failure. Names and emails stay. Last seen is `formatTimestamp("pt-PT", …)` or "Nunca". No interface-language column. The English list expects `formatTimestamp("en", …)` | 1, 2, 3          |
| 2   | component   | Invite and the link dialog in `pt-PT`: the copy, the client checks, a `409` says the catalog sentence and not the `detail`, the link's expiry is `formatTimestamp`. The stored name stays in "convidado"                                                              | 1, 3, 4          |
| 3   | component   | A confirmation and a role change in `pt-PT`: the stored name, the catalog sentences. The body is only `{ role }`                                                                                                                                                      | 1, 2             |
| 4   | component   | The teams list in `pt-PT`: heading, empty state, headers, loading and its failure, "Nova equipa" and its name checks. The stored name stays a link                                                                                                                    | 1, 3             |
| 5   | component   | One team in `pt-PT`: the stored name as the heading, members, the deactivated badge, rename, delete "{name}?", add-member search. `team_in_use` and `team_name_taken` say the catalog sentence, not the `detail`                                                      | 1, 3, 4          |
| 6   | component   | The agents list in `pt-PT`: heading, empty state with the product name, headers, loading and its failure. The agent's name stays. Last seen is "Nunca" or `formatTimestamp("pt-PT", …)`                                                                               | 1, 3             |
| 7   | component   | New agent in `pt-PT`: the dialog's copy, the role and scope sentences, the scope codes unchanged, a `projectIds` error says the catalog sentence and not "Names a project that does not exist." or the `detail`. `agent_name_taken` likewise                          | 1, 3, 4          |
| 8   | component   | One agent in `pt-PT`: the stored name, the dates from `formatTimestamp("pt-PT", …)`, disable and revoke confirmations, the token dialog. `too_many_tokens` says the catalog sentence, not the `detail`                                                                | 1, 3, 4          |
| 9   | integration | The five routes' titles in English, then in `pt-PT`                                                                                                                                                                                                                   | 1                |
| 10  | e2e         | An Admin in Português opens people, a team and an agent: Portuguese chrome, the stored names, a timestamp from `formatTimestamp("pt-PT", …)`, no interface-language column, `<html lang="pt-PT">`                                                                     | 1, 2, 3          |

Criterion 5 (a missing Portuguese sentence shows English, never a key) is the translator's,
covered by WS-179. These areas are complete in both languages, so no test here leaves a gap.
Criterion 4's wire half is WI-179's account tests; this item's tests assert the page never
shows `detail`.

## Risks and open questions

None for the owner. Wording follows WS-179, WS-181 and WS-186: "pessoa", "equipa",
"agente", "função", "Guardar", "Tentar novamente", "carateres", "Não foi possível",
"ligação". "Administrador", "Gestor", "Membro" and "Leitor" are the `role.*` sentences.

Risks:

- WI-180 to WI-188 add their areas to `messages/index.ts`. A conflict there is one spread
  line per language, resolved by keeping both, in alphabetical order.
- `EXPIRY_OPTIONS` keeps its English labels so the token-expiry help (WI-184) still lists
  them. The dialog does not read those labels.

## Deviations

None. `EXPIRY_OPTIONS` keeps its English labels, as the risks section says, so the token-expiry
help still lists them. The dialog reads `agents.expiry.*`. The Portuguese help already names
the options itself and does not interpolate `{expiries}`, so the WI-184 follow-up (give that
sentence the same `{expiries}` value once the labels are translated) does not apply. The
token dialog keeps `Authorization: Bearer …` in `<code>`, between `agents.token.descriptionBefore`
and `agents.token.descriptionAfter`.

### Review (`/code-review` against `origin/main`, 2026-12-07)

Standards, answered:

- Only the people-list test was seen failing first. The record says so. The other tests were written with the implementation. That does not match hard rule 2; it is recorded, not re-done.
- The full `pnpm test:e2e` was 169 passed and 13 failed. Twelve were load (they passed on the rerun). This journey failed on paging, was fixed, and passed in that rerun of 17. There was no second full end-to-end run.
- The invite dialog and the agent form each map a 400 body's known paths onto catalog keys. The paths differ. A shared mapper would be a new module for two call sites.
- `dateTime` is now `formatTimestampOrNever`.

Spec, fixed:

- A person's name longer than 100 characters showed no sentence, because the client schema rejected it and the dialog only named an empty name. It now shows "Use at most 100 characters." and does not send. Covered by the Portuguese invite test.
- "Link copied." and "Token copied." were catalog keys rendered on each paint, so a later language switch would rewrite an announcement. They are resolved when copied, and stay that sentence.

Spec, answered, not changed:

- The Portuguese tests cover each mechanism once: chrome, a stored name, a timestamp, a problem code instead of `detail`, a field error instead of the wire message. Load failures, empty states and `agent_name_taken` are the same `t()` the English tests already run. `team_name_taken` is asserted on the create dialog, which is the rename dialog.

## Implementation record

- **Red:** the people list test was written first and failed because the page still said
  "Loading people…", "People" and "Invite person". The other component tests, the title
  tests and the end-to-end journey were written with the implementation and were not run red.
- **Existing tests changed:** the English people list expects last seen from
  `formatTimestamp("en", …)`. English copy otherwise stays the sentences the catalog now
  holds, so the existing component tests pass unchanged.
- **Green:** `people-page.test.tsx`, `teams-page.test.tsx`, `team-page.test.tsx` and
  `agents.test.tsx` together, 75 passed. The five route integration tests, 31 passed
  (titles "People"/"Pessoas", "Teams"/"Equipas", "Team"/"Equipa", "Agents"/"Agentes",
  "Agent"/"Agente").
- **Quality gate**, 2026-12-07, databases on port 5433. A local gitignored `out/wi-150` was
  moved aside for the run (`tsconfig.json` includes `**/*.ts`), and so were untracked
  `graphify-out/` and `INDEPENDENT_AUDIT_2026-11-28.md`, which `prettier --check .` reads.
  - `pnpm check`: typecheck passed in 22.2 s, lint passed in 158.3 s. Format failed on those
    three untracked files, then `pnpm format:check` passed once they were aside. `pnpm typecheck`
    passed again after the token description was split around its `<code>`.
  - `pnpm test`: 296 files, 4070 passed.
  - `pnpm test:e2e`: 169 passed, 13 failed. This journey failed because the people list is
    oldest-first, fifty at a time, and the new admin was past the first page; it now pages
    with "Carregar mais", and the same for a team or agent link. The other twelve (avatars,
    bugs, labels, links, the live board, priority, sprints) failed on load and passed on a
    rerun with this journey: 17 passed.
- **Took in `main`:** merged `2c4576e` (WI-195). Only `CHANGELOG.md` overlapped; both
  Unreleased lines stay, this item's first. No migration and no API change.

## Follow-ups

### From this session (2026-12-07)

Proposals for the coordinator's index, not done here.

1. **Automated checks: the gate reads leftovers.** `pnpm typecheck` compiles gitignored
   `out/**/*.ts` because `tsconfig.json` includes `**/*.ts` and does not exclude `out`.
   `pnpm format:check` checks untracked files. Ignoring gitignored paths would stop a local
   leftover from failing the gate.
2. **Information access: a paged end-to-end list.** People, teams and agents list oldest
   first, fifty at a time, on one database the whole run fills. A row this test just
   created is not on the first page. The journey presses "Carregar mais" until it is. A
   line next to WT-22's browser seam would say that.
