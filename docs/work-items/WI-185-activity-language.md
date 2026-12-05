# WI-185 — Activity follows the reader's interface language

- Status: Approved (with WT-22, approved by the owner on 2026-12-05)
- Work-track: [WT-22](../work-tracks/WT-22-interface-language.md)
- Depends on: [WI-179](WI-179-profile-interface-language.md)
- Work-spec: WS-185 (once written)

## What to build

The sentences the app builds for a task's activity follow the reader's **interface
language**. A title or a column name inside one of those sentences stays as it was stored.
The relative time follows the language too.

## Acceptance criteria

- [ ] Each activity sentence, including one with a count, is one sentence in the reader's
      interface language, with a place for the stored text and the time.
- [ ] A task title and a column name quoted in the sentence stay as stored, in both
      languages.
- [ ] The relative time, and the full time offered beside it, follow the interface language.
      The time zone stays the browser's.
- [ ] Switching language rebuilds the sentences already on the page. It does not rewrite
      what was stored.
- [ ] A missing Portuguese sentence shows the English sentence, never a key.

## Notes

Shares the catalog with the other items that depend only on WI-179. Parallel work on those
items will conflict there.
