# WI-180 — Sign-in, setup, and the invitation follow the browser

- Status: Done (with WT-22, approved by the owner on 2026-12-05; done on 2026-12-06)
- Work-track: [WT-22](../work-tracks/WT-22-interface-language.md)
- Depends on: [WI-179](WI-179-profile-interface-language.md)
- Work-spec: [WS-180](../work-specs/WS-180-signed-out-interface-language.md)

## What to build

Sign-in, first-time setup, and the invitation page come back in the browser's language
when that language is English or European Portuguese, and in English otherwise. A switch
on those pages sticks for the next request. Signing in or finishing setup does not copy
the choice onto the account.

## Acceptance criteria

- [x] The first response of those three pages follows `Accept-Language`. `pt` and `pt-PT`
      are European Portuguese. `en` is English. `pt-BR` and any other language are English.
- [x] The switch says "English" and "Português" and updates the open page at once. The next
      request is already in the chosen language, with no flash of the other.
- [x] A stored choice other than the two languages is ignored, and the page is English.
      The choice overrides `Accept-Language`.
- [x] Signing in, and finishing setup, does not write the choice onto the account. The
      admin created by setup, and a person who signs in, stay English until they change
      the profile.
- [x] The fixed copy of these three pages comes from the catalog. There is no new operation
      for the choice.

## Notes

Shares the catalog with the other items that depend only on WI-179. Parallel work on those
items will conflict there.
