# WS-202 — The last English left in a Portuguese interface

- Status: Done (approved by the owner on 2026-12-09, with WI-202 and questions 1 and 2 as recommended: the drafted Portuguese, the shadcn components changed; done on 2026-12-09)
- Work-item: [WI-202](../work-items/WI-202-interface-language-gaps.md)
- Canonical docs: [0010](../canonical/0010-interface-language.md); work-track
  [WT-22](../work-tracks/WT-22-interface-language.md); work-specs
  [WS-179](WS-179-profile-interface-language.md) ("What later items reuse"),
  [WS-180](WS-180-signed-out-interface-language.md), [WS-181](WS-181-shell-and-home-language.md)

## Approach

### 1. What is still English, read on `main` on 2026-12-09

| Where                                                             | What                                                                                          | Seen by                           |
| ----------------------------------------------------------------- | --------------------------------------------------------------------------------------------- | --------------------------------- |
| `src/components/ui/sidebar.tsx` (`SidebarTrigger`, `SidebarRail`) | "Toggle sidebar": hidden text, `aria-label`, `title` (a tooltip)                              | everyone, on every signed-in page |
| `src/components/ui/dialog.tsx`, `ui/sheet.tsx`                    | the close button's hidden text "Close"                                                        | screen readers, every dialog      |
| `src/components/task/task-meta.tsx` (`formatPoints`)              | `String(points)`: "0.5" on the board card and the task list, where the task page writes "0,5" | everyone                          |
| no `not-found.tsx` under `src/app`                                | Next's default "404 / This page could not be found."                                          | anyone on a wrong address         |
| no `error.tsx` under `src/app`                                    | Next's default "Application error" page                                                       | anyone, when a page throws        |

Checked and **not** gaps any more (the WT-22 follow-ups under "Follow-ups" in
`docs/README.md`): the sprints section's sentences now resolve catalog keys
(`src/components/sprints/messages.ts`, WI-188); the field help's English `either(…)` is
only the English token-expiry sentence, which the Portuguese names itself
(`field-help/texts.ts`); the mobile sidebar's title and description already come from
`shell.sidebar.*`. The index commit that follows this item marks those follow-ups
answered.

### 2. The words, in the catalog

New keys in `src/lib/i18n/messages/shell.ts`, English and European Portuguese:

| Key                    | English                       | Português                               |
| ---------------------- | ----------------------------- | --------------------------------------- |
| `shell.sidebar.toggle` | Toggle sidebar                | Mostrar ou ocultar a barra lateral      |
| `shell.close`          | Close                         | Fechar                                  |
| `shell.notFound.title` | Page not found                | Página não encontrada                   |
| `shell.notFound.text`  | This address leads nowhere. … | Este endereço não leva a lado nenhum. … |
| `shell.notFound.home`  | Go to the home page           | Ir para a página inicial                |
| `shell.error.title`    | Something went wrong          | Algo correu mal                         |
| `shell.error.retry`    | Try again                     | Tentar novamente                        |

The Portuguese sentences are drafts for the owner's review with the work-spec, in the
terms doc 0010 and the WT-22 retros settled ("Tentar novamente").

### 3. The shadcn components read the language

`Sidebar`'s trigger and rail, `DialogContent` and `SheetContent` call
`useInterfaceLanguage()` for their words. Its context defaults to English with no
provider (`src/components/interface-language.tsx`), so a component test without the
provider still reads English, and the root layout provides it on every page, signed in or
out. The components stay owned by this repo (AGENTS.md section 3, `components/ui`); a
comment on each change names WS-202, so an upstream update keeps it.

### 4. Numbers

`formatPoints(points)` becomes `formatPoints(language, points)`, with
`new Intl.NumberFormat(language).format(points)`, as the task page and the activity
already do; its two callers (`board/task-card.tsx`, `task-list/task-list-table.tsx`) pass
the interface language. The card's spoken name (`storyPointsName`) already goes through
the catalog.

### 5. The not-found and error pages

- `src/app/not-found.tsx`, a server component: the title and sentence from
  `getTranslator()` (the signed-in person's language, or the browser's when signed out,
  doc 0010 decision 10) and a link home. `notFound()` calls inside the app (the project
  layout, the settings page) render it too. It sets the document title.
