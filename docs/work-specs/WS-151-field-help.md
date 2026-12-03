# WS-151 — Help next to the fields people fill in

- Status: Done (approved by the owner on 2026-12-02, questions 1 to 4 as recommended; done on
  2026-12-03)
- Work-item: [WI-151](../work-items/WI-151-field-help.md)
- Canonical docs: [0003](../canonical/0003-task-management.md) sections 3 to 6 (what the
  fields mean); [WS-129](WS-129-a11y-contrast-focus-motion.md) (focus, contrast, motion);
  [WS-136](WS-136-links-ui.md) deviation 4 (the 24-pixel target size)

## Approach

### 1. Starting point, checked against `main` (`a30c3fa`)

Read, not run:

- 32 components have form fields. Most labels say what the field holds ("Title", "Name",
  "Email"), but some fields have rules or effects the label does not show: story points'
  steps, a column's category deciding what is "done", a project key that never changes, an
  agent's scopes, a token shown once.
- A few fields already carry a line of text under them, always visible: the project key's
  rule, "Follows its parent", "A sub-task's sprint is its parent's", the sprint-record
  warning. They are not changed (question 3).
- `src/components/ui/` has a `tooltip` (Radix) and no popover. `radix-ui` 1.8.1, installed,
  includes the popover; `lucide-react` 1.72.0 has `CircleHelp`. No dependency is added.
- The accessibility checks (`tests/e2e/accessibility.spec.ts` and three others) run axe on
  closed forms only.

### 2. The help button

One component, `FieldHelp`, with a `field` key:

- **The icon.** `CircleHelp`, 16 pixels, in a button of 24 by 24 pixels (axe's
  `target-size`), muted until hovered or focused, with the app's focus ring. It sits right
  after the label's text, in the label's row, outside the `<label>` element, so clicking it
  does not focus the field.
- **The button.** `type="button"`, so it never submits a form. Its accessible name is
  "About" and the field's name ("About story points"); `aria-expanded` says whether its box
  is open.
- **The box.** A Radix popover, not a tooltip (question 2): it opens on click, tap, Enter
  and Space, and closes on Escape, a click outside or the button again. Escape and the
  button put the focus back on the button, and so does a click on blank space; a click on
  another field or control leaves the focus there (deviation 2). It is not modal: the form stays usable and nothing behind it is hidden from
  a screen reader. Its text is announced when it opens. Inside a dialog it closes with Escape
  without closing the dialog, and it does not move the focus out of it.
- **Layout.** At most 20 rem wide, beside the button where there is room and below it
  where there is not; at 320 pixels it fits the screen. No motion for people who ask for
  reduced motion.

`src/components/ui/popover.tsx` is added in the style of the other `ui/` parts.

### 3. The fields

The recommendation (question 1): only fields whose meaning, rules or effect are not in their
label. Each box says what the field is for, then its rule.

| Where                                                 | Fields                                                               |
| ----------------------------------------------------- | -------------------------------------------------------------------- |
| A task's details, and "New task" where it has them    | Type, Severity, Priority, Story points, Sprint, Epic, Team, Due date |
| A task's parent and links                             | Parent, Link type                                                    |
| New project (deviation 1)                             | Key                                                                  |
| A column                                              | Category                                                             |
| Project settings                                      | Use sprints; Triage team and each layer's team                       |
| A sprint                                              | Goal, Start date, End date                                           |
| Completing a sprint                                   | Move the unfinished work to                                          |
| An agent                                              | Role, Scopes, Projects                                               |
| An agent's token                                      | Token name, Expiry                                                   |
| Inviting a person, and the People table's role column | Role                                                                 |
| Setting up, and accepting an invitation               | Password                                                             |

Not given one: names, titles, descriptions, emails, search boxes, filters, label names and
colours, and "Comments only".

### 4. The words

In `src/components/field-help/texts.ts`, one entry a field, each at most 200 characters,
plain sentences, no Markdown. A rule is written from the constant the validation uses,
never as a literal: story points from `STORY_POINTS_MAX` and the step, the password from
`PASSWORD_MIN_LENGTH`, the key from the schema's length, the expiry from the token
options. So a changed rule changes its help, and test 3 fails on a text that no component
uses or a field that has no text.

## Files

