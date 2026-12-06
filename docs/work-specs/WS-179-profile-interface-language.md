# WS-179 — The profile speaks the interface language

- Status: Done (approved within WT-22 by the implementing session on 2026-12-06; done on
  2026-12-06)
- Work-item: [WI-179](../work-items/WI-179-profile-interface-language.md)
- Canonical docs: [0010 interface language](../canonical/0010-interface-language.md),
  [0004 API conventions](../canonical/0004-api-conventions.md)

## Approach

WT-22's decisions 1 to 4 and 6 are built here; decisions 5, 7 and 8 are the later items'.
This spec decides only how. Everything below is what WI-180 to WI-189 reuse; section
"What later items reuse" lists it in one place.

**The column.** `accounts.interface_language`, `text`, default `'en'`, nullable. A check
`accounts_interface_language_check` holds a person to `en` or `pt-PT` and an agent to
null (decision 1). With the default, setup, invitations and Better Auth create a person as
`en` without naming the column, and sign-in never reads or writes it. The two places that
insert an agent (`createAgent`, and the test helpers that write agents directly) name it
as null. The migration adds the column, which fills every existing row with `en`, sets it
to null on agents, then adds the check.

**The operation.** `PATCH /api/v1/me` takes `name`, `interfaceLanguage`, or both; an empty
body is a `400`. `GET` and `PATCH` return `interfaceLanguage` for a person only
(`HumanMe`). `AgentMe`, `AccountSummary` (sign-in, setup, accept) and `ManagedAccount`
(the people list, an Admin's change) do not gain it, and `PATCH /api/v1/accounts/{id}`
keeps its strict body, so an Admin's `interfaceLanguage` is an unknown field. The service
`renameSelf` becomes `updateSelf(actor, { name?, interfaceLanguage? })`: one locked
transaction, `account.name_changed` as today, and the new action
`account.interface_language_changed` with `data: { from, to }`, only when the value
changes.

**The catalog** (`src/lib/i18n/`, decision 6). No dependency.

- `languages.ts`: `INTERFACE_LANGUAGES = ["en", "pt-PT"]`, the type `InterfaceLanguage`,
  and `readInterfaceLanguage(value: unknown)`, which turns anything else into `en`.
- `translator.ts`: `createTranslator({ en, "pt-PT" })` returns
  `translate(language, key, values?)`. A message is a string with named places (`{name}`)
  or a plural, an object of `Intl.PluralRules` categories with `other` required and the
  count in `{count}`. The category comes from `Intl.PluralRules(language)` on
  `values.count`; a missing category is `other`. A missing Portuguese message resolves to
  the English one; the key is typed from the English catalog, so a key the English
  catalog lacks does not compile. Values are strings or numbers; a date goes in already
  formatted, by `format.ts`, in the same language.
- `messages/<area>.ts`: one module per screen area, `{ en: {...}, "pt-PT": {...} }`, the
  English source beside its Portuguese, keys prefixed with the area (`profile.title`).
  `messages/index.ts` joins the areas into the two catalogs. This item adds `profile`
  only. A later item adds its own area file and one line in the index, so parallel
  branches touch one shared line, not one shared file of sentences.
- `index.ts`: the app's `translate`, `MessageKey`, and the re-exports.
- `format.ts`: `formatCalendarDate(language, "YYYY-MM-DD")` (medium date, written in UTC,
  so the day never moves: the rule of `formatDueDate`), `formatTimestamp(language, at)`
  (numeric date and time in the browser's zone: what `toLocaleString()` shows today,
  with the language fixed), and `formatRelativeTime(language, at, now)` (the rule of
  `relativeTime` in `activity-text.tsx`: "just now" under a minute, minutes, hours, days,
  the calendar date past 30 days). The callers stay on their own code until their item
  moves them.

**The server's language.** `src/server/auth/interface-language.ts` has
`getInterfaceLanguage()`, cached per request: the signed-in person's stored language read
through `readInterfaceLanguage`, else `en`. WI-180 extends the signed-out branch with the
cookie and `Accept-Language`. `getTranslator()` returns `{ language, t }` for a server
component or `generateMetadata`.

**First paint and the document language** (decision 3). The root layout reads
`getInterfaceLanguage()`, writes it as `<html lang>`, and hands it to
`InterfaceLanguageProvider`.

**The page's language** (`src/components/interface-language.tsx`, a client module).
`InterfaceLanguageProvider` holds the language the page shows, starting from the server's
and following it when a refresh brings a new one; it writes `document.documentElement.lang`
whenever it changes. `useInterfaceLanguage()` returns `{ language, t, setLanguage }`, with
`t` bound to that language. With no provider it is English, so every component test that
asserts English today keeps doing so unchanged.

**The switch** (decision 4). The profile gains a section "Interface language" with a
radio group whose two options read "English" and "Português" in both languages. Choosing
one sets the page's language at once, sends `PATCH /api/v1/me` with only
`interfaceLanguage`, and on success calls `router.refresh()` so the server components and
the title follow. On failure it sets the previous language back and says so in that
language. The radios are disabled while the save is in flight.

**Another tab** (decision 4). `InterfaceLanguageFollower`, rendered once by the `(app)`
layout, listens for `visibilitychange`. When the tab becomes visible it calls
`GET /api/v1/me` through the contract client; when the stored language differs from the
page's, it sets it and refreshes. Nothing is broadcast and live sync is untouched, so
another person's page never hears of it.

**The profile's own copy** (decision 7, for the one screen this item owns). Every fixed
sentence of the profile comes from the `profile` area, and the page's title from
`generateMetadata`. A field error is the catalog sentence for that field, never the
wire's `message`: the name's length; the current password (empty, or not the current
one); the new password's length. A `429` is the wait sentence, a plural on minutes. Any
other failure is the generic sentence, as today. The English sentences keep today's
wording wherever today's wording is the page's own; the name's field error, which today
echoes the wire, becomes "Use 1 to 100 characters."

Every other screen keeps its English copy. The account menu still says "Profile" in
English (WI-181).

## What later items reuse

- `useInterfaceLanguage()` in a client component; `getTranslator()` in a server component
  or `generateMetadata`. Neither takes a language argument.
- A new area file under `src/lib/i18n/messages/`, with both languages, and its line in
  `messages/index.ts`.
- `formatCalendarDate`, `formatTimestamp` and `formatRelativeTime`, from `@/lib/i18n`.
- `getInterfaceLanguage()`, whose signed-out branch WI-180 extends.
- The key comparison of the two catalogs is WI-190's acceptance criterion; this item's
  `profile` area is complete in both languages already.

## Files

| Path                                                       | Change                                                        |
| ---------------------------------------------------------- | ------------------------------------------------------------- |
| `src/server/db/schema/accounts.ts`                         | The column and its check                                      |
| `src/server/db/migrations/0030_*.sql` and `meta/`          | Generated, with the agents' `update` between column and check |
| `src/lib/i18n/languages.ts`                                | create                                                        |
| `src/lib/i18n/translator.ts`, `translator.test.ts`         | create (test 1)                                               |
| `src/lib/i18n/format.ts`, `format.test.ts`                 | create (test 2)                                               |
| `src/lib/i18n/messages/profile.ts`, `messages/index.ts`    | create                                                        |
| `src/lib/i18n/index.ts`                                    | create                                                        |
| `src/lib/i18n/translate.ts`, `messages/time.ts`            | create (see deviations)                                       |
| `src/lib/schemas/interface-language.ts`                    | create: the Zod enum `InterfaceLanguage`                      |
| `src/lib/schemas/auth.ts`                                  | `HumanMe` and `UpdateMeRequest` gain the field                |
| `src/lib/schemas/audit.ts`                                 | `account.interface_language_changed`                          |
| `src/server/services/profile.ts`                           | `renameSelf` becomes `updateSelf`                             |
| `src/server/services/agents.ts`                            | An agent is inserted with no language                         |
| `src/server/auth/testing.ts`, `tests/e2e/seed.ts`          | Agents inserted with no language                              |
| `src/app/api/v1/me/route.ts`                               | The field in, the field out                                   |
| `src/server/auth/interface-language.ts`                    | create                                                        |
| `src/app/layout.tsx`, `src/app/layout.integration.test.ts` | `lang` and the provider; test 6                               |
| `src/app/(app)/layout.tsx`                                 | The follower                                                  |
| `src/app/(app)/profile/page.tsx`                           | `generateMetadata`                                            |
| `src/components/interface-language.tsx`, `.test.tsx`       | create (test 8)                                               |
| `src/components/profile/profile-page.tsx`, `.test.tsx`     | The switch and the catalog copy (test 7)                      |
| `tests/e2e/interface-language.spec.ts`                     | create (test 9)                                               |
| `docs/openapi.json` (generated)                            | `pnpm openapi:generate`                                       |
| `CHANGELOG.md`                                             | One line                                                      |

The integration tests of tests 3 to 5 go in the existing files of the service and the
routes.

## Data model changes

Migration `0030_interface_language`: `accounts.interface_language text default 'en'`;
`update accounts set interface_language = null where kind = 'agent'`; check
`accounts_interface_language_check`:
`(kind = 'human' and interface_language is not null and interface_language in ('en',
'pt-PT')) or (kind = 'agent' and interface_language is null)`. No index. The `update` is
written by hand between the two generated statements: a regenerated migration (`AGENTS.md`
section 8) must keep it.

## API contract

- `InterfaceLanguage`: `"en" | "pt-PT"`.
- `HumanMe` gains `interfaceLanguage` (required). `AgentMe` does not.
- `UpdateMeRequest`: `name` and `interfaceLanguage`, each optional, at least one;
  `400 invalid_request` otherwise, with a field error on `interfaceLanguage` for any
  other value. `PATCH /api/v1/me` keeps `session` access, its `200` `HumanMe`, its `403`.
  Its summary becomes "Change one's own name or interface language".
- Additive only: no new endpoint, no new version.

## Seams

The three the owner agreed for WT-22, plus the two client pieces this item adds.

1. **Catalog**: `translate` through `createTranslator`, and the three formatters. Catches
   the fallback, placeholders, plurals, `en` and `pt-PT` formatting, the unknown language,
   the due date's day. Misses whether a screen calls them.
2. **The caller's account**: `updateSelf`, `GET`/`PATCH /api/v1/me`, the people list and
   `PATCH /api/v1/accounts/{id}`, against PostgreSQL. Catches storage, the two values, the
   default, who sees it, the audit row and its absence. Misses the page.
3. **The browser**: one journey. Catches the switch changing the open page and
   `<html lang>`, the account winning on the next request, another tab following, another
   person's page staying English. Misses sentence by sentence and the audit row.
4. **The page's language** (`InterfaceLanguageProvider`, `useInterfaceLanguage`, the
   follower) and **the profile**, rendered with the fake `fetch`. Catches the revert on
   failure, which the browser journey cannot provoke, and the follower's refresh only on a
   change.
