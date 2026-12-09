# WS-202 — The last English left in a Portuguese interface

- Status: Approved (approved by the owner on 2026-12-09, with WI-202 and questions 1 and 2 as recommended: the drafted Portuguese, the shadcn components changed)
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

## Follow-ups
