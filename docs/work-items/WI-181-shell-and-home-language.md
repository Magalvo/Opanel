# WI-181 — The shell and the home follow the interface language

- Status: Done (with WT-22, approved by the owner on 2026-12-05; done on 2026-12-06)
- Work-track: [WT-22](../work-tracks/WT-22-interface-language.md)
- Depends on: [WI-179](WI-179-profile-interface-language.md)
- Work-spec: [WS-181](../work-specs/WS-181-shell-and-home-language.md)

## What to build

The navigation, the account menu, and the home page follow the signed-in person's
**interface language**, including the dates they show. Names that were stored stay as
they were written.

## Acceptance criteria

- [x] Navigation, the account menu, and the home page show their fixed copy in the person's
      interface language, and in English when that is the account's language.
- [x] Dates and relative times on the home follow the interface language. The document
      language matches the page.
- [x] A stored name on the home stays as stored. List order does not change with the
      language.
- [x] A missing Portuguese sentence on these pages shows the English sentence, never a key.

## Notes

Shares the catalog with the other items that depend only on WI-179. Parallel work on those
items will conflict there.
