# WI-202 — The last English left in a Portuguese interface

- Status: Done (with WS-202, approved by the owner on 2026-12-09; done on 2026-12-09)
- Work-track: none (a small change after WT-22; doc 0010 is the context)
- Depends on: none
- Work-spec: [WS-202](../work-specs/WS-202-interface-language-gaps.md)

## What to build

WT-22 is done, but some text still reaches a Portuguese interface in English or in an
English form, and the owner still sees it (2026-12-09). Read on `main` that day: the
sidebar's "Toggle sidebar", the hidden "Close" of every dialog and sheet, story points
written "0.5" on the board card and the task list, and Next's default not-found and error
pages. After this item each of these follows the interface language. WS-202 section 1
lists what was checked, including the WT-22 follow-ups that are no longer gaps.

## Acceptance criteria

- [x] The sidebar's toggle and rail, and the close button of every dialog and sheet, are
      named in the interface language; without a language provider they stay English.
- [x] Story points read "0,5" on the board card and the task list in Portuguese, as on the
      task page, and "0.5" in English.
- [x] A wrong address shows a not-found page, and a page that fails shows an error page
      with "Try again", both in the interface language (the browser's when signed out),
      with a matching `<html lang>`.
- [x] Every new English sentence has a European Portuguese one (the catalog comparison).
- [x] Each criterion is covered by a test written first; the full quality gate passes.

## Notes

- 2026-12-09, owner: finish the known gaps of WT-22 in one item.
- WS-202 drafts the Portuguese sentences for the owner's review, and asks whether to
  change the shadcn components themselves (recommended) or pass the words from callers.
