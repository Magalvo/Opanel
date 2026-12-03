# WS-156 — The task page in two columns

- Status: Done (approved by the owner on 2026-12-03, with the recommended answers to its
  open questions; done on 2026-12-03)
- Work-item: [WI-156](../work-items/WI-156-task-page-layout.md)
- Canonical docs: [0003 task management](../canonical/0003-task-management.md)

## Approach

A layout change only: no new field, no change to what is saved or when.

### 1. The layout (`task-detail.tsx`)

The article becomes a CSS container (`@container`), so the page and the dialog follow the
space they have, not the window. Inside it, one grid:

```text
<article @container>
  <header>            key, title, Delete task (unchanged)
  {status}
  <div grid  @3xl: columns minmax(0,1fr) 17rem, areas "content side" / "rest side">
    content   <form id=F>  title, description  </form>
    side      <aside aria-label="Properties">  @3xl: sticky top-0, self-start
                parent, column, sprint, type, severity, priority, person, team,
                epic, due date, story points, labels
                reporter, created, updated
                <Button type=submit form=F> Save changes
    rest      sub-tasks, links, bug reports, activity
```

Below `@3xl` (48 rem of container width) the grid is one column, in DOM order: content,
side, rest. Grid areas place `side` beside both `content` and `rest` on a wide container
without changing the DOM order, so the reading and focus order is the same at every width
(WCAG 1.3.2, 2.4.3).

### 2. One form across two places (`details-section.tsx`)

The properties sit outside the `<form>` element, since the activity's comment form must
not be nested in it. They join it through the HTML `form` attribute: the due date and
story points inputs and the Save button carry `form={formId}`, so Enter in them and the
button submit the one form, as today. The state stays where it is: `DetailsSection` keeps
its draft, errors and save, and takes a `layout` render prop that receives the two parts:

```tsx
<DetailsSection
  {...props}
  layout={({ content, properties }) => (
    <>
      <div className="[grid-area:content]">{content}</div>
      <aside aria-label="Properties" className="[grid-area:side] …">
        {properties}
      </aside>
    </>
  )}
/>
```

The read-only view (Viewer, archived project) returns the same two parts: title and
description as text in `content`, the `dl` of values in `properties`. `ParentField` moves
into `properties`.

### 3. The dialog (`task-dialog.tsx`)

`sm:max-w-3xl` becomes `sm:max-w-5xl` (64 rem), so the dialog has room for both columns
on a laptop. Below that it is one column, like the page.

## Files

| Path                                       | Change |
| ------------------------------------------ | ------ |
| `src/components/task/task-detail.tsx`      | modify |
| `src/components/task/details-section.tsx`  | modify |
| `src/components/task/task-dialog.tsx`      | modify |
| `src/components/task/task-detail.test.tsx` | modify |
| `tests/e2e/task-detail.spec.ts`            | modify |
| `tests/e2e/accessibility.spec.ts`          | modify |
| `CHANGELOG.md`                             | modify |

## Data model changes

None.

## API contract

None.

## Test plan (written first, in this order)

| #   | Level | Test                                                                                                                                                                                                         | Covers criterion |
| --- | ----- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------- |
| 1   | ui    | `task-detail.test.tsx`: a region "Properties" holds parent, column, type, severity, priority, person, team, epic, due date, points, labels, reporter, created, updated; title and description are outside it | 1                |
| 2   | ui    | Same file: in document order, Title, Description, the Properties region, Save changes, Sub-tasks, Links, Activity                                                                                            | 2                |
| 3   | ui    | Same file: editing the title and the priority, then Save changes, sends one `PATCH` with both; Enter in Story points sends it too                                                                            | 3                |
| 4   | ui    | Same file: a Viewer gets the same region with read-only values, and no Save                                                                                                                                  | 6                |
| 5   | e2e   | `task-detail.spec.ts`: at 1280 px, page and dialog, the region's left edge is right of the description's right edge; after scrolling to Activity, Save is in the viewport                                    | 4                |
| 6   | e2e   | Same file: at 390 px, the region is below the description and above Sub-tasks (extends the existing phone-width test, which checks no horizontal scroll)                                                     | 5                |
| 7   | e2e   | `accessibility.spec.ts`: the task page and the dialog, editable and read-only, no axe violation in light and dark mode                                                                                       | 7                |
| 8   | all   | The existing task page tests pass unchanged                                                                                                                                                                  | 8                |

