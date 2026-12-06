# WI-179 — The profile speaks the interface language

- Status: Done (with WT-22, approved by the owner on 2026-12-05; done on 2026-12-06)
- Work-track: [WT-22](../work-tracks/WT-22-interface-language.md)
- Depends on: none
- Work-spec: [WS-179](../work-specs/WS-179-profile-interface-language.md)

## What to build

A signed-in person sets their **interface language** on their profile, English or European
Portuguese, and that page follows at once. The account holds the choice. The rest of the
app still shows the English copy it shows today. This is the slice the later items build on:
the catalog can resolve a sentence and format a date, and only the caller's own account
operation reads or writes the language.

## Acceptance criteria

- [x] A person of any role reads their interface language from their own account and can set
      it to English or European Portuguese. An account that already exists reads as English.
- [x] An agent's own account response has no interface language. The people list does not
      include it, and an Admin cannot set someone else's.
- [x] A value other than the two languages is rejected and nothing is stored.
- [x] Setting the language it already holds writes no **audit log** row. A real change
      writes one, with that person as the actor and the old and new codes.
- [x] The profile offers "English" and "Português". Choosing one updates the open page at
      once, including the document language. If the save fails, the page returns to the
      language the account still holds.
- [x] Another tab of the same person picks the change up when the tab becomes visible,
      without a manual reload. No other person's open page changes.
- [x] A sentence resolves for a language, with a place for a name, a number, or a date, and
      a plural where there is a count. A missing Portuguese sentence is the English one,
      never a key. An unknown language reads as English. A calendar date, a timestamp, and
      a relative time format for `en` or `pt-PT`, and a due date stays the same calendar day.
- [x] Screens this item does not own still show their current English copy.

## Notes

Human sign-in does not read or write the new column. There is no new dependency.
