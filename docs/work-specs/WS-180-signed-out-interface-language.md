# WS-180 — Sign-in, setup, and the invitation follow the browser

- Status: Done (approved within WT-22 by the implementing session on 2026-12-06; done on
  2026-12-06)
- Work-item: [WI-180](../work-items/WI-180-signed-out-interface-language.md)
- Canonical docs: [0010 interface language](../canonical/0010-interface-language.md)
  (section 5), [WS-179](WS-179-profile-interface-language.md) (the mechanism reused here)

## Approach

WT-22 decision 5 is built here, with decision 7 for the three pages' own copy. Nothing
new is invented beside WS-179's mechanism: the catalog, `getInterfaceLanguage()`,
`getTranslator()`, `InterfaceLanguageProvider` and `useInterfaceLanguage()`.

**The signed-out language** (`src/lib/i18n/signed-out.ts`, no dependency, shared by the
server and the switch).

- `INTERFACE_LANGUAGE_COOKIE = "opanel-interface-language"`.
- `signedOutInterfaceLanguage({ cookie, acceptLanguage })` takes the raw `Cookie` and
  `Accept-Language` headers. When the cookie is present, its value decides: `en` or
  `pt-PT`, and any other value is English (decision 5: "any other cookie value is ignored
  and the page is English"; doc 0010 decision 8). Without the cookie, the browser's
  language is the first range of `Accept-Language` by `q` (ties keep their order, `q=0`
  is not a choice): `pt` or `pt-PT` (any case) is European Portuguese; anything else,
  `pt-BR` and `*` included, is English. Only the first range counts, so a Brazilian
  browser that also lists `pt` is English (WT-22 story 30), and so is a French browser
  that lists `pt` second: the browser's language is French.
- `rememberSignedOutLanguage(language)`, for the client: writes the cookie with
  `path=/`, one year, `SameSite=Lax`, and `Secure` on https, as the sidebar's cookie is
  written today. No server operation (criterion 5); Next's docs allow a server component to
  read a cookie, not to set one, and a Server Function would be a new operation.

**The server.** `getInterfaceLanguage()` (WS-179) keeps the account first: a signed-in
person's stored language wins over the cookie and `Accept-Language` (doc 0010 section 5,
last line). Without a session it returns `signedOutInterfaceLanguage` of the request's
headers, read through `headers()`, as `getSession` reads them. The root layout already
writes it as `<html lang>` and hands it to the provider, so the first response of any
signed-out page is in that language with no flash. Nothing at sign-in, setup or accept
reads the cookie, so it never reaches the account (criterion 4).

**The pages' copy** (decision 7). The visible copy of the three pages moves into client
components that read `useInterfaceLanguage()`, so the switch changes all of it at once,
not after a round trip. The server pages keep their checks (redirects, 404, the setup
guard) and pass keys, not sentences:

- `SignedOutPage` (`src/components/signed-out-page.tsx`): the `<main>` the three pages
  share today, the switch, the `<h1>` and the paragraphs under it, each a catalog key;
  a paragraph may name values shown as `<code>` (the locked setup page's `SETUP_TOKEN`
  and `.env.example`).
