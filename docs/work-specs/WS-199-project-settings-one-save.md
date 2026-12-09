# WS-199 — Project settings save with one button

- Status: Done (done on 2026-12-09; approved by the owner on 2026-12-09, with WI-199 and questions 1 and 2 as recommended: no warning on leaving, the bar sticky at the bottom)
- Work-item: [WI-199](../work-items/WI-199-project-settings-one-save.md)
- Canonical docs: [0003](../canonical/0003-task-management.md); work-specs
  [WS-036](WS-036-projects-pages.md) (section 5), [WS-049](WS-049-live-detail-epics-settings.md)
  (section 5), [WS-087](WS-087-triage-settings-api.md), [WS-092](WS-092-triage-section.md)

## Approach

The settings page (`ProjectSettings`) holds two forms with a Save button each: Details
(`PATCH /api/v1/projects/{key}`: name, description, version) and Triage
(`PUT /api/v1/projects/{key}/triage`: the triage team and the team of each layer,
version). Both endpoints check the **project's** version (WS-087), so each save bumps the
version the other is based on; WS-092 section 3 already reads the project again after a
triage save so Details does not conflict. Columns, sprints and labels save through their
own dialogs and switch, and stay so (owner decision, 2026-12-09).

### 1. One Save bar

`ProjectSettings` renders one bar under the last editable section, sticky to the bottom of
the viewport while the page scrolls (`sticky bottom-0`, the page's background, a top
border). It holds **Save** and **Discard changes**, and the page's `role="status"` message
moves into it, so what Save answered is read where it was pressed.

- Save and Discard are enabled only when a section has unsaved changes.
- Save is not shown on an archived project (everything but Unarchive is read-only,
  WS-036).
- Details and Triage lose their own Save buttons. Archive and Unarchive stay in Details:
  they act at once and are not part of the form.
- Enter in the name field submits the page's form, as it did the Details form.

### 2. Sections register what they would save

A small context, `SettingsForm` (`src/components/projects/settings-form.tsx`), that
`ProjectSettings` provides. A section with fields calls `useSettingsPart(part)` with:

```ts
interface SettingsPart {
  name: "details" | "triage";
  dirty: boolean;
  /** The browser's own check; a message shown under the field, or true. */
  check(): boolean;
  /** Saves on `version`; answers the project's new version, or a failure. */
  save(version: number): Promise<SaveResult>;
  discard(): void;
}
type SaveResult = { ok: true; version: number } | { ok: false; message: string };
```

The draft state stays inside each section, as today; the context only learns whether it
is dirty and how to save it. A section that is read-only for this person (Triage without
`teams:manage`) registers nothing, so Save never sends what the person may not change.

### 3. What Save does

1. Every dirty part runs `check()`; if any fails, nothing is sent and the focus moves to
   the first invalid field (today only the name: required, at most its length).
2. The dirty parts save **one after the other**, Details first, each on the version the
   previous one answered (starting from the frame's project version). Sending them in
   parallel would always make the second one a version conflict.
3. After the last success the frame's project is read again (as WS-092 section 3 does
   today), so live events and the next save start from the current version.

The bar says, in the catalog's sentences:

| Outcome                            | Message                                                          |
| ---------------------------------- | ---------------------------------------------------------------- |
| every part saved                   | "Saved." (`projects.settings.saved`, as today)                   |
| one part saved, a later one failed | "Details saved. Triage was not saved: {reason}" (new keys)       |
| the first part failed              | that part's message, as today (conflict, archived, team gone, …) |
| a conflict                         | as today: the section shows the current values and says why      |

A part that failed keeps its unsaved choices (as today), except on a version conflict,
where it shows the current values, as WS-036 and WS-092 already do. A part already saved
is not rolled back: the two endpoints are separate writes and each is recorded in the
audit log on its own (hard rule 8); the message names what was saved.

### 4. Discard and live changes

**Discard changes** puts every part back to what it last showed. The live behaviour of
WS-049 section 5 and WS-092 section 4 is unchanged: a part with unsaved changes keeps them
and its version when someone else changes the project, and says so.

### 5. Leaving with unsaved changes

Not in this item (recommended below): leaving the page with unsaved changes loses them
silently, as it does today.

## Files

| Path                                                | Change                                                    |
| --------------------------------------------------- | --------------------------------------------------------- |
| `src/components/projects/settings-form.tsx`         | create: the context, `useSettingsPart`, the Save bar      |
| `src/components/projects/settings-form.test.tsx`    | create: the order, the version and the partial outcome    |
| `src/components/projects/project-settings.tsx`      | modify: provides the context, renders the bar             |
| `src/components/projects/details-section.tsx`       | modify: registers a part; no Save button, no own `<form>` |
| `src/components/projects/triage-section.tsx`        | modify: registers a part; no Save button, no own `<form>` |
| `src/components/projects/project-settings.test.tsx` | modify: the details and triage tests press the bar's Save |
| `src/lib/i18n/messages/projects.ts`                 | modify: the bar's sentences, English and Portuguese       |
| `tests/e2e/projects.spec.ts`                        | modify: the details and triage journeys use the bar       |

