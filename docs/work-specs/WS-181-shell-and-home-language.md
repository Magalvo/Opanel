# WS-181 — The shell and the home follow the interface language

- Status: Done (approved within WT-22 by the implementing session on 2026-12-06; done on
  2026-12-06)
- Work-item: [WI-181](../work-items/WI-181-shell-and-home-language.md)
- Canonical docs: [0010 interface language](../canonical/0010-interface-language.md)

## Approach

WT-22 decisions 6 and 7 applied to the shell (the sidebar, the top bar, the account menu)
and the home page, through the mechanism WS-179 built ("What later items reuse"): client
components call `useInterfaceLanguage()`, the home's title comes from `generateMetadata`
with `getTranslator()`, dates go through `formatCalendarDate`. No second mechanism.

**The areas.** Three new files under `src/lib/i18n/messages/`, each with English and
European Portuguese, and one line per file in each of the two lists of `messages/index.ts`:

- `shell.ts` (`shell.*`): the main navigation's label and its five links, the sidebar
  trigger and the mobile sidebar's hidden title and description, the theme menu, the
  account menu's button name (with the initials in a place), "Profile" and "Sign out".
- `home.ts` (`home.*`): the heading and title, the four section headings, the loading,
  error and empty sentences, "Retry", and the words beside each count. Those words are a
  plural message chosen by `count` with no `{count}` place, because the number beside
  them is the `HomeCount` animation (doc 0008), which stays its own element.
- `roles.ts` (`role.*`): the four human roles' names, which the account menu shows. A
  role is a word the app writes, so it is its own area, for WI-189 to reuse rather than
  repeat. An unknown role still shows as today (capitalised code).
- `due-date.ts` (`dueDate.*`): "Due {date}" and "Overdue, due {date}".

**The due date.** `DueDateText` (`src/components/task/task-meta.tsx`) is the home's only
date, and the board, the task list and the task page show it too. It reads the language
from `useInterfaceLanguage()` and writes `formatCalendarDate(language, dueDate)` inside the
`dueDate.*` sentence: the words change, the day does not (`formatCalendarDate` writes in
UTC). Overdue stays `isOverdue` against the browser's today. `formatDueDate` keeps its
other callers (filters, sprints, activity), which their items move. With no provider it is
English, the same `Dec 1, 2026` as today, so the other screens' tests stay as they are.
WI-182, built in parallel, was told it is changed here.

**Stored text and order.** Task titles, keys, project names and people's names are
rendered as stored, unchanged. The home's order is the API's, and `recentProjects` compares
`createdAt` and `key` without a locale argument; neither reads the interface language.

**The shadcn sidebar.** `Sidebar` (`src/components/ui/sidebar.tsx`) hard-codes its mobile
sheet's hidden title and description in English. It gains two optional props,
`mobileTitle` and `mobileDescription`, defaulting to today's text. `SidebarTrigger` already
takes an `aria-label`, which names it over its hidden text.

**Not this item.** "Opanel" and "Opanel {version}" are the product's name, not copy. The
root layout's metadata (title "Opanel", description) is the signed-out pages' too, and
stays as WI-180 leaves it.

### Portuguese wording

The track leaves wording to the item, as WI-179 did. Chosen here, in the profile's
register (formal, pt-PT spelling):

| English                                          | Português                                                       |
| ------------------------------------------------ | --------------------------------------------------------------- |
| Main                                             | Principal                                                       |
| Projects / Tasks / Teams / People / Agents       | Projetos / Tarefas / Equipas / Pessoas / Agentes                |
| Toggle sidebar                                   | Mostrar ou ocultar a barra lateral                              |
| Sidebar / Displays the mobile sidebar.           | Barra lateral / Mostra a barra lateral no ecrã pequeno.         |
| Theme / Light / Dark / System                    | Tema / Claro / Escuro / Sistema                                 |
| Account menu, {initials}                         | Menu da conta, {initials}                                       |
| Profile / Sign out                               | Perfil / Terminar sessão                                        |
| Viewer / Member / Manager / Admin                | Leitor / Membro / Gestor / Administrador                        |
| Home                                             | Início                                                          |
| Open tasks / Overdue / Unpicked bugs             | Tarefas abertas / Em atraso / Bugs por atribuir                 |
| Recent projects                                  | Projetos recentes                                               |
| open task(s) / overdue task(s) / unpicked bug(s) | tarefa(s) aberta(s) / tarefa(s) em atraso / bug(s) por atribuir |
| Loading open tasks…                              | A carregar as tarefas abertas…                                  |
| Open tasks could not be loaded.                  | Não foi possível carregar as tarefas abertas.                   |
| No open tasks are assigned to you.               | Não tem tarefas abertas atribuídas.                             |
| Nothing assigned to you is overdue.              | Nada do que lhe está atribuído está em atraso.                  |
| No bugs from agents are waiting to be picked up. | Não há bugs de agentes à espera de responsável.                 |
| No projects yet.                                 | Ainda não há projetos.                                          |
| Retry                                            | Tentar novamente                                                |
| Due {date} / Overdue, due {date}                 | Prazo: {date} / Em atraso, prazo: {date}                        |

