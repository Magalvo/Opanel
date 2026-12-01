# WS-148 — The open sprints follow every change

- Status: Approved (approved by the owner on 2026-12-01, questions 1 to 4 as recommended)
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
  coalesced to at most one read a second, as the filter does. One timer is shared with the
  other reasons, so a start that moves 200 tasks makes two reads, not 200.

One read runs at a time. A reason that arrives while one runs asks for one more when it ends,
so an answer asked before a change is never the last one applied. Only with sprints on.

`ProjectEventsProvider` reads the project at the first open too (question 3).

### 3. What the page changed itself

- `put` and `remove` apply at once and, when a read is in progress, ask for one more after it.
- A sprint is replaced only by the same or a newer `version`, by `put` and by a read alike. A
  sprint deleted here is left out of reads asked before the deletion; the read after it
  decides.
- `onActiveChanged` is called as today, once per change of the active sprint's id.

Reads carry the progress, which changes without a new version: at the same version, the
answer of the read asked last is the one shown.

### 4. A sprint the page does not know

A backlog task with a sprint that is not among the known planned ones is no longer
"unscheduled". `groupSections` gives each such sprint a section of its own, after the planned
ones, headed by the name the task carries (`task.sprint.name`). Its rows have no handle and no
menu, nothing can be dropped there, and no sprint action is offered. `sectionMove` refuses a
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
