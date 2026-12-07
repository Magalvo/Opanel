# WS-185 — Activity follows the reader's interface language

- Status: Done (approved within WT-22 by the implementing session on 2026-12-07; done on
  2026-12-07)
- Work-item: [WI-185](../work-items/WI-185-activity-language.md)
- Canonical docs: [0010 interface language](../canonical/0010-interface-language.md)

## Approach

WT-22's decisions stand. This item applies decision 7 and doc 0010 decision 18 to a task's
activity, with the mechanism WI-179 built (WS-179, "What later items reuse"):
`useInterfaceLanguage()`, one new area file, `formatTimestamp`, `formatCalendarDate` and
`formatRelativeTime`. It adds no mechanism to `src/lib/i18n`.

**What this item owns.** The two files WS-184 left out of the task page:
`src/components/task/activity-text.tsx` (the sentence of each event) and
`activity-section.tsx` (the section's heading, the "Comments only" switch, the empty
states, "Load more", the comment form and its errors, and the time of a comment).

**One sentence per event.** Each event's predicate is one catalogue sentence with named
places, and the line around it is `activity.line`, "{actor} {action} · {time}", so a
language can put the actor, the action and the time where its grammar needs them. Some
places hold an element, not text: the actor (`AccountName`, with its badge), a linked
task's key (a link), and the `<time>` element. So the activity resolves the sentence with
its places left open and puts each value in its place itself: a local helper splits the
resolved sentence on `{place}` and puts the value there. A stored title or name is never
parsed for places, so a title that contains `{actor}` stays as written.

Where Portuguese needs a different sentence, the catalogue has one, rather than a sentence
built from pieces:

- the place of a task (a column, the backlog, a deleted column) changes the preposition
  ("em To do", "no backlog", "numa coluna eliminada"), so "created the task in …" is three
  sentences and "moved it from … to …" nine;
- each field of `changedValue` has its own "set", "cleared" and "changed" sentence, for
  the article and the gender ("o prazo", "a gravidade", "os pontos de história");
- a deleted team, epic, sprint or parent has its own "set" and "cleared" sentence
  ("atribuiu-a a uma equipa eliminada"), and the deleted name is a value only inside
  "changed … from … to …". The English sentences stay word for word what they are today.
- the labels: "added the label" and "removed the label" are plurals on the count of
  names, and the names are joined by `Intl.ListFormat` in the language ("red e blue").
  In English three names or more then gain the serial comma ("red, blue, and green"),
  the only English change of this item.

**Stored text stays stored** (decision 2). A title (in quotes), a column's, team's, epic's,
sprint's or label's name, a parent's key, a person's name, a linked task's key, the
description's before and after, a comment's body and a system comment's stored body: each
is a value, never looked up. "Symdeck" for an event with no actor is the product's name.

**Words borrowed.** Type, priority and severity come from WI-182's `TYPE_KEYS`,
`PRIORITY_KEYS` and `SEVERITY_KEYS` (`taskMeta.*`). A link's reading comes from WS-184's
`LINK_GROUPS` (`taskPage.links.reading.*`); `relates_to` reads the same both ways, so an
incoming one takes the outgoing reading. `MarkdownEditor` and `AccountName`'s badge are
WS-184's and follow the language already. This item changes none of them.

**Numbers, dates and times.**

- Story points use the task page's number format, `Intl.NumberFormat(language)` ("0,5"
  in Portuguese), as WS-184's details section does. `formatPoints` in `task-meta.tsx`
  does not change: the board, the task list and the sprints still call it.
