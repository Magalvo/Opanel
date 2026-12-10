# WI-231 — Journeys load every page of a paged list

- Status: Done (approved with WS-231 by the owner on 2026-12-10; done on 2026-12-10)
- Work-track: none (a small change)
- Depends on: none
- Work-spec: [WS-231](../work-specs/WS-231-e2e-paged-lists.md)

## What to build

Playwright journeys that look for a row in a paged list (`/projects`, `/people`, pages of 50)
pass alone and fail in the full run once the shared end-to-end database holds more than 50
rows, and their absence checks pass for the wrong reason. The helpers that load every page
are private to two spec files. After this item, one shared module in `tests/e2e/` loads every
page of these lists, and the journeys that look for a row use it.

Today `accessibility.spec.ts` › "avatars have no accessibility violations" fails this way:
its new person is not on the first page of `/people`. The WS-206 retro (WI-206) found the
same failure in its new restricted-project journey and proposed this shared module.

## Acceptance criteria

- [x] One module in `tests/e2e/` exports `showEveryProject(page)` and `showEveryone(page)`.
      Each waits for its list to be on screen before it reads "Load more", then clicks
      "Load more" until it is gone, each click waiting for the page it asked for.
- [x] `projects.spec.ts` and `people.spec.ts` import them; neither file keeps a copy.
- [x] The avatars journey in `accessibility.spec.ts` loads every page of `/people` before it
      looks for its person, in both colour schemes.
- [x] The avatars journey passes alone against an end-to-end database that already holds
      more than 50 accounts, and in a full `pnpm test:e2e` run.
- [x] `CODING_STANDARDS.md` says that a journey looking for a row of a paged list, or for
      its absence, loads every page first with the shared module (question 2 of WS-231).

## Notes

- From the WS-206 retro ("Follow-ups") and the full run of 2026-12-10.
- Test code only: no application code, schema or API change.
