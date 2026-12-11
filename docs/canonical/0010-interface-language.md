# 0010 — Interface language

- Status: Approved (2026-12-05, by the owner)
- Related: [0003](0003-task-management.md) (column names and categories),
  [0004](0004-api-conventions.md) (problem details and list order),
  [GLOSSARY.md](../../GLOSSARY.md) (**interface language**)

The web app is in English. Due dates are fixed English (`Dec 1, 2026`); other timestamps
follow the runtime's locale; relative times in a task's activity are fixed to `en`. This
doc decides the language a person reads, and leaves the API and stored text alone.

## 1. Context

One install is one organization, and the people in it do not all read the same language.
Agents call the same API as the web UI and branch on **problem codes**, never on `title`
or `detail` (doc 0004). The app does not call a language model.

A new project stores the column names "To do", "In progress", and "Done" (doc 0003).
Those names are the project's text. The category of a column (`todo`, `in_progress`,
`done`) is separate, and the app has its own words for it.

## 2. Summary of decisions

1. **Interface language** is the language of the copy Symdeck writes for a person to read.
2. Text a person or agent wrote is stored and shown as written. Column names are that
   text, including a new project's "To do", "In progress", and "Done".
3. The API stays one language. Problem codes are unchanged, and `title` and `detail`
   stay English. The web UI shows its own sentence for a problem code, in the reader's
   interface language, and does not show `detail` or a validation `message` as that
   sentence.
4. v1 has English and European Portuguese. English is the default. Brazilian Portuguese
   is a later decision.
5. Each person has their own interface language, stored on the account. It follows them
   to any browser. With a session, the browser is not the source.
6. Only that person sees and changes it, on their own profile. It is absent from the
   people list, and no other account reads it.
7. A change applies at once to the open pages, without signing out or a manual reload.
   The audit log records it with that person as the actor.
8. An account that has never chosen, every account that already exists when this ships,
   and any stored value other than these two languages, is English. Signing in does not
   copy a signed-out choice onto the account.
9. Dates, times, relative times, and plural forms follow the interface language, through
   `Intl`. The browser's time zone still decides which day is today and whether a due
   date is overdue.
10. The page's `lang` is the language being shown.
11. A missing Portuguese sentence shows the English sentence, never a key. A sentence
    that includes a name, a number, or a date is one sentence with a place for that value.
12. v1 is complete only when every interface sentence that exists then has European
    Portuguese. A sentence added later may arrive in English first.
13. Sign-in, setup, and the invitation page follow the browser when it is English or
    European Portuguese (`pt`, `pt-PT`). `pt-BR` and any other language show English.
    The first response is already in that language.
14. The switch shows "English" and "Português".
15. The words for the categories `todo`, `in_progress`, and `done` follow the interface
    language. A filter on one column uses the stored column name.
16. A URL does not carry the language. A shared link opens in the reader's interface
    language.
17. List order does not follow the interface language. Position keys stay UTF-16
    code-unit order. Name ordering stays as doc 0004 left it.
18. A sentence the app builds from a record, such as a task's activity, follows the
    reader's interface language. A stored title or column name inside it stays as stored.
19. The two catalogs live in the repository. English is the source. There is no new
    dependency, and Next.js gains no locale routing. Each area of the catalogs is
    registered once, and a test refuses a key repeated across areas (WS-233).

## 3. The copy that has a language

Decision 1 covers labels, buttons, empty states, validation shown on the page, roles,
priority, category names, the sentences for problem codes, and the sentences the app
builds from records (decision 18). Decision 11 is how a sentence is shaped: the
Portuguese can put the name, the number, or the date where the grammar needs it.

Decision 9 replaces the split in the introduction. A due date, a timestamp, and a
relative time all use the interface language. Overdue and "today" stay on the viewer's
time zone, as they are now.

Decision 12 is the bar for v1. Decision 11's English fallback is what a reader sees when
a later sentence has no Portuguese yet, and what they see instead of a key.

## 4. Each person

Decisions 5 to 8 are one rule. The account holds the language. The profile is the only
place it is shown and the only place it is changed. Another person, and an agent, does
not receive it. Two people with the same board open see different copy and the same
stored names.

The value is only English or European Portuguese. Anything else is read as English.
Accounts that exist before this ships stay English until that person changes theirs.

Decision 7 is the existing audit rule applied to this change: the actor is the person,
and the open page follows the new language without a reload and without a new session.

## 5. Pages with no session

