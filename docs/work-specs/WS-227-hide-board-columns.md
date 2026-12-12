# WS-227 — Hide and show board columns

- Status: Done (within WT-30, approved on 2026-12-12; done on 2026-12-12)
- Work-item: [WI-227](../work-items/WI-227-hide-board-columns.md)
- Canonical docs: [0002](../canonical/0002-realtime-sync.md),
  [0003](../canonical/0003-task-management.md), [0004](../canonical/0004-api-conventions.md)

## Approach

A person's hidden columns are a personal preference kept on the server (WT-30 decision 1).
The board loads them with its columns and leaves the hidden ones out of what it draws; the
shared columns, tasks and live sync are untouched (decision 6). Everything below follows the
six implementation decisions of WT-30; the choices they left open are settled here.

1. **Table.** `hidden_board_columns`: one row per person and hidden column. The board is the
   column's project, so the row needs no project of its own: a column belongs to exactly one
   project. Both references cascade on delete, so deleting a column deletes the preferences
   naming it (decision 5) with no service code.
2. **Endpoint.** `/api/v1/projects/{projectId}/hidden-columns`, `GET` and `PUT`, both with
   the body `{ columnIds: uuid[] }`, ids in shared board order (decision 5: shown columns
   come back in their place). `PUT` replaces the caller's whole set for that board. Access is
   `projects:read`, session only: an agent, which signs in by token, gets `403` from
   `route()` (decision 3), and the service refuses any non-human actor too. Reachability is
   `getProject`'s, so a person who cannot see the project gets its usual `404` (decision 2).
3. **Rules on `PUT`.** Duplicate ids count once. An id that is not a column of this project
   is `400 invalid_request` on `columnIds.N`. A set that names every column is
   `400 invalid_request` on `columnIds` (decision 5): it is a request the board cannot
   satisfy, not a conflict with another writer, and needs no new problem code. The write
   locks the caller's account row (`for no key update`), so one person's writes run one at a
   time, and the project's columns `for share`, so a column created or deleted meanwhile
   cannot slip past the check. Reachability is `findProjectRef`'s, the same check and `404`
   as `getProject`. Any person who can see the board may write, a Viewer included (decision
   2). An archived project still accepts the preference: it changes nothing shared.
4. **Rules on `GET`.** A column created after the choice is not in the set, so it shows
   (decision 5). If deleted columns leave the set naming every remaining column, `GET`
   answers an empty set: at least one column always shows.
5. **Audit.** `account.hidden_columns_changed`, entity `account`, entity id the caller, data
   `{ projectId, from, to }`: the stored column ids before and after, in board order, only
   when what is stored changes (decision 4, as `account.interface_language_changed`).
6. **Interface.** A "Columns" menu above the board, beside the filter bar, always present
   once the board is loaded: one checkbox item per column in shared order, checked when
   shown. Unchecking hides, checking shows. The last checked item is disabled (decision 5).
   Its button says how many are hidden. It is a Radix dropdown, so it works by keyboard and
   at narrow widths. A change is applied at once and saved, each save after the one before;
   a failed save puts the last saved set back and says so in the board's status region. The card menu's "Move to" lists only
   shown columns, so a card is never sent out of sight by a menu.

## Files

| Path                                                                           | Change                               |
| ------------------------------------------------------------------------------ | ------------------------------------ |
| `src/server/db/schema/hidden-board-columns.ts`                                 | create (the table)                   |
| `src/server/db/schema/index.ts`                                                | modify (export it)                   |
| `src/server/db/migrations/0033_hidden_board_columns.sql` and meta              | create (generated)                   |
| `src/lib/schemas/hidden-columns.ts`                                            | create (Zod schemas, two contracts)  |
| `src/lib/openapi/contracts.ts`                                                 | modify (register the contracts)      |
| `src/lib/schemas/audit.ts`                                                     | modify (the new action)              |
| `src/server/services/hidden-columns.ts`                                        | create (read and replace)            |
| `src/server/auth/testing.ts`                                                   | modify (`apiRequest` sends `PUT`)    |
| `src/server/services/project-access.integration.test.ts`                       | modify (classify the two functions)  |
| `src/app/api/v1/projects/[projectId]/hidden-columns/route.ts`                  | create                               |
| `src/app/api/v1/projects/[projectId]/hidden-columns/route.integration.test.ts` | create                               |
| `src/components/board/hidden-columns.tsx`                                      | create (hook and the "Columns" menu) |
| `src/components/board/board.tsx`                                               | modify (filter the drawn columns)    |
| `src/lib/i18n/messages/board.ts`                                               | modify (en and pt-PT sentences)      |
| `tests/e2e/hidden-columns.spec.ts`                                             | create                               |
| `src/components/board/board.test.tsx`, `test-data.ts`                          | modify (the menu, unit level)        |
| `docs/api/openapi.json`                                                        | modify (generated)                   |
| `docs/canonical/0003-task-management.md`                                       | modify (section 5: one bullet)       |
| `CHANGELOG.md`                                                                 | modify                               |

