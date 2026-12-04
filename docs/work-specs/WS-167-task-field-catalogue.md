# WS-167 — One catalogue of task fields, and one task history writer

- Status: Done (approved within WT-20; done on 2026-12-04)
- Work-item: [WI-167](../work-items/WI-167-task-field-catalogue.md)
- Canonical docs: [0003 task management](../canonical/0003-task-management.md) section 9,
  [0004 API conventions](../canonical/0004-api-conventions.md) section 8

## Approach

WT-20 decisions 2 to 5 and 9 apply as written. This spec settles what the track leaves to
this item.

**What the code does today**, checked with one-off scripts on `origin/main` (a83fe43):

- `rg "insert(taskEvents)"` outside tests finds three writers: `task-events.ts:35` (the
  shared writer), `labels.ts:256` (label deletion) and `sprint-placement.ts:452`
  (`recordPlaceChanges`). `rg task_events` outside tests, migrations and the schema finds
  only `activity.ts` reading. No raw-SQL insert exists.
- The history `field` values written by services: the twelve names of `EDITABLE`
  (`tasks.ts` 1109-1122, through its loop), `labels` (`tasks.ts:1270`, `labels.ts:261`),
  `sprintId` (`sprint-placement.ts:445`), `epicId` (`tasks.ts:492`, `tasks.ts:1542`) and
  `parentId` (`tasks.ts:1532`). So the recorded names are the twelve plus `labels`.
- `recordPlaceChange`/`applyPlaces` callers and their `movedFirst`: `applyPlaces` at
  `sprint-placement.ts` 516, 620 and 706 (`true`); `moveTask` (`tasks.ts:1424`, `true`);
  `restoreTask` (`tasks.ts:1547`, `true`); `syncSubtaskSprints` (`tasks.ts:551`, `false`);
  `unscheduleSprintTasks` (`sprint-placement.ts:346`, `false`); `updateTask`
  (`tasks.ts:1277`, `true`, but given the old sprint as the new one, the sprint being
  written earlier by the `EDITABLE` loop). `unscheduleSprintTasks` serves only deleting a
  planned sprint (`sprints.ts:370-372`), whose tasks are in the backlog and stay there, so
  it never writes a "moved" entry: its order is moot, and it takes the one order with the
  rest.
- With "moved" first on every path (the change below, made on a scratch copy), the whole
  integration project gave `Tests 3 failed | 1228 passed (1231)`: exactly the three tests
  listed under "Existing tests changed".

**The catalogue** is `src/lib/schemas/task-fields.ts`, with no server import. One object,
`TASK_FIELDS`, keyed by API name in the order history entries are recorded, each entry
`{ column, recorded, comparison, label, reference? }`, checked with `satisfies` against
`TaskFieldEntry` (every member but `reference` required, so an entry without a label does
not compile). `comparison` is `"exact"`, `"number"` (story points: equal when both are null
or their numbers are equal, so `"3.50"` and `3.5` match) or `"date"` (due date: equal on
the `YYYY-MM-DD` day, a `Date` or a string). `reference` names what the activity read
resolves an id to (`accounts`, `teams`, `epics`, `tasks`, `sprints`). Built from it, in the
same module:

- `TaskFieldName`, `TASK_FIELD_NAMES` (in order), `RECORDED_TASK_FIELDS`;
- `TaskHistoryField`: the recorded names plus `labels`, the one recorded field without a
  column of its own (the labels are rows of `task_labels`), and `TASK_HISTORY_FIELDS`;
- `TASK_HISTORY_LABELS: Record<TaskHistoryField, string>`, complete by its type;
- `historyFieldLabel(field)`, `fieldReference(field)` and `sameFieldValue(comparison, a, b)`
  for code that holds a history `field` read from the wire or the database (a string).

**Built from it:**

- `updateTask`'s new values are typed `Record<TaskFieldName, …>` (`satisfies`), so a new
  entry without a value fails to compile; its UPDATE's set list is the catalogue's columns
  with those values, and `column_id`, `position`, `version` and `updated_at` stay written by
  hand. Its history entries are the recorded fields whose values differ by their
  comparison, except `sprintId`, which the place change records after "moved" (below).
  `before[entry.column]` is typed against the task row, so a column the row lacks fails to
  compile.
- `services/activity.ts` drops `FIELD_KIND` for `fieldReference`.
- `activity-text.tsx` drops `FIELD_NAMES` for `historyFieldLabel`: a change the timeline
  cannot read now names the field by its label ("changed the team") instead of its API
  name ("changed the assigneeTeamId"). The six value fields it formats are the catalogue's
  fields with no reference, other than the description; the reference fields' nouns are
  their labels. No other sentence changes.