5. **The root layout**, rendered on the server as the profile route's test does. Catches
   `lang` from the account and `en` without a session.

## Test plan (written first, in this order)

| #   | Level       | Test                                                                                                                                                                                                                                           | Covers criterion |
| --- | ----------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------- |
| 1   | unit        | `translate`: English source; Portuguese; missing Portuguese is English, never the key; unknown language is English; a name, a number, a date in one sentence; plural in both                                                                   | 7                |
| 2   | unit        | Formatters: calendar date, timestamp, relative time for `en` and `pt-PT`, expected with the same `Intl` call; the due date's day in a far time zone; unknown is `en`                                                                           | 7                |
| 3   | integration | `updateSelf`: sets each language, audits `from`/`to` with the caller as actor, no row on the same value, name and language together, a new account reads `en`; the check refuses an agent with a language and a person with `fr`               | 1, 3, 4          |
| 4   | integration | `/api/v1/me`: `GET` gives a person `interfaceLanguage: "en"`, an agent nothing (existing exact body); `PATCH` language alone, both together, name alone; `pt-BR` and `{}` are `400` with nothing stored                                        | 1, 2, 3          |
| 5   | integration | The people list has no `interfaceLanguage`; an Admin's `PATCH /api/v1/accounts/{id}` with it is `400` and stores nothing                                                                                                                       | 2                |
| 6   | integration | The root layout's `lang` is the account's language, and `en` without a session                                                                                                                                                                 | 5                |
| 7   | component   | The profile: both options named in their own language; choosing Português changes the copy and `document.documentElement.lang` and sends only the language; a failed save goes back to English and says so; field errors are catalog sentences | 5, 8             |
| 8   | component   | The follower: on becoming visible it adopts a changed language and refreshes, and does nothing when the language is the same                                                                                                                   | 6                |
| 9   | e2e         | A Member switches to Português on the profile: the page and `<html lang>` follow, a reload stays Portuguese, a second tab follows when visible, another person's page stays English; back to English                                           | 5, 6, 8          |