| Path                                                                                                                                           | Change                           |
| ---------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------- |
| `src/components/ui/popover.tsx`                                                                                                                | create                           |
| `src/components/field-help/field-help.tsx`, `field-help.test.tsx`                                                                              | create: section 2, tests 1 and 2 |
| `src/components/field-help/texts.ts`, `texts.test.ts`                                                                                          | create: section 4, test 3        |
| `src/components/task/details-section.tsx`, `parent-field.tsx`, `links-section.tsx`, `src/components/board/new-task-dialog.tsx`                 | modify: section 3, test 4        |
| `src/components/projects/new-project-dialog.tsx`, `column-dialog.tsx`, `sprints-section.tsx`, `triage-section.tsx`                             | modify: section 3, test 4        |
| `src/components/sprints/sprint-dialog.tsx`, `complete-sprint-dialog.tsx`                                                                       | modify: section 3, test 4        |
| `src/components/agents/agent-form.tsx`, `token-dialog.tsx`, `src/components/people/invite-dialog.tsx`, `people-table.tsx` (its "Role" heading) | modify: section 3, test 4        |
| `src/components/setup-form.tsx`, `accept-form.tsx`                                                                                             | modify: section 3, test 4        |
| the colocated tests of those components                                                                                                        | modify: test 4                   |
| `tests/e2e/accessibility.spec.ts`                                                                                                              | modify: tests 5 and 6            |

## Data model changes

None.

## API contract

None.

## Test plan (written first, in this order)

| #   | Level | Test                                                                                                                                                        | Covers criterion |
| --- | ----- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------- |
| 1   | unit  | `FieldHelp`: its name and `aria-expanded`; click, Enter and Space open it; Escape, outside and the button close it; the focus goes back; it submits no form | 2, 3, 4          |
| 2   | unit  | inside a dialog: Escape closes the box and not the dialog, and the focus stays in the dialog                                                                | 4                |
| 3   | unit  | the texts: each at most 200 characters; the rules match their constants; every text is used by a field, and every field of section 3 has one                | 1, 5, 6          |
| 4   | unit  | each form of section 3: the help button next to each listed field and none elsewhere; a submit after opening a box sends what it sent before                | 1, 4             |
| 5   | e2e   | a task's details and the agent form with a box open: no accessibility violation, in both themes, at 320 pixels and at full width                            | 7                |
| 6   | e2e   | on a touch device, a tap opens a box and a tap outside closes it                                                                                            | 2                |

Existing tests change only where they look up a button by a name the help button now
shares; the record lists each.

## Risks and open questions

Questions for the owner, each with a recommendation:

1. **Which fields.** **Recommend: section 3**, about twenty, where the label leaves out a
   rule or an effect. The alternative is every field, which puts the icon next to "Name"
   and "Email" and makes it noise.
2. **A popover or a tooltip.** **Recommend: a popover that opens on click (section 2)**,
   which works on touch and by keyboard and can be read at leisure. A tooltip on hover is
   quicker with a mouse but cannot be opened on a phone, and disappears while it is read.