- `activity.ts` (schemas): the `field` description lists `TASK_HISTORY_FIELDS` and says
  more may be added; the values description names the reference fields from the
  catalogue, which adds `parentId` and `sprintId` (both already answered as `NamedRef`s,
  the parent's name its key). `field` stays `z.string().nullable()`.

**The one writer.** `task-events.ts` gains `recordTaskEvents(executor, events)`, one insert
for many entries (none when empty); `recordTaskEvent` calls it with one. `TaskEvent.field`
becomes `TaskHistoryField`. Label deletion and `recordPlaceChanges` build `TaskEvent`s and
call it. A unit test reads the source of `src/` and fails when a module other than
`task-events.ts` inserts into the history (`insert(taskEvents)` or `insert into
task_events`).

**One order.** `recordPlaceChange` and `applyPlaces` lose `movedFirst`; the place change is
always "moved", then "sprint changed". `updateTask` passes its new sprint to
`recordPlaceChange` and leaves `sprintId` out of its field entries, so an update's entries
are: the changed fields in catalogue order, `labels`, "moved", `sprintId`. That also moves
an update's `sprintId` entry after its `labels` entry (no test pins that pair).

**Docs.** Doc 0003 section 9 states the one writer, the catalogue's names and the order.
`GLOSSARY.md` already defines **Task history** (added with the track).

## Files

| Path                                                       | Change                                    |
| ---------------------------------------------------------- | ----------------------------------------- |
| `src/lib/schemas/task-fields.ts`                           | create: the catalogue                     |
| `src/lib/schemas/task-fields.test.ts`                      | create                                    |
| `src/lib/schemas/activity.ts`                              | modify: descriptions from the catalogue   |
| `src/lib/schemas/activity.test.ts`                         | modify: add the description test          |
| `src/server/services/task-events.ts`                       | modify: `recordTaskEvents`, typed `field` |
| `src/server/services/task-events.test.ts`                  | create: the one-writer check              |
| `src/server/services/tasks.ts`                             | modify: update from the catalogue, order  |
| `src/server/services/sprint-placement.ts`                  | modify: the writer, one order             |
| `src/server/services/labels.ts`                            | modify: the writer                        |
| `src/server/services/activity.ts`                          | modify: references from the catalogue     |
| `src/components/task/activity-text.tsx`                    | modify: labels from the catalogue         |
| `src/components/task/activity-text.test.tsx`               | modify: add the label test                |
| `src/server/services/sprint-placement.integration.test.ts` | modify: two tests' order (below)          |
| `src/server/services/task-sprints.integration.test.ts`     | modify: one test's order (below), test 9  |
| `docs/api/openapi.json`                                    | regenerate                                |
| `docs/canonical/0003-task-management.md`                   | modify: section 9                         |
| `CHANGELOG.md`                                             | modify                                    |

## Data model changes

None.

## API contract

`GET /api/v1/tasks/{taskId}/activity`: the descriptions of `TaskActivityEvent.field`,
`oldValue` and `newValue` only. No schema, status or scope changes; `field` is still a
nullable string.

## Seams

- **The catalogue, as values and types** (unit): its names, order, columns against the
  `tasks` table's (`getTableColumns`), labels, references and comparisons; type tests
  (`expectTypeOf`) that an entry without a label does not extend `TaskFieldEntry` and that
  the label map is keyed by every history field. Misses whether the service uses it.
- **The task service, against PostgreSQL** (integration, existing): history, order, events
  and the activity read. Catches the order and every writer's entries; misses nothing the
  refactor touches but the compile-time guarantees.
- **The timeline line** (ui, `ActivityLine`): what an event reads.
- **The source of `src/`** (unit): no module but the shared writer inserts history.

## Test plan (written first, in this order)

| #   | Level       | Test                                                                                                                  | Covers criterion |
| --- | ----------- | --------------------------------------------------------------------------------------------------------------------- | ---------------- |
| 1   | unit        | `task-fields.test.ts` "has today's twelve editable fields, in recording order, each with its column"                  | 1                |
| 2   | unit        | `task-fields.test.ts` "names columns of the tasks table"                                                              | 2                |
| 3   | unit        | `task-fields.test.ts` "labels every history field, and requires a label of an entry" (with the type tests)            | 2, 3             |
| 4   | unit        | `task-fields.test.ts` "compares values exactly, as numbers or as days"                                                | 1                |
| 5   | unit        | `task-fields.test.ts` "names what the activity resolves each reference field to"                                      | 1                |
| 6   | unit        | `activity.test.ts` "documents every history field and the reference fields' values"                                   | 3                |
| 7   | ui          | `activity-text.test.tsx` "names a change it cannot read by the field's label"                                         | 2                |
| 8   | unit        | `task-events.test.ts` "no module but the shared writer inserts task history"                                          | 4                |
| 9   | integration | `task-sprints.integration.test.ts` "records the labels, then moved, then the sprint when an update changes all three" | 5                |
| 10  | integration | the three tests under "Existing tests changed", their expected order swapped                                          | 5                |

Every other existing test is unchanged and passes (criterion 6); doc 0003 is criterion 7.

## Risks and open questions

None for the owner: the track decided every choice above, and the three order changes are
its decision 5.

- The type test for "an entry without a label does not compile" checks assignability with
  `expectTypeOf`, not a failing compile, since hard rule 3 keeps `@ts-expect-error` out.
- The one-writer check reads source text, so an insert written another way (a helper
  wrapping `insert`) would pass it; review covers that.

## Deviations

- **One more existing test file has a new line.** `recordTaskEvents` is a new export of a
  service module, so `project-access.integration.test.ts` lists it in `NOT_PROJECT_SCOPED`
  ("internal: called by a service that has checked", as `recordTaskEvent` beside it). That
  test requires every exported service function to be classified; no expectation changed,
  as with `activationPlan` in WS-145 and `sprint-placement.ts` in WS-141.
- **The MCP server is unchanged.** WT-20 decision 3 puts the catalogue where the MCP server
  can import it; `rg` over `mcp/src` finds no list of task fields to replace, so nothing
  there imports it yet.
- **`TASK_HISTORY_LABELS` is built with one cast** (`Object.fromEntries` cannot be typed);
  its completeness rests on `TaskFieldEntry` requiring `label` and on test 3, which checks
  the whole map.

## Implementation record

- **Reproduced first:** the scratch run above (`Tests 3 failed | 1228 passed (1231)` with
  "moved" first), and test 7 showed the timeline naming `assigneeTeamId` where it means the
  team.
- **Red:** 9f2d0dc. 10 tests failed (test 7's five reference fields, test 8, test 9 and the
  three order tests), and the files of tests 1 to 6 could not load the catalogue module.
- **Green:** 991165e; docs bb75206.
- **Existing tests changed** (owner-approved with WT-20 decision 5): their expected history
  order becomes "moved" then "sprint changed".
  - `sprint-placement.integration.test.ts` › "updateTask sprintId (WS-141 test 5)" › "to the
    active sprint: the bottom of the first column, sent as task.moved".
  - `sprint-placement.integration.test.ts` › "sub-tasks follow their parent's sprint (WS-141
    test 7)" › "follows the parent's sprint when it changes, with history and events".
  - `task-sprints.integration.test.ts` › "history (WS-141 test 14)" › "records sprintId
    changes by the actor, with the moved entry when the column changes".
  - And the classification line of the first deviation.
