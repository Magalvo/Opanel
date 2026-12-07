# WI-187 — Epics follow the interface language

- Status: Done (with WT-22, approved by the owner on 2026-12-05; done on 2026-12-07)
- Work-track: [WT-22](../work-tracks/WT-22-interface-language.md)
- Depends on: [WI-179](WI-179-profile-interface-language.md)
- Work-spec: [WS-187](../work-specs/WS-187-epics-language.md)

## What to build

The epics page follows the reader's **interface language**. An epic's title stays as it
was written. Its dates change words with the language and stay the same calendar days.

## Acceptance criteria

- [x] The epics page's fixed copy, including empty states and dialogs, follows the
      interface language.
- [x] An epic title and any other stored text stay stored.
- [x] Epic dates follow the interface language and stay the same calendar days. "Today"
      stays on the browser's time zone.
- [x] A failure on the page shows the catalog sentence for the **problem code**, not the
      API `detail`.
- [x] A missing Portuguese sentence shows the English sentence, never a key.

## Notes

Shares the catalog with the other items that depend only on WI-179. Parallel work on those
items will conflict there.