- `src/app/error.tsx`, a client component (Next requires it): the title and a "Try again"
  button that calls `reset()`, in `useInterfaceLanguage()`'s language. `global-error.tsx`
  (the root layout itself failing) is out of scope: it has no layout to read the language
  from.

Hard rule 13: the implementation reads `node_modules/next/dist/docs/` for `not-found.tsx`
and `error.tsx` in the installed Next version before writing them.

## Files

| Path                                                                                         | Change                                     |
| -------------------------------------------------------------------------------------------- | ------------------------------------------ |
| `src/lib/i18n/messages/shell.ts`                                                             | modify: the keys of section 2              |
| `src/components/ui/sidebar.tsx`                                                              | modify: trigger and rail read the catalog  |
| `src/components/ui/dialog.tsx`, `src/components/ui/sheet.tsx`                                | modify: the close button reads the catalog |
| `src/components/task/task-meta.tsx`, its test                                                | modify: `formatPoints(language, points)`   |
| `src/components/board/task-card.tsx`                                                         | modify: passes the language                |
| `src/components/task-list/task-list-table.tsx`                                               | modify: passes the language                |
| `src/app/not-found.tsx`, `src/app/error.tsx`                                                 | create                                     |
| tests beside each (unit), `tests/e2e/shell-language.spec.ts` or the nearest language journey | create / modify                            |

## Data model changes

None.

## API contract

None.

## Seams

- **Components with the language provider** (unit): each word in English and in
  Portuguese. Catches a missing key or a component that does not read the language.
- **The catalog comparison** (WI-190's test): every new English key has a Portuguese one.
- **e2e**: a Portuguese person on a real page sees the sidebar toggle's tooltip, a "0,5"
  card and a Portuguese not-found page. Catches the root layout's provider and Next's
  routing of `not-found.tsx`.

## Test plan (written first, in this order)

| #   | Level | Test                                                                                                                                              | Covers criterion |
| --- | ----- | ------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------- |
| 1   | unit  | the sidebar trigger and rail are named "Mostrar ou ocultar a barra lateral" in Portuguese, English without a provider                             | 1                |
| 2   | unit  | a dialog's and a sheet's close button is named "Fechar" in Portuguese                                                                             | 1                |
| 3   | unit  | `formatPoints("pt-PT", 0.5)` is "0,5" and `formatPoints("en", 0.5)` "0.5"; a card and a list row show "0,5"                                       | 2                |
| 4   | unit  | the error page shows its title and "Tentar novamente" in Portuguese, and the button calls `reset`                                                 | 3                |
| 5   | e2e   | signed in in Portuguese, a wrong address shows "Página não encontrada" with `<html lang="pt-PT">`; signed out with a Portuguese browser, the same | 3                |
| 6   | e2e   | a Portuguese person sees "0,5" on a board card and the sidebar toggle's Portuguese tooltip                                                        | 1, 2             |

## Risks and open questions

1. **The Portuguese wording** of section 2. Recommend the drafts there; the owner
   corrects any before approval.
2. **Changing the shadcn components** rather than passing the words in from callers.
   Recommend it (section 3): every dialog gets it at once, and the default keeps English.
   Alternative: a `closeLabel` prop on each, passed by every caller, which leaves English
   wherever a caller forgets.
3. Risk: a text no test reads stays English. The e2e and the unit tests cover the ones
   named here; a sweep of `src/components` for literal English in JSX (`sr-only`,
   `aria-label`, `title`, `placeholder`) found only these on 2026-12-09.

## Deviations

1. **`retry`, not `reset`** (section 5, test 4). Next 16.4's `error.js` reference
   (`node_modules/next/dist/docs/01-app/03-api-reference/03-file-conventions/error.md`) gives
   the error component a `retry()` that fetches and renders the segment again, and
   recommends it over `reset()`, which only renders again. "Try again" after a server error
   needs the fetch, so the button calls `retry`; the test checks that.
2. **`shell.sidebar.toggle` already existed** (section 2): `app-sidebar.tsx` passed it as the
   trigger's `aria-label` since WI-181. The components now read it themselves; the key is
   unchanged.
3. **The not-found sentence, completed.** Section 2 drafted only its first sentence ("…").
   The second reads "Check it, or start again from the home page." / "Verifique-o ou
   recomece a partir da página inicial."
4. **`task-card.tsx`** also takes `language` from `useInterfaceLanguage()`, beside `t`, for
   the `formatPoints` call: one more changed line in a file WI-200 also edits.
5. **A not-found unit test** (`src/app/not-found.test.tsx`) beside the e2e: the page and its
   title in both languages, with `getTranslator` mocked, as the projects pages' title test
   does.
6. **No tooltip on a real page** (test 6). The app's shell renders `SidebarTrigger` (named
   in Portuguese by `aria-label` since WI-181, with an English hidden span under it) and no
   `SidebarRail`, whose `title` is the only tooltip. The e2e checks the trigger's name and
   its hidden text, and that no "Toggle sidebar" is left on the page; the rail's name and
   tooltip are test 1's.
