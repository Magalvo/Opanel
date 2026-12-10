# WI-204 — A problem reads the same on every page

- Status: Approved (with WS-204, approved by the owner on 2026-12-10)
- Work-track: none (a small change after WT-22; doc 0010 decision 11 is the context)
- Depends on: none
- Work-spec: [WS-204](../work-specs/WS-204-problem-sentence.md)

## What to build

Each page maps the problem codes it expects to its own sentences, so one problem has
several keys (four for an archived project) and a code a page did not list falls back to a
generic sentence. After this item, one module gives every problem code its sentence in the
reader's interface language, and a page only names the sentences that differ.

## Acceptance criteria

- [ ] Every problem code in the Problem catalogue has a Problem sentence in English and
      European Portuguese; a code added to the catalogue without one fails typecheck.
- [ ] A page that meets a problem shows that code's Problem sentence unless the page names
      its own sentence for that code; a failure with no problem code shows the page's own
      fallback sentence.
- [ ] An archived project reads the same sentence on the board, backlog, sprints, epics,
      task page and project settings, from one catalog key.
- [ ] The per-page maps from codes to sentences are gone: `explain`/`MESSAGES` in the
      columns and labels sections, `failureKey`, `startFailure`, `deleteFailure`,
      `tokenFailureKey` and `sprintRuleSentence`.
- [ ] What a page does about a problem (closing a dialog, marking the project archived,
      putting the error on a field) is unchanged.
- [ ] Each criterion is covered by a test written first; the full quality gate passes.

## Notes

- 2026-12-10, owner: from the architecture review of that day (candidate 2), grilled in
  the same session. Decisions in WS-204 "Approach".
