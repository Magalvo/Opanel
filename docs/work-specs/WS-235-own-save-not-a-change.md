# WS-235 — A save is not announced as someone else's change

- Status: Done (approved by the owner on 2026-12-12; done on 2026-12-12)
- Work-item: WI-235
- Canonical docs: [0002 live sync](../canonical/0002-realtime-sync.md)

## Approach

Each project settings form listens for the project's live events and, when the project moved
past the version it holds while it has unsaved edits, says someone else changed it (WS-049
section 5 for the details, WS-092 section 4 for triage). The listener reads `version` and
`dirty` through a closure that `useProjectEventListener` refreshes in an effect after each render
(`src/components/projects/project-events.tsx:113-116`).

The race, confirmed in the code: when the save's answer arrives first, the form announces
"Saved." and sets the new version, but before React renders and the effect refreshes the
listener, the save's own `project.changed` event reaches the old listener, which still holds the
old version and `dirty`. It announces "Someone else changed this project…" over "Saved."
(`src/components/projects/details-section.tsx:61-67`; the same shape in
`src/components/projects/triage-section.tsx:139-147`). When the event arrives first, the form
announces the change, then "Saved." replaces it, so the test passes; in that order the details
form is also left with `keepEdits` set.

The task page already avoids this (`src/components/task/task-detail.tsx:106-113` and
`setWriting`): it keeps the version and edit state in a ref written at once, and holds a version
heard of while its own write runs, checking it when the write ends.

Decisions (proposed by `/triage`, 2026-12-12):

1. **The task page's pattern, in both project settings forms.** Each form keeps in a ref the
   version it holds and whether a save of its own is running. The ref is written when the form
   takes a version (load, save, conflict, live update), not after the next render.
2. **Events during the form's own save are held.** While the save runs, a `project.changed`
   event only records the highest version heard. When the save answers, the form announces
   someone else's change only if that version is newer than the one its save produced; when
   the save fails, the held version is treated as an event heard then.
3. **Behaviour otherwise unchanged.** A change by someone else with unsaved edits keeps the
   edits and the old version, so the next save shows their version first; with nothing unsaved
   the form takes it. The messages, the conflict handling and the triage form's update of the
   frame's project stay as they are.
4. **Out of scope.** A save in one section moves the project's version for the other section
   on the same page; how the other section reads that is unchanged. A shared hook for the
   pattern is not extracted here (three call sites with different state; a candidate for
   `/improve-codebase-architecture`).
5. **A small change:** this work-item and work-spec, approved by the owner. One line in
   `CHANGELOG.md`; no canonical doc changes (doc 0002's flow already has a browser ignore
   its own echo; this item makes the two forms do so).

## Files

| Path                                                | Change                             |
| --------------------------------------------------- | ---------------------------------- |
| `src/components/projects/details-section.tsx`       | modify (decisions 1 to 3)          |
| `src/components/projects/triage-section.tsx`        | modify (decisions 1 to 3)          |
| `src/components/projects/project-settings.test.tsx` | modify (the tests below)           |
| `CHANGELOG.md`                                      | modify (one line under Unreleased) |

## Data model changes

None.

## API contract

None.

## Seams

- **The settings page as a component** (`project-settings.test.tsx`, with the fake fetch and a
  fake event source the file already uses). Catches the order of the save's answer and its
  event, which is where the race lives. Misses real network timing.
- **The end-to-end journey** (`tests/e2e/projects.spec.ts:38`, unchanged). Catches the race
  when it happens in CI; it does not force it, so it is evidence, not the test that fails
  first.

## Test plan (written first, in this order)

| #   | Level     | Test                                                                                             | Covers criterion |
| --- | --------- | ------------------------------------------------------------------------------------------------ | ---------------- |
| 1   | component | details: the save answers, then its own event arrives before the next render: "Saved." stays     | 1                |
| 2   | component | details: the save's own event arrives while the save runs: "Saved." and no leftover kept edits   | 1                |
| 3   | component | triage: tests 1 and 2 for the triage settings                                                    | 2                |
| 4   | component | details and triage: someone else's change with unsaved edits is announced, edits kept (existing) | 3                |
| 5   | component | details: someone else's newer version heard during the save is announced when the save answers   | 4                |
| 6   | gate      | `pnpm check`, `pnpm test`, `pnpm test:e2e`                                                       | all              |

