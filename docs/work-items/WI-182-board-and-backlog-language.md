# WI-182 — The board and the backlog follow the interface language

- Status: Done (with WT-22, approved by the owner on 2026-12-05; done on 2026-12-06)
- Work-track: [WT-22](../work-tracks/WT-22-interface-language.md)
- Depends on: [WI-179](WI-179-profile-interface-language.md)
- Work-spec: [WS-182](../work-specs/WS-182-board-and-backlog-language.md)

## What to build

The board and the backlog follow the reader's **interface language** in their fixed copy,
while a column keeps the name that was stored. Two people on the same board see different
chrome and the same titles, the same column names, and the same order.

## Acceptance criteria

- [x] Empty states, overdue, and the other fixed copy follow the interface language.
- [x] The words for the categories `todo`, `in_progress`, and `done` follow the interface
      language, even when the column seeded for that category is still titled "To do",
      "In progress", or "Done".
- [x] A column title, a card title, and any other stored text stay as stored.
- [x] A due date changes its words with the language and stays the same calendar day.
      "Today" and overdue stay on the browser's time zone.
- [x] Card order and column order do not change with the language.

## Notes

Shares the catalog with the other items that depend only on WI-179. Parallel work on those
items will conflict there.