7. **The not-found title, twice.** `generateMetadata` titles the page of an address no
   route matches, but a `notFound()` inside the app (the project layout, for a segment
   that is not a project key) keeps that segment's metadata ("Symdeck"): the e2e showed it.
   The page also renders a React `<title>`, which wins in both cases. Test 5 checks both
   addresses, with a 404 status. A valid key the API does not know is not a not-found
   page: the project frame reports it, as before.

## Implementation record

- **Red:** before `3e8ef29`, in the working tree (red and green share that commit): tests 1
  to 4 run, 6 failing for the right reason (no Portuguese name, `formatPoints` taking no
  language, "0.5" in a Portuguese card and row) and the two page tests failing on the
  missing `error.tsx` and `not-found.tsx`. The e2e journey (tests 5 and 6) was written after
  the green commit; its first runs failed on what deviations 6 and 7 record, and on a test
  address that was not a not-found page (a valid unknown project key).
- **Existing tests changed:** one. `tests/e2e/projects.spec.ts` (a Viewer on the settings
  page) looked for Next's default heading "This page could not be found."; it now looks
  for this item's "Page not found". The board card and the task list's English "0.5" tests
  (WS-139) still pass unchanged, so the English form stays covered on rendered rows.
- **Quality gate**, 2026-12-09, with WI-199, WI-200 and WI-201 testing on the same machine:
  - `pnpm check` on `553c199`: passed (lint and format failed on `3e8ef29`, a void arrow in
    `error.tsx` and Prettier on `shell.ts`, fixed in `553c199`).
  - `pnpm test` on `553c199`: 4173 passed, 13 failed in 8 files, every one a 5 s timeout
    in code this item does not touch. Rerun alone: the 5 UI files (387 tests) passed; the 2
    integration files passed with `--no-file-parallelism` (72 tests); `docs-index.test.ts`
    passed with `--testTimeout=60000` (13 tests).
  - `pnpm test:e2e` on `4618033`: 156 passed, 29 failed. One was this item's:
    `projects.spec.ts` expected Next's default not-found heading (changed above). The other
    28 were 30 s timeouts, drag-and-drop and live-sync waits in code this item does not
    touch, with the other sessions' tests on the machine. `--last-failed`: 17 passed, 14
    failed. Those 14 files with `--workers=1`: `accept-link`, `priority-due-date` and
    `board` 13 passed; `accessibility`, `backlog`, `links-flow`, `planning-flow`,
    `sprints-flow`, `sprints-ui` and `projects` 62 passed. Every e2e test passed.

### Review (`/code-review` against `origin/main`)

Spec axis: no missing requirement and no scope creep; deviations 1 to 7 judged sound.
Answered:

- _The error page has no e2e (its `<html lang>`, the signed-out case)._ Test plan 4 asks
  only for a unit test; the language comes from the root layout's provider, which tests 5
  and 6 prove on a real page. Recorded as a follow-up.
- _`min-h-svh` inside the app shell._ The root `error.tsx` wraps the `(app)` layout, so the
  error page replaces the shell rather than sitting in it: the full height is right.
- _English "0.5" only through `formatPoints`._ The WS-139 card and list tests still check
  it on a rendered card and row.

Standards axis:

