# WS-185 — Activity follows the reader's interface language

- Status: Approved (within WT-22, by the implementing session on 2026-12-07)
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

## Implementation record

## Follow-ups
