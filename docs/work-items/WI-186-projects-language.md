# WI-186 — Projects follow the interface language

- Status: Done (with WT-22, approved by the owner on 2026-12-05; done on 2026-12-06)
- Work-track: [WT-22](../work-tracks/WT-22-interface-language.md)
- Depends on: [WI-179](WI-179-profile-interface-language.md)
- Work-spec: [WS-186](../work-specs/WS-186-projects-language.md)

## What to build

The projects list and a project's settings follow the reader's **interface language** in
their fixed copy. The project's name, its column names, and its label names stay as stored.

## Acceptance criteria

- [x] The projects list and the settings page, including column and label chrome, follow
      the interface language.
- [x] The words for a column category follow the interface language. The column's own name
      stays stored, including the three names a new project starts with.
- [x] A project name and a label name stay stored. Dates follow the interface language and
      a calendar date does not move.
- [x] A failure on these pages shows the catalog sentence for the **problem code**, not the
      API `detail`.
- [x] A missing Portuguese sentence shows the English sentence, never a key.

## Notes

Shares the catalog with the other items that depend only on WI-179. Parallel work on those
items will conflict there.