- _No `CHANGELOG.md` line._ Fixed in `4618033`.
- _The sheet's test sat in `dialog.test.tsx`._ Fixed in `4618033`: `sheet.test.tsx`.
- _Grouping (doc 0010 section 8 leaves it out of scope)._ Story points are at most 999.5,
  under any grouping threshold; section 4 chose `Intl.NumberFormat`, as the task page does.
- _`formatPoints` duplicates `formatCount` and the task page's own `Intl.NumberFormat`._
  The task page and activity are outside this item's files; a shared number formatter is
  a follow-up.
- _`language: string`, not `InterfaceLanguage`._ Kept: every formatter of `@/lib/i18n`
  (`formatCalendarDate`, `formatTimestamp`) takes `language: string`.
- _`generateMetadata` beside the React `<title>`._ Kept: it is the page's metadata for an
  unmatched address, where Next writes the head itself; the `<title>` covers the
  `notFound()` case (deviation 7).
- _Repeated e2e set-up calls._ As in the other language specs; a shared seeding helper
  would be a repository-wide change.
- _`onClick={() => { retry(); }}`._ Kept: the lint rule asks for braces, and `retry` takes
  no event.

## Follow-ups

- The card's spoken name still writes the number in the English form: a Portuguese screen
  reader hears "0.5 pontos de história" (`storyPointsName` fills `{count}` with
  `String(points)`). The visible "0,5" is fixed; the name needs the number formatted in the
  catalog's placeholder, a translator or `taskMeta.storyPoints` change.
- An e2e of the error page in Portuguese (a page that throws), for its `<html lang>`.
- One shared number formatter for story points and counts (`formatPoints`,
  `epic-progress.tsx`'s `formatCount`, the task page's and the activity's
  `Intl.NumberFormat`).
- Section 1's WT-22 follow-ups (sprints sentences, field help, mobile sidebar) are answered:
  the index commit after this item marks them so in `docs/README.md`.

### From `/retro` (2026-12-09)

1. **A session started by another cannot finish its definition of done.** AGENTS.md
   section 7 asks the building session to run `/retro`, and the coordinator's brief asked
   for `/implement` and `/retro`, but both skills carry `disable-model-invocation: true`.
   The session followed `implement` by hand and the owner had to type `/retro`. Proposal:
   make `retro` model-invocable (the flag in `SKILL.md` and `agents/openai.yaml`,
   `docs/agents/skills.md`), or have the coordinator start a session with the literal
   `/implement WI-NNN` and run `/retro` itself.
2. **Machine contention, evidence for WI-203.** With three other worktrees testing, the
   gate cost five extra runs (about 45 minutes): `pnpm test` 13 timeouts, `pnpm test:e2e`
   28 load failures and 14 on `--last-failed`, all green alone or with `--workers=1`; the
   check command took 13 minutes (lint 680 s). An `e2e-lock.md` in the shared notes folder,
   written and deleted by hand, held the e2e runs apart, and WI-200 had to ask whether it
   was stale. WS-203 can take it up: a lock with the holder and a start time, released on
   exit.
3. **A Next gotcha no doc records.** The root `not-found.tsx`'s `generateMetadata` titles
   only an address no route matches; a `notFound()` thrown in a segment keeps that
   segment's title (deviation 7). A project key that is valid but unknown is the project
   frame's message, not `notFound()`. Proposal: one line each in canonical doc 0010 (page
   titles) and on the project layout's comment, which already says the second.
4. **A work-spec drafted catalog sentences elided** ("This address leads nowhere. …"), so
   the owner approved a sentence never written out. Proposal: the work-spec template asks
   for every new catalog sentence in full, in both languages.
5. **Tests that read replaced text.** `projects.spec.ts` asserted Next's default not-found
   heading, found only by the 18-minute e2e run. Proposal: a work-spec that replaces visible
   text lists, under Risks, the tests that read the old text (a `grep` of `tests/` and
   `src/`).
6. **The changelog after a release candidate.** "Unreleased" repeats the whole
   `1.0.0-rc.1` section by design (doc 0007 section 5), so an edit anchored on "### Fixed"
   matched twice. Proposal: a one-line HTML comment under "## Unreleased" saying so.
