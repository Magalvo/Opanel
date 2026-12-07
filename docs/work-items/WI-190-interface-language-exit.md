# WI-190 — The interface-language catalog is complete

- Status: Done (with WT-22, approved by the owner on 2026-12-05; done on 2026-12-07)
- Work-track: [WT-22](../work-tracks/WT-22-interface-language.md)
- Depends on: [WI-180](WI-180-signed-out-interface-language.md),
  [WI-181](WI-181-shell-and-home-language.md),
  [WI-182](WI-182-board-and-backlog-language.md),
  [WI-183](WI-183-task-list-and-filters-language.md),
  [WI-184](WI-184-task-page-language.md), [WI-185](WI-185-activity-language.md),
  [WI-186](WI-186-projects-language.md), [WI-187](WI-187-epics-language.md),
  [WI-188](WI-188-sprints-language.md),
  [WI-189](WI-189-people-teams-agents-language.md)
- Work-spec: [WS-190](../work-specs/WS-190-interface-language-exit.md)

## What to build

Every sentence the catalog ships in English has European Portuguese, and one journey
through the app shows the **interface language** working across the pages the earlier
items own. A missing key still cannot reach the page: the comparison of the two catalogs
fails first.

## Acceptance criteria

- [x] Every English key in the catalog has a European Portuguese sentence. The comparison
      of the keys fails when one is missing.
- [x] One browser journey, as a signed-in person and once signed out, shows a signed-out
      page already in the browser's language, the profile switch updating the open page,
      a stored column name unchanged while a category label changes, the people list
      without anyone's interface language, and the document language matching the page.
- [x] A sentence added with no Portuguese sentence does not show a key. The key comparison
      is what keeps that gap from shipping (WT-22 decision 8).
- [x] No new dependency, and no language in the URL.

## Notes

This is the exit of WT-22. It does not reopen doc 0010.