- `signInNotice` returns the notice's catalog key instead of its English sentence.
- `SignInForm`, `SetupForm` and `AcceptForm` take every sentence from the catalog. A
  field error is the catalog sentence for that field, never the wire's `message`: setup's
  name ("Use 1 to 100 characters."), email ("Enter a valid email address."), password
  ("Use 12 to 128 characters."), setup token (its existing "The setup token is not
  correct."); accept's password (the same password sentence). The `429` wait sentence is
  a plural on minutes, as on the profile.
- Each page's title comes from `generateMetadata` through `getTranslator()`; `/accept`
  keeps `referrer: "no-referrer"`.

**The switch** (`SignedOutLanguageSwitch`, in `signed-out-page.tsx`). A radio group
labelled "Language" / "Idioma", with the two options named in their own language and
marked with their own `lang`. The names move from the profile into the catalog module as
`INTERFACE_LANGUAGE_NAMES`, so the profile and this switch share them. Choosing one sets
the page's language at once (copy and `<html lang>`, through the provider), writes the
cookie, and calls `router.refresh()` so the title follows. It cannot fail, so there is no
revert.

**Out of this item.** The password's help box (`FieldHelp`) on setup and accept is the
shared field-help catalog of every screen (`src/components/field-help/texts.ts`); no
WT-22 item names it, and translating one field's box would start a second way of doing
it. It stays English here and is a follow-up for the coordinator.

## Files

| Path                                                                                   | Change                                      |
| -------------------------------------------------------------------------------------- | ------------------------------------------- |
| `src/lib/i18n/signed-out.ts`                                                           | create                                      |
| `src/lib/i18n/languages.ts`, `index.ts`                                                | `INTERFACE_LANGUAGE_NAMES`; the re-exports  |
| `src/lib/i18n/messages/signed-out.ts`, `messages/index.ts`                             | create the `signedOut` area; its lines      |
| `src/server/auth/interface-language.ts`                                                | The signed-out branch                       |
| `src/app/layout.integration.test.ts`                                                   | Test 1                                      |
| `src/components/signed-out-page.tsx`, `.test.tsx`                                      | create (test 4)                             |
| `src/components/profile/profile-page.tsx`                                              | Uses `INTERFACE_LANGUAGE_NAMES`             |
| `src/lib/sign-in-notice.ts`, `.test.ts`                                                | Returns a key                               |
| `src/app/sign-in/page.tsx`, `page.integration.test.ts`                                 | `SignedOutPage`, `generateMetadata`; test 2 |
| `src/app/setup/page.tsx`, `page.integration.test.ts`                                   | The same; test 2                            |
| `src/app/accept/page.tsx`, `page.test.tsx`                                             | The same; test 2                            |
| `src/components/sign-in-form.tsx`, `setup-form.tsx`, `accept-form.tsx` and their tests | The catalog copy; test 5                    |
| `src/app/api/v1/setup/route.integration.test.ts`, `auth/sign-in/…`                     | Test 3                                      |
| `tests/e2e/signed-out-language.spec.ts`                                                | create (test 6)                             |
| `CHANGELOG.md`                                                                         | One line                                    |

## Data model changes

None.

## API contract

None. No new operation; the cookie is written by the page and read by the page render.

## Seams

WT-22's three seams, as WS-179 used them.

1. **The root layout** rendered on the server, as WS-179's test 6 does, with the request
   headers given: catches the first response's language from `Accept-Language`, the
   cookie overriding it, a bad cookie read as English, and the account winning over both.
   Misses the page's sentences.
2. **The pages** rendered on the server: catches the titles in both languages and the keys
   the pages hand the shell. Misses the client copy.
3. **The caller's account**: the setup and sign-in routes against PostgreSQL, with the
   cookie sent: catches that the account stays `en`. Misses the page.
4. **The shell and the forms**, rendered with the fake `fetch` and a provider: catches the
   switch changing the copy and the document language at once and writing the cookie, and
   the forms' catalog sentences, field errors and plural in Portuguese.
5. **One browser journey**: catches the first response in the browser's language, the
   switch at once, the next request with no flash, `pt-BR` as English, and sign-in
   leaving the account English. Misses setup, which needs an empty install (seam 1 and 2
   cover its language).

## Test plan (written first, in this order)

| #   | Level       | Test                                                                                                                                                                                                                                                                                                  | Covers criterion |
| --- | ----------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------- |
| 1   | integration | Root layout signed out: `pt`, `pt-PT`, `PT-pt` → `pt-PT`; `en`, `pt-BR`, `fr, pt;q=0.9`, none → `en`; `pt-BR;q=0.5, pt-PT` → `pt-PT`; cookie `pt-PT` over `en`, `en` over `pt`; cookie `fr` with `pt` → `en`; signed in with cookie `pt-PT` → the account's `en`                                      | 1, 3, 4          |
| 2   | integration | Sign-in, setup and accept titles in English and Portuguese; sign-in hands the notice's key, nothing for an unknown notice; the setup and accept pages keep their checks                                                                                                                               | 1, 5             |
| 3   | integration | `POST /api/v1/setup` and `POST /api/v1/auth/sign-in` with the cookie `pt-PT` and `Accept-Language: pt-PT`: the account reads `en`                                                                                                                                                                     | 4                |
| 4   | component   | The switch: "English" and "Português" in their own `lang`; choosing Português changes the heading, the paragraphs and `document.documentElement.lang` at once, writes the cookie, refreshes, sends no request                                                                                         | 2, 5             |
| 5   | component   | In Português: the sign-in form's copy, its `401` and its `429` plural; setup's labels and a field error as the catalog sentence; accept's invalid link and its password error. In English, field errors are the catalog sentences                                                                     | 5                |
| 6   | e2e         | A `pt-PT` browser: sign-in in Portuguese at first response (`lang`, heading, title); switch to English at once; a reload stays English; back to Português and a reload stays; sign in: the app and the profile are English. A `pt-BR` browser gets English; `/accept` in a `pt` browser is Portuguese | 1, 2, 3, 4       |

## Risks and open questions

None for the owner. Risks:

- `/accept` opened while signed in follows the account (doc 0010 section 5, last line);
  the switch there changes the open page and the cookie, and the next request is the
  account's language again. Rare, and by decision.
- Any other signed-out page (Next's default not-found, for example) gets `<html lang>`
  from the cookie or `Accept-Language` while its copy is Next's English. No item of WT-22
  owns those pages; noted as a follow-up.

## Deviations

1. **`signed-out-wait.ts`.** The `429` sentence of sign-in and accept, written twice before,
   is one helper, `waitSentence`, in `src/components/signed-out-wait.ts`, beside the
   components that use it (as `agents/labels.ts` sits beside its components). The Files
   table did not list it.
2. **`sign-in-notice.test.ts`** now reads the notice through the English catalog, since
   `signInNotice` returns a key; the sentences it expects are unchanged.

3. **The provider writes `<html lang>` in a layout effect** (`interface-language.tsx`,
   WS-179's code). CI on PR #201 (run 47667057941) failed `InterfaceLanguageFollower`
   "takes up a language changed in another tab…": `expected 'en' to be 'pt-PT'` on the
   document language, right after the Portuguese heading was found. The follower worked;
   the provider wrote the language in a passive `useEffect`, which React runs in a later
   task when the update comes from a promise (the follower's `GET /api/v1/me`), so for
   that moment the copy was Portuguese and the document English (doc 0010 decision 10).
   It passed locally and in the whole ui project; the branch's extra test files changed
   CI's timing. A new test, "writes the document language in the same commit as the
   copy", reads the language from a `MutationObserver` on the heading and failed every
   time (`Perfil en`); with `useLayoutEffect` it passes, and the existing assertion is
   unchanged. Same behaviour, now without the window.

### Review (`/code-review` against `origin/main`, 2026-12-06)

Standards. Fixed: setup's `isField` reads the field list from `FIELD_ERRORS`, so the four
names are written once; the `CHANGELOG.md` line is added. Answered, not changed:

- **Hard rule 4 (Zod at the boundary)** for the `Cookie` and `Accept-Language` headers.
  Neither header is a shape to parse into a value: the cookie's one value and the browser's
  first range are each read and then held to the two languages by `readInterfaceLanguage`
  (or a comparison to `pt`/`pt-PT`), so nothing outside the two values passes. That is
  WS-179's rule for the stored column, and `src/lib/i18n` stays free of Zod as WS-179 left
  it. A Zod enum would repeat `INTERFACE_LANGUAGES` without refusing more.
- **No unit test beside `signed-out.ts`.** WT-22's testing decisions ask for behaviour
  through a public interface and not for the internals of cookie parsing; test 1 drives
  every case through the root layout.
- **`waitSentence` and the profile's `waitMessage` share a shape**, and two sentences repeat
  across the `profile` and `signedOut` areas. Each area owns its sentences (WS-179), so one
  area's wording can change without the other; merging them is a catalog-wide choice for
  WI-190, not this item.
- **`rememberSignedOutLanguage` beside the server's reader** in one module: the cookie's
  name and its two values are one rule, read on one side and written on the other.
- **`next/headers` `cookies()`** is not used: the pages' existing tests mock `headers()`
  only, and the session is read the same way.
- **`sentence()` wraps every occurrence of a code value.** The only values are
  `SETUP_TOKEN` and `.env.example`, which do not appear elsewhere in the sentence.
- **`INTERFACE_LANGUAGE_NAMES` in `languages.ts`**: one name list for the profile and the
  signed-out switch, so a third language cannot be named in one and not the other. Each
  shared file gains one export.

Spec. Fixed: test 5 checks the Portuguese plural (`9 minutos`) beside the singular; test 6
checks `<html lang>` after the Portuguese reload and opens `/accept` in a `pt` browser, not
`pt-PT`. Answered: the follow-ups and deviations are now written.

## Implementation record

- **Reproduced first:** nothing was broken; the item adds behaviour.
- **Red:** `edb4020`: 19 tests failing in 8 files, and `signed-out-page.test.tsx` failing
  on the missing module. Test 3's two route tests passed from the start, as expected: they
  guard that nothing reads the cookie, which was already true. The e2e journey (test 6)
  was not run red.
- **Existing tests changed:** `sign-in/page.integration.test.ts` "shows the notice…" reads
  the `notice` key handed to the shell, not rendered text (the text is now client-side);
  `setup/page.integration.test.ts` "shows no form and explains SETUP_TOKEN…" reads the
  shell's `lines`, and the file mocks `next/headers` for `generateMetadata`;
  `accept/page.test.tsx` reads `referrer` from `generateMetadata`;
  `setup-form.test.tsx` "shows the server's field errors…" and `accept-form.test.tsx` the
  same now expect the page's sentence, not the wire's (WT-22 decision 7);
  `sign-in-notice.test.ts` (deviation 2).
- **Quality gate**, on `f6fa9eb` (`main` at `3ba9c1d`, nothing to take in), 2026-12-06:
  `pnpm check` passed (an earlier run on `05fa98a` failed `format:check` on this spec's
  table only). `pnpm test`: first run 28 failed in 11 files, all timeouts and two deadlocks
  in task, sprint and bug-report services this item does not touch, while the other
  sessions were testing; two of those files passed alone (83 tests). Second run: 3810
  passed, 1 failed (`docs-index.test.ts`, the 5 s timeout of WS-179's follow-up), which
  passed alone in 0.3 s. `pnpm test:e2e`: first run on `9892637`, 166 passed and 7 failed
  (accessibility and links-flow, elements not found in 5 s under load; the new journey
  passed); second run on `f6fa9eb`, 173 passed.
- **With `main` taken in** (merge of `65f3cd1`: WI-176's scripts and the WT-23 docs; one
  conflict, the `CHANGELOG.md` lines, both kept), 2026-12-06: `pnpm check` passed.
  `pnpm test`: 3803 passed, 20 failed in 6 files, 17 of them 5 s timeouts under the other
  sessions' load (setup-form's typing tests among them); the 6 files then passed alone
  (324 tests). `pnpm test:e2e`: 172 passed, 1 failed (`live-board.spec.ts`, the archive
  message not yet shown); `live-board.spec.ts` and this item's journey then passed alone
  (13 tests).
- **After the CI failure (deviation 3):** red at `34678ea` (the new test, `Perfil en`);
  green with the fix; `interface-language.test.tsx` 7 passed, the ui project 898 passed,
  `pnpm check` passed, 2026-12-06. No end-to-end change: the journeys already wait for
  `lang`.

## Follow-ups

- **The password's help box** (`FieldHelp`, `src/components/field-help/texts.ts`) on setup
  and accept stays English. It is the shared help catalog of every screen and no WT-22
  item names it; one item should move all field help to the catalog at once (WI-190, or
  a new item). Only read.
- **Other signed-out pages** (Next's default not-found, for example) get `<html lang>` from
  the cookie or `Accept-Language` while their copy is Next's English, against doc 0010
  decision 10. No WT-22 item owns them. Only read.

### From the retro (2026-12-06)

In order of severity. Each is a proposal for the coordinator's index, not done here.

1. **Automated checks: the integration suite under parallel sessions.** With four
   worktrees testing at once, a full `pnpm test` timed out in 28 tests (and hit two
   deadlocks while deleting test rows), and the e2e run lost 7 tests to 5 s waits. One
   gate took three runs. A per-machine lock for `pnpm test`, like the one e2e already
   follows by ports, or longer timeouts for the integration project, would spare the
   reruns.
2. **Navigation: Python on Windows writes CRLF.** Edits through a Python script in text
   mode left CRLF in the working copy (Git normalised it on commit). One line in
   CONTRIBUTING, "write with `newline=''`", or a `.editorconfig` check, saves the cleanup.
3. **Navigation: how a translated sentence carries markup.** The catalog gives strings
   only; the locked setup sentence needed `<code>` around two values, done here by
   `SignedOutPage`'s `codes`. If later items meet the same need (links, emphasis), WS-179's
   "What later items reuse" should name one way.