## Risks and open questions

1. **Save for the properties.** Recommendation: keep one Save for the form, as today, now
   always in view in the panel. Alternative: save each property as soon as it changes, as
   column and sprint already do; quicker to use, but it changes conflict handling and the
   task history (one entry per field), so it would be an item of its own.
2. **Dialog width.** Recommendation: `sm:max-w-5xl`, two columns in the dialog on a laptop.
   Alternative: keep `sm:max-w-3xl`, where the container query keeps one column, so only the
   full page gets two.
3. **Delete task** stays in the header here; WT-16 item F moves destructive actions out of
   the everyday ones everywhere at once.

- Risk: the `form` attribute ties fields to a form by id; a field that leaves the panel
  without it would not submit on Enter. Test 3 covers the two text fields that submit.
- Not covered: how it looks. Before and after screenshots of the page and the dialog, in
  both themes and at phone width, go in the pull request.

## Deviations

1. **The rest is outside the "Details" region, through a subgrid.** The text above put
   sub-tasks, links, bug reports and activity in the same grid as the details. Inside the
   region, existing tests that look within "Details" found a second "Preview" button (the
   comment editor's) and a second "Severity" (the bug section's). `DetailsSection` now
   renders an outer grid: the "Details" section spans both columns and both rows as a
   CSS subgrid (content, then the "Properties" aside), and the rest follows it, placed in
   the first column's second row. The DOM order is unchanged: content, properties, rest.
   The layout is still chosen by `DetailsSection`, from a `rest` prop, not a `layout`
   render prop.
2. **The panel scrolls with the page; only Save is pinned.** A panel pinned to the top
   (`sticky`) is about 770 px tall with every field, more than a 1280 × 800 screen shows
   below the header, so its lower fields (story points, labels, person) stayed out of
   reach until the end of the page. The panel scrolls with the page, and "Save changes" is
   pinned to the foot of the screen (or of the dialog) while the panel is on it. Further
   down a long activity, once the panel has scrolled away, Save goes with it. Criterion 4
   of WI-156 and test 5 say so now: Save is in view at the top of the page and after
   scrolling to Story points. This changes behaviour against the approved text: accepted
   by the owner on 2026-12-03.
3. **Enter submits through a key handler.** The two text fields outside the form keep
   the `form` attribute, and also call `form.requestSubmit()` on Enter: not every browser
   and test library finds a submit button outside its form for implicit submission.

## Implementation record

- **Reproduced first:** the task page was one column; no "Properties" region existed.
- **Red:** `104b6db`: 4 ui tests (WS-156 tests 1 to 4) and 4 e2e tests (tests 5 and 6, and
  test 7 in both themes) failed, each for the missing "Properties" region.
- **Green:** `5ac96f4`.
- **Existing tests changed:** none. The new e2e test 5 was changed before green, for
  deviation 2.
- **Quality gate** on `5ac96f4`: `pnpm check` passes. `pnpm test`: 3413 passed, 2 failed,
  both in `scripts/agent-skills.test.ts` (WS-154 tests 2 and 3), because this worktree is
  a sparse checkout without `.claude/skills` (Windows refused its links); not touched here,
  and CI checks out in full. `pnpm test:e2e --workers=2`: 161 passed (6.4 min). Run before
  `main` gained `25e6cf1` (a docs-only reservation of WI-157), on which the branch was
  rebased before it was pushed, and then the merge of WI-155 (`8289cb5`), which was merged
  into the branch, keeping both sides of the two conflicts (each item's new test in
  `tests/e2e/accessibility.spec.ts`, and each line in `CHANGELOG.md`). The merge result
  holds the same files as a rebase on `8289cb5` that ran the gate: `pnpm check` passes;
  `pnpm test` 3464 passed, the same 2 `agent-skills` failures; `pnpm test:e2e
--workers=2` 163 passed (6.4 min).
- **Screenshots:** the task page in both themes, the dialog and the phone width, before
  (`origin/main`'s three task files) and after, by a temporary Playwright script against
  the end-to-end database, not committed.

## Follow-ups