## Risks and open questions

None for the owner. Risks:

- A refresh re-renders the root layout; a client cache of another route could show the
  old language until it is fetched again. Next 16's client cache keeps no dynamic page
  (every page here is dynamic), so a navigation fetches the new language.
- The follower calls `GET /api/v1/me` each time a tab becomes visible. That is one cheap
  read per focus, and only in the signed-in shell.

## Deviations

1. **The check names `is not null`.** As first written, a person's null passed it: in
   SQL, `null in (...)` is null, and a check that is null passes. Test 3 caught it. The
   check now says `interface_language is not null` for a person.
2. **A `time` area.** `formatRelativeTime` writes "just now", a sentence, so the catalog
   has a second area, `messages/time.ts` (`time.justNow`), beside `profile`.
3. **`translate.ts`.** The app's `translate`, the bound type `T` and `translatorFor` live
   in their own module, because `format.ts` needs `translate` and `index.ts` re-exports
   `format.ts`. `index.ts` stays the one import path. It also exports
   `isInterfaceLanguage` and `DEFAULT_INTERFACE_LANGUAGE`.
4. **The current password's two sentences** are chosen by whether the field was empty
   when sent: the server's field error says only that the path failed, and its `message`
   is not shown (WT-22 decision 7).
5. **Existing tests that write an agent directly** now give it no language, as the check
   requires: `accounts`, `agents` and `triage` schema tests, `account-management`,
   `people`, `setup` and `teams` service tests, and `PATCH /api/v1/accounts/{id}`.

