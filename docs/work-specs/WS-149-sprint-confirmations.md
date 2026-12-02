# WS-149 — A sprint confirmation does what it said

- Status: Done (approved by the owner on 2026-12-01, questions 1 to 3 as recommended, and
  done on 2026-12-02)
- Work-item: [WI-149](../work-items/WI-149-sprint-confirmations.md)
- Canonical docs: [0003](../canonical/0003-task-management.md) sections 3 and 6;
  [0004](../canonical/0004-api-conventions.md) (versions and conflicts);
  [WS-144](WS-144-sprints-ui.md) sections 3, 6, 8 and 10;
  [WS-148](WS-148-sprints-live.md); [WS-129](WS-129-a11y-contrast-focus-motion.md) (focus on close)

## Approach

### 1. Starting point, checked against `main` (`5cd4a9a`)

"Reproduced" means by the session that checked the audit on 2026-12-01, in jsdom with a
simulated API and stream. "Read" means seen in the code and not run.

- The board keeps only the button that opened "Complete sprint", and renders the dialog with
  whatever sprint is active now. When Sprint 4 is completed elsewhere the dialog disappears,
  and comes back by itself as "Complete Sprint 5?" when Sprint 5 starts. A read that brings
  both changes swaps the sprint under the pointer, and the click completes Sprint 5, with
  Sprint 5's version (reproduced). A completion cannot be undone.
- The settings' dialog takes its title and its action from `project.sprintsEnabled` as it is
  now. "Use sprints?" becomes "Stop using sprints?" when someone turns them on meanwhile, and
  the click turns them off with the new version (reproduced).
- The completion's destination is kept by id. When that sprint is deleted or started, the
  select shows another option while the id stays, so it sends what it does not show; the API
  answers `400` (reproduced).
- The backlog's start, edit and delete dialogs keep the sprint they opened with (read).
- The other confirmations read for this spec act on a value fixed when they open (archiving
  passes `true`; deletions keep the item). They are not changed.

### 2. One rule

A dialog keeps its **subject** (which sprint, or which way the switch goes) from when it
opens until it closes. Each render compares the subject with what the page knows now:

- still possible: the dialog stays, with the subject's newest name and version;
- no longer possible: it closes, and the page's status line says why;
- while its own request is running: it waits for the answer, so a page's own change, which
  comes back as an event, does not close it as someone else's.

Closing clears the subject, so nothing reopens.

### 3. "Complete sprint"

The board keeps `{ sprintId, opener }`. The dialog is shown only while the active sprint is
that one. When it is another, or none, and no completion of its own is running, it closes
with "Sprint 4 is no longer active." A nested "New sprint…" dialog closes with it, its text
lost (question 2).

The counts come from the board. A board that is being read again may already hold another
sprint's tasks, so the submit button is disabled while the board reloads.

### 4. The destination

The target is valid while it is "Backlog" or one of the planned sprints known. When it stops
being valid, the select shows a disabled option "Sprint 5 (no longer available)", an alert
says "Sprint 5 can no longer take the work. Choose another place.", and "Complete sprint" is
disabled until another is chosen. No other destination is chosen for the person.

### 5. "Use sprints"

The dialog keeps `to`, the value it was opened to set. Its title, description and action come
from `to`. When `project.sprintsEnabled` is already `to`, it closes with "Sprints were already
turned on." or "Sprints were already turned off." The request sends `to` with the newest
version, so a rename meanwhile does not refuse it.

### 6. Rights and archiving

When the project is archived, or the page stops being allowed to manage sprints, the dialogs
of sections 3 and 5 close, with "The project is archived." for the first.

### 7. Focus and announcement

A dialog that closes by itself gives the focus to its opener when it is still in the page,
else to the board's region or the settings' switch. The sentence goes to the page's status
line, which is already live.

## Files

| Path                                                                      | Change                               |
| ------------------------------------------------------------------------- | ------------------------------------ |
| `src/components/board/board.tsx`                                          | modify: sections 2, 3, 6, 7          |
| `src/components/sprints/complete-sprint-dialog.tsx`                       | modify: sections 2 to 4              |
| `src/components/sprints/sprint-board.test.tsx`                            | modify: tests 1 to 6 and 10          |
| `src/components/projects/sprints-section.tsx`, `sprints-section.test.tsx` | modify: section 5, tests 7, 8 and 10 |
| `src/components/sprints/sprint-backlog.test.tsx`                          | modify: test 9                       |
| `src/components/sprints/messages.ts`, `messages.test.ts`                  | modify: the sentences                |

## Data model changes

None.

## API contract

None.

## Test plan (written first, in this order)