- A due date in a sentence is `formatCalendarDate(language, date)`. `formatDueDate`
  (WI-188's) is not called from the activity any more.
- The relative time is `formatRelativeTime(language, at, now)`; the full time in the
  `<time>` element's `title`, and a comment's time, are `formatTimestamp(language, at)`.
  The time zone stays the browser's.

**Switching language.** Every sentence is rendered from the stored event and the current
language, so a switch rebuilds them all at once and rewrites nothing that was stored. A
failure already shown ("Could not load more activity.") is a flag in state, so it follows
too. The comment field's error is held as a key for the same reason.

**Order.** Nothing that orders the activity reads the language.

## Shared pieces

- **`relativeTime(at, now, language = "en")`** in `activity-text.tsx`: the activity's
  relative time, English unless a language is passed. It is `formatRelativeTime` from
  `@/lib/i18n` with the language last, so the sprints (WI-188) may call either. No other
  shared piece is added; this item only reads the ones above.

## Files

| Path                                         | Change                          |
| -------------------------------------------- | ------------------------------- |
| `src/lib/i18n/messages/activity.ts`          | create; the `activity.*` area   |
| `src/lib/i18n/messages/index.ts`             | one line per language           |
| `src/components/task/activity-text.tsx`      | the catalogue; times; points    |
| `src/components/task/activity-section.tsx`   | the catalogue; a comment's time |
| `src/components/task/activity-text.test.tsx` | tests 1 to 4                    |
| `src/components/task/task-detail.test.tsx`   | test 5; `renderTask` waits      |
| `tests/e2e/activity-language.spec.ts`        | create; test 6                  |
| `CHANGELOG.md`                               | one line                        |

## Data model changes

None.

## API contract

None.

## Seams

WT-22's three seams, and the component seam WS-182 and WS-184 used.

1. **Catalog**: WS-179's tests cover the resolve, the plural and the formatters. This item
   adds sentences only.
2. **The caller's account**: untouched.
3. **The browser**: one journey where a person in Português opens a task with a history.
   It catches the Portuguese sentences around the stored title and column names, and a
   comment as stored. It does not check sentence by sentence.
4. **The components**: `ActivityLine` rendered inside `InterfaceLanguageProvider`, and
   `ActivitySection` through the task page's tests (`renderTask` with a language). They catch each sentence in both languages, the stored
   values inside them, the times, and a switch of language. They do not check that the
   server hands the provider the right language (WS-179's layout test).

## Test plan (written first, in this order)

| #   | Level     | Test                                                                                                                                                                                                                | Covers criterion |
| --- | --------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------- |
| 1   | component | Every sentence of `ActivityLine` in `pt-PT`, the same cases as the English table: created and moved in each place, each field set, cleared and changed, refs, deleted names, labels, links, reported again (plural) | 1, 2             |
| 2   | component | Stored text stays: a title, a column, a team and a label with `{actor}` or Portuguese-looking words read as stored, in both languages; story points read "0,5" in `pt-PT`                                           | 2                |
| 3   | component | The relative time and the `<time>` title in `pt-PT` (`formatRelativeTime`, `formatTimestamp`); `relativeTime` English by default and Portuguese when asked                                                          | 3                |
| 4   | component | Switching the provider from `en` to `pt-PT` rebuilds a rendered line                                                                                                                                                | 4                |
| 5   | component | `ActivitySection` in `pt-PT`: heading, switch, empty states, the comment form and its error, a comment's time, a comment's and a system comment's body as stored                                                    | 1, 2, 3          |
| 6   | e2e       | A Member in Português opens a task that was created, renamed, moved and commented on: the Portuguese sentences, the stored title and column names, the comment as stored                                            | 1, 2, 4          |

Criterion 5, a missing Portuguese sentence showing the English one, is the translator's
(WS-179 test 1). This area has no gaps, so no test here exercises the fallback.

## Risks and open questions

- **More sentences than the English needs.** The place, field and deleted variants exist
  for Portuguese grammar; the English has the same sentences, word for word as today.
- **Register.** The Portuguese follows WS-182's and WS-184's: "tarefa-mãe", "subtarefa",
  "etiqueta", "equipa", "ligação", "responsável", "eliminar". The predicates use the third
  person past ("alterou", "moveu-a"). WI-190's parity pass may revisit them.

## Deviations

1. **Two more English changes than the approach named.** The approach called the serial
   comma the only English change. Two more come with the catalogue and `Intl`, and no test
   pinned the old text: "reported it again" with a count of one says "1 report" (a plural,
   as WT-22 decision 6 asks of a sentence with a count; the count is two or more in
   practice), and an event older than 30 days shows its date with `Intl.DateTimeFormat("en")`
   instead of the runtime's locale (`formatRelativeTime`, WT-22 testing decisions). WS-119's
   test of that date moved with it.
2. **A place with no value is left empty**, not shown as `{name}` (review), so the reader
   never sees a place's name (decision 11's "never a key").

### Review (`/code-review` against `origin/main`, 2026-12-07)

Standards: no hard violation of `AGENTS.md`, `CODING_STANDARDS.md` or doc 0010. Fixed: the
three field guards are one `isOneOf(list, field)`; a place with no value is empty
(deviation 2). Answered, not changed:

- `relativeTime` only reorders `formatRelativeTime`'s arguments (Middle Man). The
  coordinator asked for it as the shared piece WI-188 may call; "Shared pieces" names both.
- `relativeTime` takes a `string`, as every formatter of `src/lib/i18n` does, and an
  unknown language reads as English there.
- The link reading falls back to `""` when `LINK_GROUPS` has no pair. It has every pair of
  `TASK_LINK_TYPES` by construction (WS-184), so the branch is a type guard only.
- `Intl.NumberFormat(language)` for story points repeats the details section's call, as the
  coordinator asked ("the task page's number format"). A shared helper is a follow-up.
- The English "assigned it to the team a deleted team" keeps today's wording, as the
  approach says; changing English is out of this item (follow-up).
- The e2e journey repeats the setup of the other language journeys (follow-up).

Spec: every criterion and every test-plan row is present. Fixed: "alterou a tarefa-mãe"
in place of "mudou", like every other change. Answered:

- `activity.field.parentId.deleted` stays "uma tarefa eliminada": it reads "alterou a
  tarefa-mãe de uma tarefa eliminada para OPA-4", where "tarefa-mãe" is already said.
- `activity.field.other` names a field the catalogue does not know by its wire name, as the
  English did. Every field the timeline records has its own sentence, so this is reached
  only by a field a later version adds before its sentence does.
- "de nenhum para 0,5" stays for WI-190's parity pass.
- The two extra English changes are deviation 1.

## Implementation record

- **Reproduced first:** nothing was broken; the item adds behaviour.
- **Red:** `d669838`, 95 tests failing (`activity-text.test.tsx` 82, `task-detail.test.tsx`
  13: WS-184's Portuguese tests, because `renderTask` now waits for "Atividade", the four
  new ones, and the timeline's `title`). The e2e journey (test 6) was not run red: it
  passed on its first run, after the code.
- **Existing tests changed:**
  - `activity-text.test.tsx`, "gives the date after 30 days" and "puts the exact time in a
    time element": `Intl.DateTimeFormat("en")` and `formatTimestamp("en", …)` instead of the
    runtime's `toLocaleDateString()` and `toLocaleString()` (WT-22 testing decisions).
  - `task-detail.test.tsx`, "shows comments and changes in order, each change as a sentence with its time" (the
    timeline): `formatTimestamp("en", …)` for the same reason. `renderTask` waits for the
    activity in every language, now that it has a Portuguese name.
- **Quality gate**, 2026-12-07 (`main` at `7cd81bd`, nothing to take in), on `e00a545`,
  `DATABASE_URL` on `opanel_wi185_test`:
  - `pnpm check` passed.
  - `pnpm test`: 3829 passed, 11 failed on 5 s timeouts in seven files this branch does not
    touch (sign-up, people, sprints, `docs-index`, `agent-skills`, a task route), while other
    worktrees ran their gates. Rerun alone, the seven files left one failure: the task
    route's "sprint refusals" test, again on 5 s; with `--testTimeout=30000` it passes. The
    branch changes nothing under `src/server` or `src/app`, so this is load.
  - Final run, on `9b05981` (the review fixes and these docs; `main` still at `7cd81bd`):
    `pnpm check` passed. `pnpm test` 3992 passed, 21 failed on 5 s timeouts in 16 files
    this branch does not touch; those 16 files rerun alone: 135 passed. `pnpm test:e2e`
    failed 29 of 181 under the same load: the first run began with "database unreachable",
    and the failures spread across boards, filters, links, live sync and accessibility,
    including this item's journey. The 14 failing spec files rerun: 8 failed, a different
    set; those four files rerun: 5 failed, again different; those 5 tests alone with one
    worker: passed. Every test that failed has passed in a later run, and this item's
    journey and the task page's specs passed in the rerun. One clean full e2e run on a
    quiet machine was not obtained (retro 2).
- Docker Desktop was not running when the session started. It was started, and the shared
  database came back on 5433 as it was.

## Follow-ups

- `historyFieldLabel` and `TASK_HISTORY_LABELS` (`src/lib/schemas/task-fields.ts`) have no
  production caller left: the activity was the last. Read, not run.
- One number formatter, `formatNumber(language, n)` in `src/lib/i18n`, for the story points
  of the task page, the activity, and later `formatPoints` (WI-183's follow-up).
- The English sentences for a deleted team, epic or sprint read "assigned it to the team a
  deleted team"; the catalogue now has a sentence of their own, so English can say
  "assigned it to a deleted team" without touching the code.
- The language journeys (`board-language`, `task-page-language`, `activity-language`) each
  seed an account, sign in and set the language; one fixture would do.

### From `/retro` (2026-12-07)

In order of severity. Each is a proposal for the coordinator's index, not done here.

1. **Environment: the database can be down with no one told.** Docker Desktop was not
   running, so the first e2e run failed with "Cannot reach the end-to-end database". The
   bootstrap hook reports "no Docker" only at session start. A check in `test:e2e`'s
   prepare step that names the daemon, not only the database, would save a run.
2. **Automated checks: the unit suite times out under parallel gates.** Eleven 5 s timeouts
   in untouched files again (WS-184 retro 2 saw the same). Either a longer `testTimeout`
   for the integration project or a lock that runs one gate at a time on the machine.
3. **Pointer: interleaving elements in a sentence.** This item added a local `sayer` that
   puts elements (a person, a link, a `<time>`) in a sentence's places. WI-187 to WI-189
   may need the same; if a second screen does, it belongs in `src/lib/i18n` as a component,
   and WS-179's "What later items reuse" should name it.
