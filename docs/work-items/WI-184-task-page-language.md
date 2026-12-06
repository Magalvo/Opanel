# WI-184 — The task page follows the interface language

- Status: Done (with WT-22, approved by the owner on 2026-12-05; done on 2026-12-06)
- Work-track: [WT-22](../work-tracks/WT-22-interface-language.md)
- Depends on: [WI-179](WI-179-profile-interface-language.md)
- Work-spec: [WS-184](../work-specs/WS-184-task-page-language.md)

## What to build

The task page's fixed copy follows the reader's **interface language**: priority, the due
date, validation, and the sentence for a **problem code**. The title, the description, and
anything else that was stored stay as written. Activity sentences are WI-185.

## Acceptance criteria

- [x] Priority, roles, field labels, buttons, empty states, and the other fixed copy on the
      task page follow the interface language.
- [x] The due date follows the interface language and stays the same calendar day. Other
      timestamps on the page, apart from the activity, follow it too.
- [x] A failure on the page shows the catalog sentence for that **problem code**, not the
      API `detail`. A field error shows a catalog sentence, not the validation `message`
      from the wire.
- [x] The title, the description, a label name, and a column name stay as stored.
- [x] A missing Portuguese sentence shows the English sentence, never a key.

## Notes

Shares the catalog with the other items that depend only on WI-179. Parallel work on those
items will conflict there. Does not own the activity sentences.