### Review (`/code-review` against `origin/main`, 2026-12-06)

Standards: no breach of a documented rule. Fixed: the binding of `translate` to a
language was written twice (provider and server); it is now `translatorFor`. The profile's
language names are a `Record<InterfaceLanguage, string>`, so a third language does not
compile without its name. The provider's `seen` is `lastFromServer`. The far-time-zone
test reads the zone through `vi.stubEnv` (ESLint bans `process.env`). Answered, not
changed:

- The language list also lives in the check and the migration. A third language is a new
  canonical doc and a migration anyway (doc 0010 section 10); a check built from the
  array would still need that migration.
- The formatters and `translate` take `string`, not `InterfaceLanguage`: an unknown value
  reads as English by decision (doc 0010 decision 8), so the reader stays where that
  rule is.
- The column stays `text` without `$type`: the schema test writes `fr` to prove the
  check, and `readInterfaceLanguage` at the edges is the same rule as above.
- `createTranslator` is generic so that its test can show a missing Portuguese sentence,
  which the app's complete catalog cannot.

Spec: every criterion and test in the plan is present. Answered:

- "The time-zone test passes whatever the zone": it does not. With `timeZone: "UTC"`
  removed from `formatCalendarDate`, the `Pacific/Pago_Pago` case fails (`Nov 30, 2026`);
  run on 2026-12-06.