## Data model changes

None.

## API contract

None. The two existing endpoints are called as they are today.

## Seams

- **`ProjectSettings` with a fake API** (the existing `project-settings.test.tsx` setup):
  what a person sees and what is sent, in which order and on which version. Catches the
  order, the version chaining, the messages and what is kept. Misses the real server's
  version check, which the e2e covers.
- **The e2e journey** in `projects.spec.ts`: a Manager changes the name and a layer's
  team, presses Save once, and both are stored (read back through the API).

## Test plan (written first, in this order)

| #   | Level | Test                                                                                                       | Covers criterion |
| --- | ----- | ---------------------------------------------------------------------------------------------------------- | ---------------- |
| 1   | unit  | the page shows one Save; Details and Triage show none; Save and Discard are disabled until a field changes | 1                |
| 2   | unit  | a change to the name only sends `PATCH` on the project's version, and says "Saved."                        | 2                |
| 3   | unit  | a change to both sends `PATCH`, then `PUT /triage` on the version the `PATCH` answered, and says "Saved."  | 2                |
| 4   | unit  | an empty name sends nothing and moves the focus to the name, with its message                              | 3                |
| 5   | unit  | Details saved and Triage failed (a team that no longer exists): says both, keeps the triage choices        | 4                |
| 6   | unit  | a version conflict on Details sends no triage, shows the current details and says why                      | 4                |
| 7   | unit  | without `teams:manage`, a change to the name saves only Details, and the triage selects stay disabled      | 5                |
| 8   | unit  | Discard changes puts both sections back                                                                    | 1                |
| 9   | unit  | an archived project shows no Save bar, and Unarchive still works                                           | 1                |
| 10  | e2e   | a Manager changes the name and the API layer's team, presses Save once, and both are stored                | 2                |

The existing details and triage tests that press a section's Save press the bar's Save
instead; none is deleted (hard rule 3), each is listed in the implementation record.

## Risks and open questions

1. **Leaving with unsaved changes.** Recommend: no warning in this item; the bar makes
   unsaved changes visible. Alternative: a `beforeunload` prompt plus a guard on the
   frame's links, which is its own small item.
2. **Where the bar sits.** Recommend: sticky at the bottom of the page. Alternative: a
   plain bar at the end of the page, which is simpler but far from the Details fields on a
   long page.
3. Risk: a part saved and a later one failed leaves the project half changed. The message
   says so plainly; a server endpoint that writes both in one transaction would be an API
   change, out of scope.

## Deviations

- **The triage endpoint is `PATCH`.** Approach and section 2 say `PUT /api/v1/projects/{key}/triage`;
  the endpoint is `PATCH` (WS-087, `updateTriageContract`), and is called as it is. Only
  the spec's wording was off; no code or contract changes.
- **`SettingsPart` also carries `version`**, the project version its choices are based
  on. Section 3 chains each part on the previous answer, and section 4 keeps a part's old
  version when it kept unsaved choices through someone else's change, so that its save
  gets the conflict. Both hold only if Save knows which parts are behind: a part based on
  the frame's version is sent on the chain's version, one based on an older version on
  its own (`saveInOrder`, tested in `settings-form.test.tsx`). Without it, Details saved
  first would hand Triage a version that silently overwrites someone else's triage change.
  A part _ahead_ of the frame (its own save answered before the frame read the project
  again) goes on the newer of its version and the chain's (review finding).
- **`check()` focuses its own field.** Save stops at the first part whose check fails,
  so "the first invalid field" gets the focus; the part knows its field, the bar does not.
- **The status line is in the bar on an archived project too**, with no Save or Discard:
  the other sections (Unarchive, columns, deleted tasks) still announce there.
- **Save is enabled only with a change**, so the existing triage conflict test makes a
  change again before its second Save (it pressed Save with nothing changed before).
- **Discard on a stale part shows the current values.** Section 4 says Discard puts a
  part "back to what it last showed". A part that kept its choices through someone
  else's change last showed values that are no longer current: Details goes back to the
  frame's (current) project, and Triage reads its settings again. Going back to the old
  values would leave the part on an old version with nothing unsaved, so its next change
  would conflict for no visible reason.

## Implementation record

- **Red:** the nine new `ProjectSettings` tests (rows 1 to 9), the `saveInOrder` tests and
  the reworked existing tests were written first and run: 28 failed for the right reasons
  (two Save buttons on the page, no Discard changes, no `./settings-form` module).