3. **The lines already under some fields.** **Recommend: keep them**, because they warn
   before a mistake (a key that never changes, leaving a sprint's record). The alternative
   moves them into the boxes, which hides a warning behind a click.
4. **The words.** **Recommend: written in this item and reviewed by the owner in the pull
   request**, all in one file.

Risks:

- **Tests that find buttons by name.** "About story points" is chosen so that no existing
  `getByRole("button", { name: … })` matches it; test 4 and the full gate find any that do.
- **The words age.** A changed rule follows its constant (section 4); a changed meaning does
  not, and is caught only by review.
- **Crowded rows.** A label row with a badge or a note already gets the icon at its end; the
  accessibility checks at 320 pixels cover the task details and the agent form, not every
  form.
- **Not covered:** a real screen reader's speech, which axe does not check.

## Deviations

1. **No Key help in project details** (approved by the owner on 2026-12-03). Section 3 listed
   "New project and project details: Key", but the project details form has only Name and
   Description: the key is not a field there. The Key help is only in the New project
   dialog; section 3 and the Files table are corrected.
2. **The focus after a click outside** (approved by the owner on 2026-12-03). The text said a
   click outside closes the box "with the focus back on the button". Escape and the button
   put the focus back on the button, and so does a click on blank space; a click on another
   field or control leaves the focus there, so the click is not undone. Section 2 and WI-151's
   second criterion are corrected; test 1 covers the three cases.
3. **Constants for the rules** (recorded, no change of behaviour). `STORY_POINTS_STEP` (0.5)
   is exported from `src/lib/schemas/tasks.ts`, and `PROJECT_KEY_MIN_LENGTH` and
   `PROJECT_KEY_MAX_LENGTH` from `src/lib/schemas/projects.ts`; the schemas and the story
   points input use them, with the same validation as before, so the help texts can state
   the rules from them (section 4).
4. **Only in editable forms** (recorded). The help buttons are in the forms people fill in;
   the read-only views of the same fields (a task's details without write access) get none.
5. **Names that stay as they were** (recorded). A button inside a `<legend>` or a table
   heading would add "About …" to the name of its group or column. The agent form's three
   fieldsets and the token dialog's "Expires after" are named by the legend's text alone
   (`aria-labelledby`), and the People table's Role heading by `aria-label="Role"`.
6. **Disabled and read-only fields in a form keep their help** (recorded). An archived
   project's settings, a sub-task's epic and sprint, and a task of a completed sprint (its
   sprint shown as text) still show the button: the box explains why the field is as it is.
7. **Where the box opens** (recorded). Section 2 says beside the button where there is room
   and below it where there is not. Radix flips a side only to the opposite side, so the box
   opens to the right on screens 768 pixels and wider (`useIsMobile`) and below the button,
   aligned to its start, on narrower ones; at most 20 rem wide and never wider than the
   screen.
8. **Where test 4 lives** (recorded). The forms are tested through the pages that hold
   them, so test 4 is in `task-detail.test.tsx`, `board.test.tsx`, `projects-page.test.tsx`,
   `project-settings.test.tsx`, `sprints-section.test.tsx`, `sprint-backlog.test.tsx`,
   `sprint-board.test.tsx`, `agents.test.tsx`, `people-page.test.tsx`, `setup-form.test.tsx`
   and `accept-form.test.tsx`, with one shared check, `field-help/expect-field-help.ts`.

9. **The button is named by hidden text** (recorded, same accessible name). Section 2 left
   open how the button gets its name "About story points". With `aria-label`, Playwright's
   `getByLabel("Token name")` also found the button, since it matches `aria-label` by
   substring, and 20 e2e tests of the first gate failed. The name is now visually hidden
   text inside the button, so a lookup of a field by its label finds only the field, and no
   e2e test changed. The box keeps `aria-label`, as it exists only while open.

## Implementation record

- **Reproduced first:** nothing to reproduce; the work adds a feature.
- **Red:** `0a227a6`. Tests 1 to 4: 18 tests failed (no help buttons), and
  `field-help.test.tsx` and `texts.test.ts` failed to import the modules not yet written.
  Tests 5 and 6, run against the red source: the first run's two 320-pixel cases waited on
  the Activity region, which is not shown at that width; the second, waiting on the task's
  heading, timed out at 5 s while the task loaded. With a 15 s wait (`51e912d`), all five
  failed on the missing help button, the right reason.
- **Green:** `66244dd`, then `23e1de3`: the button measured 21 pixels, because the root font
  size is 14 px and `size-6` is 1.5 rem; it is now `size-[24px]`. `6ee5740`: deviation 9.
- **Existing tests changed:** `src/components/people/people-page.test.tsx`, "shows a
  placeholder while loading, then everyone with role, status and last seen": it compared
  the headers' `textContent`, which now holds the help button's hidden name; it reads the
  Role heading's `aria-label` instead. My own new test in `projects-page.test.tsx` expected
  an empty description in the body; the dialog sends none, as before, and the green commit
  corrected it. Every other change to an existing test file only adds tests.
- **Quality gate** (Docker PostgreSQL on 127.0.0.1:5433, this worktree's own databases):
  - `66244dd`: `pnpm check` passed. Unit and UI (`vitest --project unit --project ui`): 12
    failed under load (mostly 5 s timeouts), all passing when their files were run alone,
    except my `projects-page.test.tsx` expectation above.
  - WS-151 e2e on `66244dd`: 4 of 5 failed on the 21-pixel button; on `23e1de3`: all passed.
  - `8affe36` (`origin/main` `8bca601` merged in): `pnpm check` passed; `pnpm test`: 263
    files, 3346 tests passed; `pnpm test:e2e`: 137 passed, 20 failed on deviation 9.
  - `6ee5740`: `pnpm check` passed; `pnpm test`: 263 files, 3346 tests passed;
    `pnpm test:e2e`: 156 passed, 1 failed: `board.spec.ts` "a Member reorders and moves
    cards with clicks only" with `ECONNRESET` on an API request. Run again alone:
    `board.spec.ts`, 18 passed. `pnpm db:generate` and `pnpm openapi:generate`: no diff.
    `origin/main` still `8bca601`.

## Follow-ups

- The New project dialog's line under the key ("2 to 10 letters and digits, starting with a
  letter. It never changes.") and its key error message are still literals, not built from
  `PROJECT_KEY_MIN_LENGTH` and `PROJECT_KEY_MAX_LENGTH`. Read, not run.