## Data model changes

Migration `0033_hidden_board_columns`: table `hidden_board_columns` with `account_id uuid`
(references `accounts`, cascade), `column_id uuid` (references `columns`, cascade),
`created_at timestamptz default now()`, primary key `(account_id, column_id)`, and an index
on `column_id` for the cascade.

## API contract

- `GET /api/v1/projects/{projectId}/hidden-columns` → `200 { columnIds }`; `404` for a
  project the caller cannot see.
- `PUT /api/v1/projects/{projectId}/hidden-columns`, body `{ columnIds }` → `200` with
  `{ columnIds }` as saved, in board order; `400` for an unknown column or every column;
  `404` as `GET`.
- Schema `HiddenColumns` = `{ columnIds: uuid[] }`, strict. Access: `projects:read`, session
  only (`401` signed out, `403` for a token).

## Seams

- **The route handlers** (integration, real PostgreSQL), as the track's testing decisions
  ask: scope per person and per board, the refusal to hide every column, `403` for an
  agent, `404` for a project the caller cannot see, the audit row, a deleted column, a new
  column. Misses the interface.
- **The service** through `project-access.integration.test.ts`'s classification: catches a
  new export left unclassified.
- **The board in a browser** (Playwright), two people: persistence after reload, the
  other person's board unchanged, restoration in shared order, the last column disabled,
  keyboard use at a narrow width. Misses nothing the route tests cover.
- The existing board unit and live-sync tests stay as they are and must still pass: the
  personal filter does not reach the shared state.

## Test plan (written first, in this order)

| #   | Level       | Test                                                                                                                                                                                                               | Covers criterion |
| --- | ----------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------- |
| 1   | integration | route: `GET` is empty at first; `PUT` saves, `GET` returns it in board order                                                                                                                                       | 1, 4             |
| 2   | integration | route: another person and another board keep their own (empty) set                                                                                                                                                 | 1                |
| 3   | integration | route: hiding every column is `400`; an id of another project is `400`                                                                                                                                             | 5                |
| 4   | integration | route: an agent token gets `403`; a person who cannot see a restricted project gets `404`                                                                                                                          | 4                |
| 5   | integration | route: a change writes one `account.hidden_columns_changed` row; the same set writes none                                                                                                                          | 4                |
| 6   | integration | route: a deleted column leaves the set; a new column is not in it; tasks and columns unchanged                                                                                                                     | 3, 5             |
| 7   | integration | route: when deletions leave every remaining column hidden, `GET` answers an empty set                                                                                                                              | 2, 5             |
| 7b  | integration | route (from the code review): a Viewer may hide columns; five concurrent writes by one person all answer `200` and audit one chain; showing all after deletions is audited as stored                               | 1, 4             |
| 7a  | unit (ui)   | `board.test.tsx`: the menu hides and shows a column and sends the set; starts from the saved set; disables the last shown; a failed save shows the column again and says so; a card's menu offers no hidden column | 2, 3             |
| 8   | e2e         | two people: one hides a column, reloads, still hidden; the other sees every column                                                                                                                                 | 1, 3             |
| 9   | e2e         | restoring puts the column back in its place; the last shown column's item is disabled; by keyboard at 400px wide                                                                                                   | 2                |
| 10  | gate        | `pnpm check`, `pnpm test`, `pnpm test:e2e`                                                                                                                                                                         | all              |

## Risks and open questions

None for the owner. Risk: a person with the board open in two tabs sees a change in the
other tab only after a reload (decision 6, accepted).

## Deviations

