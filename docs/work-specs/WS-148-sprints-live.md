# WS-148 — The open sprints follow every change

- Status: Done (approved by the owner on 2026-12-01, questions 1 to 4 as recommended)
- Work-item: [WI-148](../work-items/WI-148-sprints-live.md)
- Canonical docs: [0002](../canonical/0002-realtime-sync.md) sections 3 and 4;
  [0003](../canonical/0003-task-management.md) section 6;
  [WT-10](../work-tracks/WT-10-sprints-and-story-points.md) decision 15 and its exit
  criteria; [WS-144](WS-144-sprints-ui.md) sections 4, 5, 7 and 9;
  [WS-048](WS-048-live-board.md) section 3, [WS-049](WS-049-live-detail-epics-settings.md) section 2,
  [WS-120](WS-120-task-filter-bar.md) section 4 (reads at most once a second)

## Approach

### 1. Starting point, checked against `main` (`5cd4a9a`)

"Reproduced" means by the session that checked the audit on 2026-12-01, in jsdom with a
simulated API and stream. "Read" means seen in the code and not run.

- `useOpenSprints` reads when it mounts, on `sprint.changed` and on every open of the stream
  **after the first**. A change between that read and the first open is never seen
  (reproduced). The board and the backlog read their tasks at the first open, so their tasks
  can be newer than their sprints.
- `ProjectEventsProvider` also skips its read of the project at the first open, so "Use
  sprints" changed in that gap is not followed (read).
- `groupSections` puts a task whose sprint is not among the planned ones it knows under
  "Backlog", and a move there sends `sprintId: null`, which unschedules it (reproduced).
- The header's progress comes from the sprints' read, which no task event repeats
  (reproduced).
- `put` and `remove` drop a read in progress and count on the sprint's own event for another;
  a change made by someone else that only the dropped read carried is lost until the next
  event, and an edit's older answer replaces a newer version (reproduced).
- A read that fails sets the phase to `error` at any time, and `SprintBacklog` then replaces
  the whole backlog, with any open dialog and what was typed in it (reproduced).

### 2. When the sprints are read

`useOpenSprints` follows the board's rule (WS-048 section 3):