- "`is not null` is redundant": it is not; see deviation 1.
- The revert goes back to the language the page showed before the choice, which is the
  account's unless another tab changed it in the meantime; that tab's change then
  reaches this page at its next `visibilitychange`.
- Deviations 2 and 3 were not yet written down; they are now.

## Implementation record

- **Reproduced first:** nothing was broken; the item adds behaviour.
- **Red:** `3079afb` (19 account tests failing: no column, no `updateSelf`). The catalog
  tests failed on missing modules before `5b9f944`, which carries the code with them. The
  component tests (tests 7 and 8) were written before the code and run red against the
  old profile and a stub provider: 11 failed. The e2e journey (test 9) was not run red.
- **Existing tests changed:** deviation 5; `profile-page.test.tsx` "shows the field error
  of a 400" now expects the page's sentence, not the wire's (WT-22 decision 7), and the
  wrong-current-password test sends a different wire `message`; `ME` fixtures in the
  profile, `auth.test.ts`, `mcp/src/start.test.ts` and `mcp/src/tools.test.ts` gain
  `interfaceLanguage` (`HumanMe` is strict); `audit.test.ts` counts 47 actions;
  `project-access.integration.test.ts` names `profile.updateSelf`.
- **Quality gate**, on `30cd842` (`main` at `3fe9a2d`, nothing to take in), 2026-12-06:
  `pnpm check` passed. `pnpm test` first run: 3754 passed, 1 failed
  (`rate-limit.integration.test.ts`, `retryAfterSeconds` 901 > 900, untouched code; it
  passed 3 times alone). Second run: 3754 passed, 1 failed (`docs-index.test.ts`, 5 s
  timeout under load; it passed alone in 4.3 s). Third run: 3755 passed. `pnpm test:e2e`:
  170 passed. Earlier, on `ebe9c04`, the new journey and `profile.spec.ts` passed alone.

## Follow-ups

- `rate-limit.integration.test.ts` "allows up to max, then refuses…" can see a
  `retryAfterSeconds` of 901 for a 900 s window (rounding up across a second boundary),
  and `docs-index.test.ts` "lists every doc once…" runs near its 5 s timeout. Each failed
  once under load in this item's gate runs and passed alone. Run, not fixed.

- The language list sits in `INTERFACE_LANGUAGES`, the check and the migration. A third
  language (a new canonical doc) changes all three. Only read.
- The follower listens for `visibilitychange`, not `focus`: two windows side by side, both
  visible, do not follow until one is hidden and shown. Only read; WT-22 decision 4 names
  visibility.

### From `/retro` (2026-12-06)

In order of severity. Each is a proposal for the coordinator's index, not done here.

1. **Automated check: a check constraint with `in (...)` lets a null through.** Deviation
   1 cost a red run. A schema test that reads every `check(...)` in
   `src/server/db/schema/` and fails when a column named in an `in (...)` list is
   nullable and the same check does not say `is not null` would catch it before a test
   has to.
2. **Navigation: regenerating an unapplied migration.** After `pnpm db:generate` is run
   again for a migration the worktree's test database already applied, the integration
   run fails with "column already exists" until `pnpm test:db:drop`. One line in
   CONTRIBUTING "Database roles and migrations" saves the diagnosis.
3. **Navigation: `pnpm db:generate` in a worktree** needs `DATABASE_URL`,
   `BETTER_AUTH_SECRET` and `APP_URL` in the shell (it validates the whole app
   environment and the worktree has no `.env`), found one variable per failed run. Say so
   next to the command in CONTRIBUTING, or let `drizzle.config.ts` read only
   `DATABASE_URL`.
4. **Automated checks: two load-timing flakes** (the follow-up above). Each one fails one
   full run in a few on a busy machine, and the gate needs a rerun.
5. **Tool economy:** `pnpm check` took over 7 minutes and `pnpm test` about 10 while
   another worktree was testing. Nothing to change in the repo; a session should start
   them in the background from the start.