- **Files.** The contracts are registered in `src/lib/openapi/contracts.ts` (not
  `src/lib/schemas/openapi.ts`), the generated document is `docs/api/openapi.json`, and the
  service is tested through the route only (no service test file). `apiRequest` in
  `src/server/auth/testing.ts` learned `PUT`. Doc 0003 section 5 gained one bullet. The
  table above is corrected.
- **Unit tests added** (row 7a): the menu's behaviour at the UI seam, beside the existing
  board tests, so a failure is found before the browser run. The existing board tests now
  answer the new `GET` with an empty set in their `beforeEach`; no assertion changed.
- **Code review fixes** (section 3, 5 and 6 corrected above): the write now also locks the
  caller's account row, the audit's `from` is what was stored (it was the set the board
  used, which differs once deletions leave every column hidden), and the hook sends saves
  one after another and keeps its state per board.
- **An existing test narrowed, for the owner to confirm.**
  `src/app/api/v1/viewer-writes.integration.test.ts` ("gets 403 forbidden from every one of
  them") checks that a Viewer gets `403` from every non-`GET` endpoint under the WT-03
  paths. The new `PUT` is under `/api/v1/projects`, but WT-30 decision 2 lets anyone who
  can see the board use it, a Viewer included, and it changes nothing shared. The test now
  leaves it out through a named `PERSONAL_WRITES` list; no other endpoint is affected, and
  test 7b proves a Viewer may use it.
- **`src/lib/schemas/audit.test.ts`**: the action count goes from 52 to 53, and the test
  names the new action, as each new action does.

## Implementation record

- **Reproduced first:** nothing was broken before; the feature is new. From the code review,
  five concurrent `PUT`s by one person answered `[500, 500, 200, 200, 200]` (primary key
  violation), and showing every column after deletions wrote no audit row; both failed in
  `52dc954` before the fix in `c92175e`.
- **Red:** `aa0572d` (route tests: the module did not exist, the whole file failed);
  `7dc2ea7` (4 of 49 board unit tests failed); `52dc954` (2 route tests). The two
  Playwright tests were written after the menu and passed on their first run; they were
  not seen failing.
- **Existing tests changed:** `src/lib/schemas/audit.test.ts` (count 52 to 53, names the
  action); `src/app/api/v1/viewer-writes.integration.test.ts` (leaves the personal `PUT`
  out, see Deviations); `src/components/board/board.test.tsx` (`beforeEach` answers the new
  `GET`); `src/server/services/project-access.integration.test.ts` (classifies the two new
  service functions as humans only, with project reachability).
- **Quality gate:** `b23920a`: `pnpm check` failed on format (migration meta and this
  file), fixed in `6a6309f`. `6a6309f`: `pnpm test` 4 failed of 4538, the audit count, the
  Viewer test, and the two review tests that were added while it ran; fixed in `c92175e`.
  `375aaff` (`main` had not moved): `pnpm check` passed, `pnpm test` 4540 passed,
  `pnpm test:e2e` 194 passed, 1 failed: `live-board.spec.ts` "a card moved in one browser
  moves in the other" waited out its 2 s poll. Alone, with `--repeat-each 3`, the spec passed
  26 of 26; CI runs it again.

## Follow-ups

Found while implementing; `/retro` was not run by this session (it starts only when a person
types it), so these are not its proposals.

- `tests/e2e/live-board.spec.ts` "a card moved in one browser moves in the other" polls for
  2 s; under the full local run it timed out once and passed 26 of 26 alone (run). Its
  timeout could follow the other live specs'. Not changed here (hard rule 10).
- `apiRequest` in `src/server/auth/testing.ts` lists its methods by hand; this item added
  `PUT`. Typing it from `HttpMethod` would end such edits (read only).
- The two Playwright tests passed on their first run; nothing checks that an e2e spec was
  seen failing (process, read only).
- `tests/e2e/projects.spec.ts:38` ("a Manager creates a project, edits it and its columns,
  and archives it") fails in CI now and then: after Save, the status shows "Someone else
  changed this project. Saving will show their version first." instead of "Saved.". The
  page's own `project.changed` event reaches `src/components/projects/details-section.tsx`
  while its listener still holds the old version and `dirty`, so it reads its own save as
  someone else's. Seen on PR #279 (run 48974307347, both tries) and before WI-227 on
  `docs/follow-up-wi-233` (run 48824082469, passed on retry). Not caused by this item; not
  fixed here (hard rule 10). Read and run in CI only; passes locally.