## Files

| Path                                                                   | Change                                       |
| ---------------------------------------------------------------------- | -------------------------------------------- |
| `src/lib/i18n/messages/shell.ts`, `home.ts`, `roles.ts`, `due-date.ts` | create                                       |
| `src/lib/i18n/messages/index.ts`                                       | one line per area in each list               |
| `src/components/app-shell/app-sidebar.tsx`                             | navigation and mobile title from the catalog |
| `src/components/app-shell/app-shell.tsx`                               | the trigger's name                           |
| `src/components/app-shell/account-menu.tsx`                            | button name, role, Profile, Sign out         |
| `src/components/theme-toggle.tsx`                                      | the theme menu                               |
| `src/components/ui/sidebar.tsx`                                        | `mobileTitle`, `mobileDescription`           |
| `src/components/home/home-dashboard.tsx`                               | the home's copy                              |
| `src/components/task/task-meta.tsx`                                    | `DueDateText`                                |
| `src/app/(app)/page.tsx`                                               | `generateMetadata`                           |
| tests beside each, `tests/e2e/shell-home-language.spec.ts`             | tests 1 to 5                                 |
| `CHANGELOG.md`                                                         | one line                                     |

## Data model changes

None.

## API contract

None.

## Seams

From WT-22's testing decisions, as WS-179 used them:

