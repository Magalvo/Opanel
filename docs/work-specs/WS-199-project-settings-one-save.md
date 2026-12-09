# WS-199 — Project settings save with one button

- Status: Approved (approved by the owner on 2026-12-09, with WI-199 and questions 1 and 2 as recommended: no warning on leaving, the bar sticky at the bottom)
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

## Implementation record

## Follow-ups