Test 1 must be seen failing on `main` before the change.

## Risks and open questions

- **Forcing the order in a component test** needs the save's answer and the event delivered
  without a render between them (one `act`). If the fake event source cannot do that, the
  implementer says so before changing the seam.
- **The flaky e2e test may have a second cause.** If `projects.spec.ts:38` still fails after
  this item, that is a new follow-up, not a reason to widen this one.

## Deviations

1. **Accepted by the owner on 2026-12-12 ("Opção A", as built): what "announced" means
   after a successful save (decision 2, criterion 4).** A successful save leaves nothing
   unsaved (`show` sets the fields to the answer), so under decision 3 someone else's newer
   version is taken, not announced: the
   form has only the "changed while editing" sentences, which say the next save will show
   their version first. And a message a form announces inside its save is replaced at once by
   the bar's "Saved." (`settings-form.tsx`, which announces after the parts answer). Built so
   far: after a successful save, a held version newer than the save's makes the form read the
   project (details) or the settings (triage) again and show theirs, and the status stays
   "Saved."; after a failed save, the held version is handled as an event heard then (unsaved
   edits kept, `keepEdits`/`stale` set, which keeps the next save showing their version
   first), though its sentence is replaced by the bar's failure message. Test 5 checks the
   success case that way. The other choice, announcing a sentence after "Saved." (a change
   to the bar or a new message), was not taken; WI-235 criterion 4 now says the change is
   shown.

## Implementation record

- **Red:** `07ffd67` adds test 1 alone; on the code before the fix the status read "Someone
  else changed this project. Saving will show their version first." instead of "Saved.".
  Before the fix, tests 1, 3 (the triage half of test 1) and 5 failed; test 2 and the triage
  half of test 2 already passed (the bar's "Saved." replaces the stray message there), so
  they guard the held-event path rather than reproduce the bug. The failed-save test (the
  second half of criterion 4) was added after the code review and passed at once.
- **Built** (`6a3936f`, review fixes in `1cf101f`): both forms keep
  `live = { version, dirty, saving, heard }` in a ref (triage also `stale`), written in
  `show` and synced by an effect with `Math.max`, and compared with the shared `isNewer`
  rule. `setOwnSave(true/false)` wraps each save; events heard meanwhile are held and checked
  in its `finally`. The details form also keeps a `saving` state, so its render does not
  take the frame's project while its save runs (`show` then sets the frame's project to the
  answer, which can be older than theirs: hence the read again after the save). Not named in
  the decisions: archive and unarchive, which use `show`, now also ignore their own event at
  once.
- **Code review** (both axes): fixed the missing `CHANGELOG.md` line, the hand-written
  version check (now `isNewer`), the triage `stale` read from an older closure (now in the
  ref), and added the failed-save test. Answered, not changed: the five timer turns in the
  test's `settle()` (local, commented); `setOwnSave` keeps the task page's `setWriting`
  shape; a save that fails after the server committed it holds its own event and treats it
  as someone else's change, which the decisions allow (the next save then gets the conflict
  and shows the current project); the triage form may mark itself out of date when the
  details part of the same Save lands first, and its own successful save then clears it.
- **Quality gate** on `979a945`: `pnpm check` passed; `pnpm test` 4546 passed of 4546;
  `pnpm test:e2e` 195 passed.

## Follow-ups

- **The read again after a save is unordered** (`details-section.tsx`, `changedTo` after the
  save): its `setProject` can land after a newer read by the frame and set an older project.
  It needs a third change during that read; a frame-level "set if newer" would close it.
- **A shared hook for the pattern** (decision 4): the task page and both settings forms now
  hold the same `live` ref and own-write wrapper; a candidate for
  `/improve-codebase-architecture`.