1. **Catalog** (WS-179's tests): the English fallback for a missing Portuguese sentence
   and `formatCalendarDate`'s day. This item's areas are complete in both languages, so
   criterion 4 rests on that seam. Misses whether a screen calls it.
2. **The components, rendered in a provider** with the fake `fetch` (the profile's
   pattern): the shell, the account menu, the home and `DueDateText`, once in `pt-PT`.
   English stays covered by the existing tests, unchanged (the track: not retold once per
   language). Catches every fixed sentence, stored text kept, order kept, the date's words.
   Misses the first paint and `<html lang>`.
3. **One browser journey**: an Admin (so every link of the navigation shows) whose account
   is Português opens the home. Catches
   the server's first paint, the title, `<html lang>`, the navigation and account menu, a
   stored title and project name kept, a due date in Portuguese. Misses sentence by
   sentence.

## Test plan (written first, in this order)

| #   | Level     | Test                                                                                                                                                                                                                          | Covers criterion |
| --- | --------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------- |
| 1   | component | `DueDateText` in `pt-PT`: "Prazo:" and "Em atraso, prazo:" with the date written by `formatCalendarDate("pt-PT", …)`, the same day; in English it is unchanged                                                                | 2                |
| 2   | component | The shell in `pt-PT`: the navigation's links and label, the trigger, the theme menu                                                                                                                                           | 1                |
| 3   | component | The account menu in `pt-PT`: its button, the role, "Perfil", "Terminar sessão"; the name and email as stored                                                                                                                  | 1, 3             |
| 4   | component | The home in `pt-PT`: headings, counts' words (one and several), empty, loading and error sentences, "Tentar novamente"; a task title, project name and reporter as stored; the same order of tasks and projects as in English | 1, 2, 3          |
| 5   | e2e       | An Admin set to Português: the home's heading, title and `<html lang>`, the navigation, the account menu, a stored task title and project name, a due date in Portuguese                                                      | 1, 2, 3          |

Criterion 4 (a missing sentence shows English) is WS-179's test 1, through the same
`translate`; these areas have no gap to show it with.

## Risks and open questions

None for the owner. Risks:

- `DueDateText` is shared with WI-182 to WI-184's screens. Changing it here puts their due
  dates into the interface language before those items land; their own tests stay English
  (no provider). WI-182 was told so through the coordinator's notes.
- `messages/index.ts` is touched by every parallel item; four lines per list here, each
  its own line.

## Deviations

1. **The sidebar trigger is `AppSidebarTrigger`.** `AppShell` is a server component and
   cannot call `useInterfaceLanguage()`, so the trigger with its translated `aria-label`
   is a small client component exported from `app-sidebar.tsx`, beside the sidebar.
2. **The browser journey signs in an Admin**, not a Member as first written, so the People
   and Agents links show. The Member's role name is test 3's.
3. **The account menu's role names** are a `Record<HumanRole, MessageKey>` read through
   `humanRoleSchema`, so a new human role does not compile without its name.

### Review (`/code-review` against `origin/main`, 2026-12-06)

Standards: no breach of a documented rule. Fixed: the role map is typed by `HumanRole`
(it was a `Map<string, …>`, so a missing role compiled); the theme menu's `label`, which
now holds a key, is `labelKey`; two import groups were tidied. Answered, not changed:

- `roleLabel` takes a `string`: `AccountSummary.role` is a string on the wire, and an
  unknown value still shows as today. The schema parse is the narrowing.
- `formatDueDate` keeps three English callers (filters, sprints, activity), so one date can
  read two ways until WI-183, WI-188 and WI-185 move them. Their items own those screens.
- `TaskSection`'s props are older than this item.

Spec: every criterion and test present; the Portuguese read as European. Answered:

- "The mobile sheet's Close button stays English": the sidebar's `SheetContent` hides it
  with `[&>button]:hidden` (`display: none`), so no reader reaches it. Not changed.
- The journey's role: deviation 2.

## Implementation record

- **Reproduced first:** nothing was broken; the item adds behaviour.
- **Red:** `8c939f7`, 8 component tests failing (no Portuguese anywhere in the shell, the
  home or `DueDateText`). The e2e journey (test 5) was not run red.
- **Existing tests changed:** none. They render without a provider and stay English.
- **Quality gate**, 2026-12-06, on `19431d4` (`main` at `3ba9c1d`). Three other worktrees
  were testing at the same time, at 100% CPU:
  - `pnpm check`: the first run, on `de3df53`, failed lint (an unsorted import in
    `home-dashboard.test.tsx`, fixed in `19431d4`); on `19431d4` it passed.
  - `pnpm test`: first run 147 failed in 38 files, second run 50 in 14 files: every one a
    5 s timeout or a deadlock in server services this item does not touch, while WI-180's
    and WI-176's `vitest` ran beside it. The 14 files were rerun: 8 passed together, the last
    6 passed with `--no-file-parallelism` on an idle machine. Every one of the 293 files
    passed on `19431d4`.
  - `pnpm test:e2e`: 166 passed, 5 failed (three 30 s timeouts, two live-board timing
    checks). The five, run again with the home and test 5: 21 passed, 3 failed
    (`links-flow`, two `live-board`, all waiting on live sync). Those 3 with
    `--workers=1`: all 11 tests of the two files passed on the first attempt. Every e2e test
    passed on `19431d4`.
  - After taking in `main` at `65f3cd1` (docs, `scripts/` and `.claude/settings.json`, no
    app code; `CHANGELOG.md` conflict resolved by keeping both lines), on `88140c8`:
    `pnpm check` passed; `pnpm test` 3800 passed, 1 failed
    (`project-frame.test.tsx` test 2, "no event source was opened", a timing check of
    untouched code), which passed alone with `docs-index.test.ts` after the status lines.
    `pnpm test:e2e` was not run again: `main` brought no code the browser runs.

## Follow-ups

- The shared test machine fails the integration suite under the load of three parallel
  worktrees: 5 s test timeouts and deadlocks in the concurrency tests (`task-restore`
  "does not deadlock with attaches", `tasks` "twenty concurrent creations", `task-move`).
  Run, not fixed.

- `SidebarTrigger` and `SidebarRail` in `src/components/ui/sidebar.tsx` keep the English
  "Toggle sidebar" as hidden text and title; the shell's `aria-label` names the trigger,
  and the rail is not used. Only read.
- WI-182 also announced a change to `task-meta.tsx`; it was told `DueDateText` and the
  `dueDate.*` area are here and agreed beforehand to fit around them. Whichever merges
  second takes the other in.

### From `/retro` (2026-12-06)

In order of severity. Each is a proposal for the coordinator's index, not done here.

1. **Information access: parallel sessions share one CPU and see no signal of it.** Most of
   this item's time went into gate runs failing on timeouts while other worktrees tested.
   The note "run e2e one worktree at a time" covers e2e only. A lock file that `pnpm test`
   and `pnpm test:e2e` take (in `scripts/`, held across worktrees), or a per-machine queue,
   would turn a flaky hour into a wait with a message.
2. **Navigation: a shared component owned by no item.** `DueDateText` is on the home, the
   board, the task list and the task page, and both WI-181 and WI-182 started to change it;
   two messages crossed before one owner was agreed. `/to-tickets` could name the owner of
   each component two items touch, in the work-items' Notes.
3. **Tool economy: lint is the slowest check and found the only mistake.** `pnpm lint` took
   6.5 minutes under load to report one unsorted import that `eslint --fix` on the changed
   files fixes in seconds. A note in CONTRIBUTING ("before `pnpm check`, run
   `pnpm exec eslint --fix` on the files you changed"), or a lint-staged pre-commit hook,
   saves a full rerun.
4. **Automated check: the catalogue index.** Two lines per area in `messages/index.ts`
   (one per language) are a merge conflict for every parallel item. Building `ptPT` from
   the same list of areas (`areas.map(...)`) leaves one line per area.
