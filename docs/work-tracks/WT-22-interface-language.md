# WT-22 — Interface language

- Status: Done (2026-12-07, WI-179 to WI-190; approved by the owner on 2026-12-05)
- Canonical docs: [0010 interface language](../canonical/0010-interface-language.md)
  (approved by the owner on 2026-12-05)

## Goal

A person reads the copy Opanel writes in their own **interface language**, English or
European Portuguese, and a colleague reading the other language sees the same stored
text. The API, the URLs, and the order of lists stay as they are.

## Problem

The whole interface is English. A person who reads Portuguese has to work in English, and
the dates do not even follow one rule: a due date is fixed English, other timestamps
follow the machine's locale, and a relative time is fixed to English. Two people in the
same organization cannot each read the chrome in their own language.

## Solution

Each person has an **interface language** on their account, English unless they choose
European Portuguese. The profile is where they see and change it, and the open page
follows at once. Sign-in, setup, and the invitation page, which have no account yet,
follow the browser when it is one of those two languages. The sentences live in the
repository, English as the source. Stored names, titles, and comments stay as written.
An agent still reads the API in English and never receives a person's language.

## User stories

1. As a Member, I want the interface in European Portuguese, so that I can read the
   chrome in my language.
2. As a Member, I want English until I choose, so that nothing changes for me on the day
   this ships.
3. As a Member, I want to change my interface language on my profile, so that I do not
   need an Admin to do it.
4. As a Member, I want the page I am on to follow at once, so that I can see I chose the
   right language without reloading.
5. As a Member, I want another tab of mine to follow when I come back to it, so that I
   do not reload that tab by hand.
6. As a Member, I want a failed save to put the previous language back, so that the page
   does not keep a language the account does not hold.
7. As a Member, I want dates, times, and relative times in my interface language, so that
   the words match the rest of the page.
8. As a Member, I want "today" and overdue to stay on my browser's time zone, so that
   changing language does not move the day.
9. As a Member, I want a due date to stay the same calendar day, so that only its words
   change with the language.
10. As a Member, I want a column's name as it was stored, including "To do", "In
    progress", and "Done" on a new project, so that the project keeps the names it has.
11. As a Member, I want the words for a column's category in my interface language, so
    that a category is not confused with a stored title that happens to use the same
    English words.
12. As a Member, I want a filter on one column to show that column's stored name, so that
    I can tell it from the category.
13. As a Member, I want priority, roles, buttons, empty states, and the validation I see
    in my interface language, so that the fixed copy is not left in English.
14. As a Member, I want an API failure to show the sentence for that **problem code**, so
    that I am not reading the English `detail`.
15. As a Member, I want a field error to show a sentence of the interface, so that I am
    not reading the English validation `message` from the wire.
16. As a Member, I want a task's activity in my interface language, so that the sentence
    the app builds follows me, while a title or a column name inside it stays stored.
17. As a Member, I want a Portuguese sentence that is missing to show the English one, so
    that I never see a key.
18. As a Member, I want a sentence that includes a name, a number, or a date to be one
    sentence, so that the Portuguese can put that value where it belongs.
19. As a Member, I want the page language to match what I am reading, so that assistive
    technology uses the same language.
20. As a Member, I want a link someone sends me to open in my interface language, so that
    their language is not forced on me by the URL.
21. As a Member, I want lists in the same order as a colleague who reads the other
    language, so that we are looking at the same sequence.
22. As a Viewer, I want the same control on my profile, so that reading the board does
    not require a role that can edit it.
23. As a Manager, I want the project settings chrome in my interface language, so that
    the fixed copy follows me while the project's names stay stored.
24. As an Admin, I want the people list to omit every person's interface language, so
    that it is not a column I manage.
25. As an Admin, I want no way to change someone else's interface language, so that the
    choice stays theirs.
26. As an Admin, I want my own profile to work the same way, so that my role does not
    give me a different control.
27. As a person with an account that already exists, I want it to stay English, so that
    shipping this does not switch me.
28. As a person, I want an unknown language value to show English, so that a bad value
    cannot blank the page.
29. As a person who is not signed in, I want sign-in, setup, and the invitation page in
    my browser's language when that language is English or European Portuguese, so that
    the first page is already right.
30. As a person whose browser is Brazilian Portuguese, or any other language, I want
    those pages in English, so that a language this version does not ship is not guessed.
31. As a person who is not signed in, I want the switch to say "English" and "Português",
    so that I can find my language while the page is in the other one.
32. As a person who is not signed in, I want that choice to stick for the next request
    without a flash of the other language, so that a reload stays where I put it.