- **Review** (`/code-review` against `origin/main` a83fe43): no hard violation, no spec gap
  that blocks. Answered:
  - `changedValue`'s comment said six fields while its guard also lets the description
    through (its sentence is read earlier): the comment now says so.
  - `recorded` is `true` for every entry today: kept, since the catalogue's entry is
    decided by WT-20 decision 2.
  - `changedRef`'s per-field wording ("put it in the sprint") stays in the timeline: it is
    sentence text, not a label; moving it into the catalogue is left to a later item.
  - `task-fields.test.ts` imports the server's table to check the columns: a test, not
    shipped code, and the track asks for this check.
  - The track's approval commits ride this branch, as the coordinating session asked.
- **Quality gate** (Docker PostgreSQL on 5433):
  - bb75206: `pnpm check` passed; `pnpm test` 3575 passed (281 files).
  - 128ad47 (a comment and docs since): `pnpm check` passed; `pnpm test` 3575 passed;
    `pnpm test:e2e` 163 passed, alone (lock held). `origin/main` was a83fe43 throughout,
    nothing new to take in.

## Follow-ups

1. **The timeline's sentences per reference field** (`changedRef` in `activity-text.tsx`,
   review; read, not run): its "set", "clear" and "deleted" wording is a second per-field
   table beside the catalogue. Could move into the catalogue with the label.

From `/retro`, followed by hand (it is user-invoked); proposals for the coordinator, most
useful first, none run:

2. **Classification lines are not test changes** (coding standards). A new export of a
   service module adds a line to `project-access.integration.test.ts`'s
   `NOT_PROJECT_SCOPED`; WS-141, WS-145 and this spec each argued it was not an "existing
   test change". One sentence in the work-spec template's "Existing tests changed" (or in
   that test's header) would settle it.
3. **The one-writer check as a lint rule** (automated checks). Test 8 scans source text; an
   ESLint `no-restricted-syntax` on `insert(taskEvents)` outside `task-events.ts` would
   report it in the editor and in `pnpm lint`.
4. **Check a brief's "every path" claim with a script** (navigation). The brief said two
   paths recorded the sprint first; `rg movedFirst` found a third
   (`unscheduleSprintTasks`, moot). The coordinator's instruction to check such claims with
   a one-off script caught it; worth keeping in its briefs.