- the first read starts when the stream opens, or after the same fallback time without it;
- an open after the fallback read, and every later open, reads again;
- `sprint.changed` reads at once, as today;
- `task.created`, `task.updated`, `task.moved`, `task.deleted` and `task.restored` read too,
  and so does `column.changed` (a column's category decides what is done), coalesced to at most one read a second, as the filter does. One timer is shared with the
  other reasons, so a start that moves 200 tasks makes two reads, not 200.

One read runs at a time. A reason that arrives while one runs asks for one more when it ends
(for a task or column event, no sooner than a second after the running one began), so an
answer asked before a change is never the last one applied. Answers are applied as they come,
also when another read is due. Only with sprints on: turning them off drops what is held, the
read in progress, the timers and any hold, and turning them on counts as a first read.

`ProjectEventsProvider` reads the project at the first open too (question 3).

### 3. What the page changed itself

- `put` and `remove` apply at once and, when a read is in progress, ask for one more after it.
- A read replaces a sprint only with the same or a newer `version`; `put`, only with a newer
  one. A sprint deleted here is left out of reads asked before the deletion, and one put here
  stays although a read asked before does not list it; the read after decides. A late `put`
  never brings back a sprint deleted here.
- A `put` of a sprint the page does not hold asks for one read, at most once a second, also
  when none is in progress: someone may have deleted it meanwhile.
- `onActiveChanged` is called as today, once per change of the active sprint's id.

Reads carry the progress, which changes without a new version: at the same version, the
answer of the read asked last is the one shown.

### 4. A sprint the page does not know

A backlog task with a sprint that is not among the known planned ones is no longer
"unscheduled". `groupSections` gives each such sprint a section of its own, after the planned
ones, headed by the name the task carries (`task.sprint.name`). Its rows have no handle and no
menu, nothing can be dropped there, and no sprint action is offered. They come before
"Backlog". `sectionMove` refuses a
task of such a section, so no path can send `sprintId: null` for it.

Seeing one asks for a read, once for each set of unknown sprints, so a sprint that stays
unknown (a task of a sprint that has just started, until its move arrives) does not make
reads repeat.

### 5. A read that fails

Before the first successful read: as today, "Could not load the sprints." with "Retry". After
it: what is shown stays, the phase stays `ready`, and the board and the backlog show "The
sprints could not be refreshed." with "Retry", removed by the next read that succeeds.

### 6. During a drag

A read that ends during a drag is applied when the drag ends, like the events the board and
the backlog hold (`hold`), so sections do not appear, vanish or change order under the
pointer.

## Files

| Path                                                                    | Change                                      |
| ----------------------------------------------------------------------- | ------------------------------------------- |
| `src/components/sprints/use-open-sprints.ts`                            | modify: sections 2, 3, 5 and 6              |
| `src/components/sprints/use-open-sprints.test.tsx`                      | create: tests 1 to 6                        |
| `src/components/sprints/sections.ts`, `sections.test.ts`                | modify: section 4, test 7                   |
| `src/components/sprints/sprint-backlog.tsx`, `sprint-backlog.test.tsx`  | modify: sections 4 to 6, tests 8, 9 and 11  |
| `src/components/board/board.tsx`, `sprint-board.test.tsx`               | modify: sections 2, 5 and 6, tests 8 and 10 |
| `src/components/projects/project-events.tsx`, `project-events.test.tsx` | modify: section 2, test 12                  |
| `tests/e2e/sprints-ui.spec.ts`                                          | modify: test 13, one test added             |

## Data model changes

None.

## API contract

None. A page with sprints makes more `GET /projects/{projectId}/sprints` requests, and every
project page one more `GET /projects/{projectId}`.

## Test plan (written first, in this order)

| #   | Level | Test                                                                                                                                   | Covers criterion |
| --- | ----- | -------------------------------------------------------------------------------------------------------------------------------------- | ---------------- |
| 1   | unit  | the first read waits for the stream; the fallback; a change between the fallback read and the first open is shown                      | 1                |
| 2   | unit  | each task event asks for a read; 200 at once make at most two; no event, no read; with sprints off, no read ever                       | 2, 7             |
| 3   | unit  | a reason during a read makes one more; answers in any order end on the newest                                                          | 1, 2, 3          |
| 4   | unit  | `put` and `remove` during a read: the page's change and the other person's are both there at the end                                   | 3                |
| 5   | unit  | an older version replaces nothing, by `put` or by a read; a deleted sprint does not come back from a read asked before                 | 3                |
| 6   | unit  | a failed first read is the error; a later one keeps the sprints and is reported; the next success clears it                            | 5                |
| 7   | unit  | unknown sprints: their sections, `sectionMove` refusing out of them and into them, planned and unscheduled unchanged                   | 4                |
| 8   | unit  | board and backlog: the header's totals after another person's move, edit, creation, deletion and restore                               | 2                |
| 9   | unit  | backlog: an unknown sprint's rows have no menu and no handle; one read is asked; once known, they move to its section and can be moved | 4                |
| 10  | unit  | board: a start or completion in the gap shows the right sprint over the right tasks, and "No sprint is active." only when so           | 1                |
| 11  | unit  | backlog: a failed later read keeps a sprint dialog with its text; a read that ends during a drag, pointer and keyboard, waits for it   | 5, 6             |
| 12  | unit  | the project is read at the first open: sprints turned on or off in the gap are followed                                                | 1                |
| 13  | e2e   | two browsers: a Member moves a card to Done and the other's header total follows, with no reload                                       | 2                |

The cases section 1 calls reproduced must fail on today's code first; one that passes is
raised with the owner. Test 12's is read only, and is reproduced before anything is changed.
Existing tests change only where they count requests at load; the record lists each.

## Risks and open questions

Questions for the owner, each with a recommendation:

1. **How often the totals are read.** **Recommend: at most once a second, after task events
   (section 2).** The alternatives are computing them from the board's tasks, which the
   backlog does not have, or accepting that they follow only sprint events.
2. **A task of an unknown sprint.** **Recommend: a section of its own, read-only (section 4).**
   The alternatives are hiding it, or showing it under "Backlog" without a menu, which says
   it is unscheduled when it is not.
3. **Reading the project at the first open.** **Recommend: yes**, for every project page: one
   more small request per page, and archiving or renaming in the gap is followed too. The
   alternative is only where sprints matter, which is every project's board and backlog.
4. **A failed later read.** **Recommend: keep what is shown, with a notice (section 5)**,
   because section 2 makes reads frequent. The rest of N4, N5 and N9 stays for later.

Risks:

- **Load.** With sprints on, an active board adds up to one sprints request a second for each
  open page. The implementation record gives the request's time with 100 sprints and 1 000
  tasks in the active one, and says what a page makes in a minute of steady moves.
- **The order of two streams of reads.** Tasks and sprints are read apart, so a page can show
  one a moment before the other. Section 4 keeps that moment from changing data.
- **Timers in tests.** Tests 1 to 3 and 6 use fake timers, so they do not add to the tests
  that fail on a slow machine.

## Deviations

The first five are the owner's answers of 2026-12-01 ("Accept all five"), each with a failing
test first; the text above is corrected.

1. **One test that counts no requests changed**: `sections.test.ts`, "puts a task whose sprint
   it does not know among the unscheduled ones", now expects that sprint's own section, as
   section 4 asks.
2. **`column.changed` reads too**, under the same limit: a column's category decides which
   tasks are done, and changing it sends no task event.
3. **`put` at the version already held changes nothing.** Section 3 said both "the same or a
   newer version" and "the answer of the read asked last".
4. **`put` of a sprint not held asks for one read**, under the limit, with none in progress
   too; a late answer could otherwise bring a deleted sprint back until the next event.
5. **Sprints turned off and on while the page is open** start again from "loading", and
   `onActiveChanged` is not called for it: the board already reads itself again.

Choices the text left open, confirmed by the coordinating session:

6. A task or column event during a read waits until a second after that read began, and an
   answer is shown also when another read is due, so steady moves neither exceed the limit nor
   starve the page. A sprint put during a read stays if that read does not list it.
7. An unknown section shows a task count and, under a filter, "No matching tasks". The rule is
   the same for a sprint known as active or completed. The read it asks is under the limit.
8. A read that fails during a drag is reported at its end. A drag ends when the task is dropped
   or cancelled, not when its move is saved. A list that goes away during a drag ends the hold.
9. The first read's error keeps each page's own words (board: "Could not load the sprint.").
   The notice is `SprintsStale`, in `sprint-header.tsx`, which the Files table does not list.
10. `useOpenSprints` also answers a completed sprint's `put` as a deletion, so a read asked
    before does not bring it back.

## Implementation record

**Reproduced first** on `8479912`, with throwaway tests: the board's and the backlog's gap
(the backlog's move sent `sprintId: null`), "Use sprints" turned on and turned off in the gap,
no read after `task.moved`, `put` and `remove` each losing another person's change, an older
`put` over a newer version, a late `put` bringing back a deleted sprint, and a failed later
read destroying an open dialog. All failed.

**Red** (`20a13b8`): 65 of 157 tests of the five unit files failed, each on its own claim; the
end-to-end test failed on the Manager's header, still "0 of 2". The new tests that pass
on the old code are controls (what must not read, must not move) and "is not left on by a drag
whose list (board) went away", which guards the new hold.

**Existing tests changed**: `sections.test.ts` (deviation 1), and five that count requests at
load, each by the first open's project read: `project-events.test.tsx` "does nothing for a
project.changed it already holds" and "reads the project again on every reconnect",
`use-board.test.tsx` "leaves a project change to the frame" and "does nothing for comments and
epics", and `use-backlog.test.tsx` "leaves project changes to the frame". The
last three belonged in the red commit. In the test of deviation 1, `sectionOf` lost its
`planned` parameter in the green commit, so the assertion on `b4` (`sectionOf(b4, planned)`)
lost that argument too. It is not weaker: the same task still has to answer `s6.id`. Two new tests were corrected in the green commit: the
minute of steady moves has a read at both of its ends, and React's effects run only once the
test's `act` ends.

**Mutations**: 24 changes to the code that each break one rule were tried. Three passed at
first: one line was redundant and was removed, and two got a test (a completed `put`, and a
list that ends its drag as the sprints go away). All are found now.

**Asked to be checked by test**: a minute of a move every 100 ms with reads of 700 ms reads at
most once a second and shows every answer; a drop onto a section that the held read removes
sends the sprint that was chosen, is refused in words, and leaves the task in its place.

**Load** (measured with a throwaway end-to-end test on the production build, on the owner's
machine, with 100 open sprints and 1 000 tasks in the active one): the request took 32 ms
median, 34 ms at the 95th percentile and 54 ms at most over 100, for 40 KB. In a minute of 2
moves a second by someone else, an open board made **59** sprints requests (51 ms median and
149 ms at most in the browser) beside the 120 task and 544 column page requests the moves
already cost. In the 10 quiet seconds after, it made none.

**Quality gate**:

| Commit      | Run                                                 | Result                              |
| ----------- | --------------------------------------------------- | ----------------------------------- |
| `8479912`   | unit tests of `src/components`                      | 776 passed                          |
| `20a13b8`   | the five unit files                                 | 65 failed, 92 passed (red)          |
| `20a13b8`   | test 13 alone                                       | failed (red)                        |
| uncommitted | unit tests of `src/components`                      | 5 failed, 947 passed                |
| uncommitted | `pnpm check`                                        | failed: lint, one error in the hook |
| `2dceaa1`   | `pnpm check`                                        | passed                              |
| `2dceaa1`   | `pnpm test`                                         | 261 files, 3 254 tests passed       |
| `2dceaa1`   | `pnpm test:e2e`                                     | 151 passed, no retry                |
| `2dceaa1`   | `pnpm db:generate`                                  | failed: no environment was set      |
| `2dceaa1`   | `pnpm db:generate` with it, `pnpm openapi:generate` | no diff                             |
| `977b59a`   | `pnpm check` (twice) and the tests of `scripts/`    | passed                              |
| `3a26d74`   | `pnpm check`                                        | passed                              |
| `3a26d74`   | `pnpm test`                                         | 261 files, 3 254 tests passed       |
| `3a26d74`   | `pnpm test:e2e`                                     | 151 passed, no retry                |
| `3a26d74`   | `pnpm db:generate`, `pnpm openapi:generate`         | no diff                             |
| `b4aa2b8`   | `pnpm format:check` and the tests of `scripts/`     | passed                              |
| `1028a33`   | `pnpm check`                                        | passed                              |
| `1028a33`   | `pnpm test`                                         | 261 files, 3 254 tests passed       |
| `1028a33`   | `pnpm test:e2e`                                     | 151 passed, no retry                |
| `1028a33`   | `pnpm db:generate`, `pnpm openapi:generate`         | no diff                             |

The five failures were the three request counts above and the two new tests corrected in the
green commit. `3a26d74` and `1028a33` are the branch with `main` at `3f65d54` and at `8b9cdbc`
taken in, both docs only; the gate ran whole again on each. The commit after `1028a33` changes
only this record: formatting and the tests of `scripts/` ran on it.

## Follow-ups

- **`useBoard` and `useBacklog` may keep their own `hold` on** when the drag's `DndContext`
  unmounts during it (someone archives the project): nothing then ends the drag, and events
  stay held. Read in the code, not run. The sprints' hold is released.