33. As a person, I want signing in, and finishing setup, not to copy that browser choice
    onto the account, so that the account stays English until I change it on my profile.
34. As an agent, I want the API, the problem `detail`, and my own identity response
    unchanged, so that I keep branching on **problem codes**.
35. As an agent, I want not to receive a person's interface language, so that it stays
    private to their profile.
36. As a person, I want a real change recorded in the **audit log** with me as the actor,
    and no row when the value did not change, so that the record matches the other
    changes I make to my account.
37. As two people on one board, we want different chrome and the same card titles and
    column names, so that the language is each reader's and the work is shared.

## Implementation decisions

Doc 0010's decisions stand. This track says how they are built. A session does not
reopen them.

1. **The account holds it.** Human accounts gain an interface language, `en` or `pt-PT`,
   defaulting to `en`. Accounts that already exist become `en`. Agent accounts hold
   none. A check keeps it that way. The change is a migration committed with the code.
   Human sign-in does not read or write the column.
2. **One operation, the caller's own.** A person's own account response gains the
   field. An agent's response does not. The people list does not gain it, and neither
   does the operation an Admin uses to change someone else's role or status. Invite and
   setup create a person as `en`. The update accepts the language on its own or together
   with the name, and a name-only update stays valid. A value other than the two
   languages is rejected. The same value again writes no **audit log** row. A real
   change records the action and the old and new codes, with that person as the actor.
3. **First paint.** A signed-in page is rendered in the account's language, with no
   flash of the other one. The document language is that language.
4. **The profile switch.** It shows "English" and "Português". Choosing one updates the
   open page at once and saves. If the save fails, the page returns to the language the
   account still holds. Another tab of the same person picks the change up when the tab
   becomes visible, without a manual reload. Nothing is broadcast: live sync does not
   grow an event for this, and another person's open board does not change.
5. **No session.** Sign-in, setup, and the invitation page read `Accept-Language`.
   `pt` and `pt-PT` are European Portuguese. `en` is English. `pt-BR` and anything else
   are English. A choice on those pages is stored in one cookie the next request can
   read, holding only `en` or `pt-PT`. Any other cookie value is ignored and the page is
   English. The cookie overrides `Accept-Language`. The open page updates at once. The
   cookie is never copied onto the account. There is no new operation for it.
6. **The catalogs.** English is the source, European Portuguese is beside it, both in
   the repository. The public interface resolves one sentence for a language, with named
   places for a name, a number, or a date, and with a plural form where the sentence has
   a count. A missing Portuguese sentence resolves to the English sentence, never to a
   key. An unknown language resolves as English. A calendar date, a timestamp, and a
   relative time are formatted with `Intl` for `en` or `pt-PT`. A due date stays a
   calendar date: the language changes the words, not the day. There is no new
   dependency and no locale routing. URLs stay as they are. List order stays as it is,
   including code-unit order for position keys and the ordering doc 0004 already
   requires.
7. **Screens ask the catalog.** Fixed copy, including category labels, priority, roles,
   and the sentences built from a record, comes from the catalog. Stored text is still
   rendered as stored. A failure on the page uses the catalog sentence for the **problem
   code**. A field error uses a catalog sentence for that failure. Neither shows `detail`
   or the validation `message`. The problem body on the wire does not change.
8. **Parity for this catalog.** When this track is finished, every English sentence in
   the catalog has a European Portuguese sentence. The test that compares the two
   catalogs' keys stays. A later sentence therefore is not done until both languages
   have it. Doc 0010 decision 12 still describes the reader: a missing Portuguese
   sentence shows the English one, never a key. The test is stricter than that
   decision's permission to land English first, and it is the decision of this track, so
   the catalog cannot drift unnoticed.

## Testing decisions

A good test checks behaviour through a public interface: the sentence a language
resolves to, the account operation's response and its **audit log** row, and what a
person sees in the browser. It does not pin the shape of a dictionary or the internals
of cookie parsing.

The owner agreed three seams on 2026-12-05:

1. **Catalog.** The public resolve and the date, time, and relative-time formatting.
   Catches: English as the source; European Portuguese for every sentence the catalog
   ships; a missing sentence resolving to English and never to a key; one sentence with
   a place for a name, a number, or a date, including a plural; `en` and `pt-PT`
   formatting; an unknown language reading as English. Misses: whether a screen calls
   it. Expected dates are built with the same `Intl` call, not with the machine's
   locale and not as hand-written strings.
