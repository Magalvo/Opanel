# WI-183 — The task list and the filters follow the interface language

- Status: Approved (with WT-22, approved by the owner on 2026-12-05)
- Work-track: [WT-22](../work-tracks/WT-22-interface-language.md)
- Depends on: [WI-179](WI-179-profile-interface-language.md)
- Work-spec: [WS-183](../work-specs/WS-183-task-list-and-filters-language.md)

## What to build

The task list and its filters follow the reader's **interface language**. A filter on a
category uses the category's words. A filter on one column uses that column's stored name.

## Acceptance criteria

- [ ] The list's fixed copy, including empty states and column headings the app writes,
      follows the interface language.
- [ ] A category filter shows the category's words in the interface language. A filter on
      one column shows the stored column name, or "Backlog" from the catalog when the task
      has no column.
- [ ] Dates in the list follow the interface language. Stored titles and names stay stored.
- [ ] The order of the list does not change with the language.
- [ ] A missing Portuguese sentence shows the English sentence, never a key.

## Notes

Shares the catalog with the other items that depend only on WI-179. Parallel work on those
items will conflict there.