- **Green:** `settings-form.tsx` (context, `useSettingsPart`, `useSettingsFormId`,
  `saveInOrder`, the sticky bar with the page's `role="status"`); Details and Triage
  register parts and lose their `<form>` and Save; the name field joins the bar's form
  with the `form` attribute, so Enter saves (row 2 presses Enter).
- **Existing tests now pressing the bar's Save (none deleted, hard rule 3):** details —
  saves name and description; conflict refill; name checked in the browser; archive
  (now asserts no Save at all); live — keeps unsaved details and saves on the old version;
  triage — saves every value; brings the frame's project to the new version (presses
  the bar twice); conflict (makes a change before its second Save); archived; team gone;
  fails otherwise; live — keeps unsaved choices; read-only `it.each` (asserts Triage has
  no Save, instead of a disabled one); field help — saves with a box open; Portuguese —
  details (the bar's Guardar), problem code, conflict, triage (no Guardar in Triage; the
  bar's Guardar and Descartar alterações). The e2e journeys "a Manager creates a project…"
  and "a Manager sets the triage team…" press the bar's Save; row 10 is the new journey.
- **Review (`/code-review` against `origin/main`), answered:**
  - _Double submit read pending from the render's closure_ — fixed: a ref guards Save.
  - _`on` for a version_ — renamed `baseVersion`.
  - _A part ahead of the frame was sent on its own version only when equal_ — fixed:
    `part.version < start` decides "behind"; a test covers a part ahead.
  - _A part one event behind gets a false conflict_ (Details saved alone, Triage edited
    and saved before `project.changed` arrives) — not changed: it was so under WS-092,
    the outcome is safe (the conflict shows the current settings), and the stream
    normally lands in well under a second.
  - _Triage says "changed while editing" about the person's own Details save_ during a
    two-part Save when the event lands between the two requests — not changed: the
    final "Saved." replaces it in the same status line; telling one's own change from
    someone else's needs the actor on the event compared with the session, a follow-up.
  - _The partial-failure sentence names Details and Triage_ — kept: two parts in a fixed
    order, so only Details can be saved before a failure; a comment says so.
  - _Fields stay editable while saving_ — kept, as the lists' dialogs; no criterion asks
    otherwise.
  - _Duplicated failure mapping in the two sections_ — predates this item; left.
- **Gate** (three other sessions sharing the machine and the test database):
  - `pnpm check`: typecheck, format and lint passed (lint alone; within `check` it ran
    past the shell's time limit).
  - `pnpm test`: 4061 passed and 126 failed, every failure a 5 s timeout in 14 files not
    changed here (13 integration files, `setup-form.test.tsx`, `docs-index.test.ts`)
    while another worktree ran the full e2e suite. Rerun once it ended: 13 files passed
    together (372 tests), and `docs-index.test.ts` passed alone, 13 of 13.
    `projects-page.test.tsx` timed out once earlier and passed alone, 15 of 15.
  - `pnpm test:e2e` (holding the sessions' e2e lock): 176 passed and 8 failed (in
    accessibility, backlog, bugs and links-flow, none in `projects.spec.ts`); the 8,
    rerun with `--last-failed`, passed, 10 of 10 with the setup projects.

## Follow-ups

- A `project.changed` event caused by the person's own save could be told apart (its
  `actorAccountId` against the session's account), so a section does not say "changed
  while editing" about it.
- Leaving the page with unsaved changes (risk 1): a `beforeunload` prompt and a guard on
  the frame's links, its own small item, as recommended.

From the retro (`/retro`, this session), by severity:

- **`CHANGELOG.md`'s "Unreleased" repeats all of 1.0.0-rc.1** (automated checks). Lines
  9 to 173 are the rc.1 section again, so this item's line sits among entries already
  released, and an exact-text edit there matches twice. Proposal: empty "Unreleased" of
  what rc.1 shipped, and have the changelog test (`prepareChangelog`'s, WI-196) fail when
  a line under "Unreleased" also appears under a released version.
- **The full `pnpm test` fails on timeouts while another worktree runs e2e** (tool
  economy). With WI-202's full e2e suite running, about 126 tests in 14 untouched files
  hit the 5 s limit, and each had to be found and rerun alone by hand. Proposal: a
  `pnpm test:rerun-failed` that reads Vitest's JSON report and reruns only the failed
  files serially, plus the e2e lock (today a note in the sessions' shared folder) as a
  repo script both suites check.
- **`/code-review` against `main` reviewed 381 files** (navigation). The local `main` in
  a worktree lags `origin/main`; the first diff took in a month of merged work. Proposal:
  the skill fetches and reviews against `origin/<base>` by default.
- **The work-spec named the triage endpoint `PUT`; it is `PATCH`** (coding standards).
  Caught while building, recorded as a deviation. Proposal: `/to-spec` names each
  endpoint as its contract in `src/lib/schemas/` does (method and path), and
  `/code-review`'s spec axis checks the methods a work-spec quotes.