| #   | Level | Test                                                                                                                                     | Covers criterion |
| --- | ----- | ---------------------------------------------------------------------------------------------------------------------------------------- | ---------------- |
| 1   | unit  | Sprint 4 is completed elsewhere with its dialog open: it closes with the sentence; Sprint 5 starts: no dialog                            | 1                |
| 2   | unit  | one read brings both changes: the dialog closes, and no request completes Sprint 5, with a click before, during and after                | 1                |
| 3   | unit  | a rename and a date change keep it open, with the new name; it completes Sprint 4 with the new version                                   | 2                |
| 4   | unit  | its own completion: one message, the completion's, with the event before and after the answer                                            | 1                |
| 5   | unit  | the destination is deleted, started or completed: the alert, the disabled button, no request; another choice sends what it shows         | 4                |
| 6   | unit  | "New sprint…" open when Sprint 4 stops being active: both close; the counts' button is disabled while the board reloads                  | 1                |
| 7   | unit  | "Use sprints?" when someone turns them on, and the reverse: it closes with the sentence and sends nothing, with a click before and after | 3                |
| 8   | unit  | a rename while "Use sprints?" is open: it turns them on, with the new version                                                            | 3                |
| 9   | unit  | backlog: start, edit and delete act on the sprint they named when another is put in its place, renamed or started                        | 6                |
| 10  | unit  | archived, or no longer allowed: the dialogs close; the focus is on an element of the page, and the sentence is in the status line        | 5, 7             |

The cases section 1 calls reproduced must fail on today's code first; one that passes is
raised with the owner. Test 9 is expected to pass at once: it states what must not change,
and one that fails is raised too.

## Risks and open questions

Questions for the owner, each with a recommendation:

1. **When the subject is no longer possible.** **Recommend: close, with a sentence.** The
   alternative is to keep the dialog open with the action disabled and the reason in it, which
   keeps the person's place but asks for one more click.
2. **"New sprint…" open at that moment.** **Recommend: it closes too**, because the completion
   it belongs to is gone. The alternative keeps it, as a plain "Create sprint", so typed text
   is not lost.
3. **A destination that stops being valid.** **Recommend: ask again (section 4).** The
   alternative is falling back to the next planned sprint or the backlog, which would send
   work where nobody chose.

Risks:

- **Two sources of truth in `board.tsx`**: the subject and the active sprint. The comparison
  is in one place, and test 2 clicks at each moment of the swap.
- **Closing under the pointer** can send the click to what is behind the dialog. Test 2 clicks
  after the close and finds nothing sent.
- **Not covered:** a real browser's pointer and screen reader; WI-148's end-to-end test and
  item G cover the flow, not this race.

## Implementation record

- Integrated `main` at `f2a645e`, which includes WI-148, before writing the tests.
- Red: 14 component regressions failed on the original code. The replacement could receive
  the completion, the settings could send a write after another person had already changed
  the switch, and the destination, reload and dismissal checks failed. All three backlog
  cases passed on the first run. The new message unit test also failed before implementation.
- Green: 179 tests passed across the affected component and unit suites. After refactor and
  additional coverage of an in-flight read and settings write, 181 passed.
- Playwright found that the fallback focus target shared the board's region name. Using a
  named group keeps the focus target and the original scrollable region. The phone-width
  board test and all four sprint UI tests passed after the fix.
- `pnpm check` passed in a clean worktree at `ebc2df2`. The usual checkout contains an
  untracked audit report that Prettier flags.
- On local PostgreSQL at port 55432, `pnpm test:e2e --workers=2 --retries=1` covered all
  151 tests. The known priority-sort race in `search-flow.spec.ts` passed on retry.
- The first parallel Vitest run was stopped after PostgreSQL reported deadlocks. The next
  run in series passed 3 262 tests and failed 15 in `sprint-families.integration.test.ts`
  with timeouts and database cleanup errors. The same 56 cases then passed in isolation
  with their existing timeouts, using a fresh test database.
- The final `pnpm test --maxWorkers=2` at `ebc2df2` ran without the other suites in parallel
  and passed all 261 files and 3 277 tests on Node 22.17.0 and pnpm 10.28.0.
- The [CI quality gate](https://github.com/Magalvo/Opanel/actions/runs/46881574186)
  and the [production image checks](https://github.com/Magalvo/Opanel/actions/runs/46881574509)
  passed at `ebc2df2`.

## Deviations

- `use-board.ts` also changed. The board keeps its ready phase and its previous tasks during
  a reload, so the confirmation uses a separate reload flag to guard the submission.
- The settings heading receives focus if the switch is disabled after an archive or loss of
  permission. The board has a persistent focus target for the same cases and for when it has
  no active sprint.