2. **The caller's account.** The existing profile integration tests, against
   PostgreSQL. Catches: the language stored on the account; only the two values; an
   account that already exists reading as English; the people list and any other
   account not receiving it; an agent's response not receiving it; an **audit log** row
   with the caller as actor; no row when the value does not change. Misses: the page,
   and `Accept-Language`.
3. **One browser journey.** Prior art is the profile journey and the sign-in journey.
   Catches: a signed-out first response already in the browser's language; the choice
   sticking on the next request; the account winning after sign-in and not being
   overwritten by the cookie; the profile switch changing the open page; a stored column
   name staying put while a category label changes; the people list not showing the
   language; the document language matching the page. Misses: sentence by sentence
   (seam 1) and the **audit log** row (seam 2).

Component tests that already assert English copy stay on English, the default. They are
not retold once per language. A test that today builds a timestamp with the runtime's
default locale is updated to expect the interface language, which in those tests is
English.

## In scope

- The account field, its migration, and the caller's own account operation.
- The profile switch, the signed-out cookie, and `Accept-Language` on sign-in, setup,
  and the invitation page.
- The two catalogs, the resolve and format interface, and every current screen asking
  them for fixed copy, dates, times, relative times, activity sentences, problem-code
  sentences, and field errors.
- The document language.
- The three seams above, and the English tests that must move off the runtime locale.

## Out of scope

- Brazilian Portuguese, and any language beyond the two.
- One language for the whole install.
- Translating stored text, or giving the seeded columns a different name per reader.
- Changing the problem body, the OpenAPI prose, or the MCP server's text.
- A time-zone preference, numeral grouping, and currency.
- Notifications.
- A live-sync event for the language.
- A new dependency, or locale routing, or a language in the URL.
- The app tour (WT-14). If its script quotes interface copy, it follows this track; this
  track does not rewrite it.
- The work-items. `/to-tickets` splits this track.

## Work-items

Statuses live on each work-item. WI-180 to WI-189 can run in parallel once WI-179
is done. They share the catalog, so parallel branches conflict there.

| Item                                                             | Title                                                       | Depends on                                                   |
| ---------------------------------------------------------------- | ----------------------------------------------------------- | ------------------------------------------------------------ |
| [WI-179](../work-items/WI-179-profile-interface-language.md)     | The profile speaks the interface language                   | none                                                         |
| [WI-180](../work-items/WI-180-signed-out-interface-language.md)  | Sign-in, setup, and the invitation follow the browser       | [WI-179](../work-items/WI-179-profile-interface-language.md) |
| [WI-181](../work-items/WI-181-shell-and-home-language.md)        | The shell and the home follow the interface language        | [WI-179](../work-items/WI-179-profile-interface-language.md) |
| [WI-182](../work-items/WI-182-board-and-backlog-language.md)     | The board and the backlog follow the interface language     | [WI-179](../work-items/WI-179-profile-interface-language.md) |
| [WI-183](../work-items/WI-183-task-list-and-filters-language.md) | The task list and the filters follow the interface language | [WI-179](../work-items/WI-179-profile-interface-language.md) |
| [WI-184](../work-items/WI-184-task-page-language.md)             | The task page follows the interface language                | [WI-179](../work-items/WI-179-profile-interface-language.md) |
| [WI-185](../work-items/WI-185-activity-language.md)              | Activity follows the reader's interface language            | [WI-179](../work-items/WI-179-profile-interface-language.md) |
| [WI-186](../work-items/WI-186-projects-language.md)              | Projects follow the interface language                      | [WI-179](../work-items/WI-179-profile-interface-language.md) |
| [WI-187](../work-items/WI-187-epics-language.md)                 | Epics follow the interface language                         | [WI-179](../work-items/WI-179-profile-interface-language.md) |
| [WI-188](../work-items/WI-188-sprints-language.md)               | Sprints follow the interface language                       | [WI-179](../work-items/WI-179-profile-interface-language.md) |
| [WI-189](../work-items/WI-189-people-teams-agents-language.md)   | People, teams, and agents follow the interface language     | [WI-179](../work-items/WI-179-profile-interface-language.md) |
| [WI-190](../work-items/WI-190-interface-language-exit.md)        | The interface-language catalog is complete                  | WI-180 to WI-189                                             |

## Exit criteria

- Doc 0010 holds, each decision covered by one of the three seams.
- Every English sentence in the catalog has European Portuguese, and the key comparison
  fails on a gap.
- A person can switch on the profile and see the open page follow, and a signed-out page
  can follow the browser, in the browser journey.
- The caller's account operation stores the language, hides it from everyone else, and
  audits a real change.
- The quality gate passes. No new dependency.