Sign-in, first-time setup, and accepting an invitation have no account language yet
(decision 13). The first response uses the request's `Accept-Language` when that is
English or European Portuguese. `pt` and `pt-PT` are European Portuguese. `pt-BR` is
English, because Brazilian Portuguese is out of v1.

A switch on those pages is the same pair of names (decision 14). After a choice, the
next request can read it, so the first paint stays in the chosen language. That choice
dies at the browser. It is not written onto the account at sign-in or at setup
(decision 8). The admin created by setup starts in English.

With a session, decision 5 wins over this section.

## 6. Stored text and the API

Decision 2 follows doc 0003: a column can be renamed, and the seeded names are just the
start. The app does not translate them. The same holds for every other name, title, and
comment the product stores.

Decision 15 is the edge where the two look the same today. The category label and the
seeded column name are both the English words "To do". After this doc, a Portuguese
reader sees the category in Portuguese and the column title as stored. Filtering by a
column uses the stored name. Filtering by a category uses the category's words.

Decision 3 refines how the web UI uses doc 0004. The problem body is unchanged: `detail`
stays English, wording may still change, and clients still branch on `code` and `status`.
`detail` is what an agent and a log read. The page reads the catalog sentence for that
code. A validation `message` on the wire is the same: the field shows the catalog
sentence, not the English `message`.

Decision 18 is the activity timeline. The sentence changes with the reader. The title
and the column name quoted inside it do not.

Decision 16 keeps today's paths. The language is not a path segment, a domain, or a
query parameter. Decision 17 keeps today's order, including `lower(name)` where doc 0004
already requires it, and code-unit order for position keys.

## 7. Catalogs

Decision 19 is how the sentences are kept. English is the catalog the other language
translates, and the catalog a missing Portuguese sentence falls back to. Both live in
the repository and change with the code. Nothing is translated at request time.

Next.js 16's built-in locale routing belongs to the Pages Router and would put the
language in the URL, which decision 16 rejects. A catalog library would be a new
dependency, which this doc does not add. Dates, times, and plurals use `Intl` with
`en` or `pt-PT`.

## 8. Out of scope

- Brazilian Portuguese, and any language beyond the two in decision 4.
- One language for the whole install.
- Translating stored text, or giving the seeded columns a name per reader.
- Changing the problem body, the OpenAPI prose, or the MCP server's text.
- A time-zone preference. The browser's zone stays the zone.
- Numeral grouping and currency. Decision 9 covers dates, times, relative times, and
  plural sentences.
- Notifications. v1 has none.
- The work-track that builds this. It cites these decisions; it does not reopen them.

## 9. Questions decided by the owner

Each was asked on 2026-12-05, with the recommendation, and answered yes.

1. **Interface copy only.** Stored text stays as written. The API stays one language.
2. **English and European Portuguese.** English is the default. Brazilian Portuguese
   waits.
3. **Each person, not the install.**
4. **Stored on the account,** and it follows that person across browsers.
5. **Dates, times, and relative times follow the interface language.** One rule, in
   place of fixed English in some places and the runtime locale in others.
6. **A missing Portuguese sentence shows the English sentence,** never a key.
7. **Signed-out pages follow the browser** when it is English or European Portuguese,
   otherwise English. The switch on those pages stays in the browser. Sign-in does not
   copy it.
8. **Only that person changes it,** on their profile.
9. **The open pages follow at once,** without signing out or a manual reload.
10. **The time zone stays the browser's.** The language changes how a date is written,
    not which day it is.
11. **A failure on the page uses the catalog sentence for the problem code.** `detail`
    stays English.
12. **A stored column name stays stored,** including the three seeded names. Fixed copy
    follows the interface language.
13. **Category labels follow the interface language** even when the column title is still
    "To do". A single-column filter uses the stored name.
14. **The URL does not carry the language.**
15. **v1 ships a complete European Portuguese catalog** of the sentences that exist then.
16. **List order is unchanged.**
17. **Only the profile shows it.**
18. **A sentence with a value is one sentence,** with a place for that value.
19. **No new library.** Two catalogs in the repository. `Intl` for dates, times, and
    plurals. No Next.js locale routing.
20. **The first signed-out response is already in the right language.** `Accept-Language`
    until a choice, then a choice the next request can read.
21. **The switch says "English" and "Português".**
22. **Any other value shows English.**
23. **One canonical doc,** this one, proposed for the owner. Not a doc per question, and
    not `docs/adr/`.
24. **The list above is the whole design.**

## 10. Changes to `AGENTS.md`

None. The tech-stack table does not gain a row. A later library, or a third language, is
a new canonical doc.
