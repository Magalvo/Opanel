# WS-155 — A calmer, more colourful facelift

- Status: Done (approved by the owner on 2026-12-03, with the recommended answers to its
  open questions; done on 2026-12-03)
- Work-item: [WI-155](../work-items/WI-155-facelift.md)
- Canonical docs: [0003 task management](../canonical/0003-task-management.md) (column
  categories, priority, task types)

## Approach

Colour goes into the **theme tokens** and is used only where it means something: a
column's category, a card's type and priority, the current page. Every other surface stays
neutral, so the colour does not add up to noise. The work is CSS variables plus a few class
changes; no new dependency, no new component, no data or API change.

### 1. Tinted neutrals (`src/app/globals.css`)

The WS-008 neutrals are pure greys (`oklch(L 0 0)`). Each one keeps its lightness and takes
hue 260 (the primary's) at a low chroma, as Tailwind's `slate` does:

| Token group                                | Light chroma | Dark chroma     |
| ------------------------------------------ | ------------ | --------------- |
| `foreground`, `*-foreground` (text)        | 0.010        | 0.004           |
| `muted`, `secondary`, `accent`, `sidebar*` | 0.006        | 0.012           |
| `border`, `input`                          | 0.008        | as today, alpha |
| `background`, `card`, `popover` (light)    | 0 (white)    | 0.010           |

`muted-foreground` keeps its WS-008 lightness, so its contrast does not drop.

### 2. Status tokens

Added in `:root`, `.dark` and `@theme inline`, beside `destructive` / `destructive-strong`:

| Token            | Light                      | Dark                       |
| ---------------- | -------------------------- | -------------------------- |
| `success`        | `oklch(0.627 0.170 149.2)` | `oklch(0.723 0.192 149.6)` |
| `success-strong` | `oklch(0.448 0.119 151.3)` | `oklch(0.871 0.150 154.4)` |
| `warning`        | `oklch(0.769 0.188 70.1)`  | `oklch(0.828 0.189 84.4)`  |
| `warning-strong` | `oklch(0.473 0.137 46.2)`  | `oklch(0.924 0.120 95.7)`  |
| `info`           | `oklch(0.623 0.214 259.8)` | `oklch(0.707 0.165 254.6)` |
| `info-strong`    | `oklch(0.424 0.199 265.6)` | `oklch(0.882 0.059 254.1)` |

The base token is for fills and accents (column top border, dot, tint `bg-*/10`); the
`-strong` one is for text and for icons that carry meaning, which need 3:1 (WCAG 1.4.11)
and get 4.5:1. The values above are the starting point; the unit test decides.

### 3. Where the colour goes

| Place              | Change                                                                                                                                                                                                |
| ------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `board-column.tsx` | `border-t-2` in `border-muted-foreground/40`, `border-info` or `border-success` by category; a `size-2 rounded-full` dot before the name, `aria-hidden`. The category badge stays as the text signal. |
| `task-card.tsx`    | Type icon: `text-info-strong` (Task), `text-destructive-strong` (Bug), `text-success-strong` (Story). Badge text stays muted.                                                                         |
| `task-meta.tsx`    | `high` priority: `text-warning-strong` instead of `text-foreground`.                                                                                                                                  |
| `app-sidebar.tsx`  | `isActive` on `SidebarMenuButton` (it sets `data-active` and its style) from `usePathname()`: active when the path is the link or below it; `aria-current="page"` on the `Link`.                      |
| `globals.css`      | Sidebar active style: `sidebar-accent` takes a primary tint (`oklch(0.955 0.02 262)` light, `oklch(0.275 0.04 262)` dark) so the current page reads as the brand colour, quietly.                     |

## Files

| Path                                          | Change |
| --------------------------------------------- | ------ |
| `src/app/globals.css`                         | modify |
| `src/app/theme-tokens.test.ts`                | create |
| `src/app/no-raw-palette.test.ts`              | create |
| `src/components/board/board-column.tsx`       | modify |
| `src/components/board/board.test.tsx`         | modify |
| `src/components/board/task-card.tsx`          | modify |
| `src/components/board/task-card.test.tsx`     | modify |
| `src/components/task/task-meta.tsx`           | modify |
| `src/components/app-shell/app-sidebar.tsx`    | modify |
| `src/components/app-shell/app-shell.test.tsx` | modify |
| `tests/e2e/accessibility.spec.ts`             | modify |
| `CHANGELOG.md`                                | modify |

## Data model changes

None.

## API contract

None.

## Test plan (written first, in this order)

| #   | Level       | Test                                                                                                                                                                               | Covers criterion |
| --- | ----------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------- |
| 1   | unit        | `theme-tokens.test.ts`: parses `globals.css`; every neutral token except white has chroma > 0 and its WS-008 lightness ± 0.01, in both themes                                      | 1                |
| 2   | unit        | Same file: `success`, `warning`, `info` and their `-strong` exist in `:root`, `.dark` and `@theme inline`; each `-strong` on `card` and on its base at 10 % over `card` is ≥ 4.5:1 | 2                |
| 3   | unit        | `no-raw-palette.test.ts`: no `.tsx` under `src/` outside `components/ui/` and `label-chip.tsx` contains a raw palette class (`(bg\|text\|border\|ring\|fill)-(red\|blue\|…)-\d+`)  | 6                |
| 4   | integration | `board.test.tsx`: a column of each category has its accent class; the dot is `aria-hidden`                                                                                         | 3                |
| 5   | integration | `task-card.test.tsx`: each type's icon and the High priority icon have their colour class; accessible names unchanged                                                              | 4                |
| 6   | integration | `app-shell.test.tsx`: on `/teams` and `/teams/x`, "Teams" has `aria-current="page"` and `data-active`; the others have neither                                                     | 5                |
| 7   | e2e         | `accessibility.spec.ts`: a board with one column of each category and cards of each type and priority, and the sidebar on that page, have no axe violation in light and dark mode  | 3, 4, 5, 7       |
| 8   | e2e         | The whole existing `accessibility.spec.ts` passes unchanged                                                                                                                        | 8                |

Test 2 computes contrast from OKLCH with a small converter in the test (OKLCH → OKLab →
linear sRGB → WCAG luminance), about 30 lines, no dependency.

## Risks and open questions

1. **Type icon colours.** Recommendation: tint all three (Task blue, Bug red, Story green),
   so the type reads before the word. Alternative: tint only Bug, the one triage cares
   about, for even less colour.
2. **Neutral tint hue.** Recommendation: hue 260 (cool, matches the blue primary).
   Alternative: keep pure greys and add colour only through sections 2 and 3, the smallest
   change.
3. **Visual regression.** Recommendation: no screenshot baselines in Playwright (they differ
   between Windows, macOS and CI and would be flaky); the PR carries before/after
   screenshots of the board, a task and the sidebar in both themes. Alternative: Playwright
   `toHaveScreenshot` on the board, Linux CI only.

- Risk: dark-mode tints can read as "blue-ish grey" on some screens; the chroma is kept at
  or under 0.012 for that reason.
- Not covered by tests: whether the result _looks_ better. That is the owner's call on the
  PR screenshots.

## Deviations

1. **Dark `sidebar-accent` is `oklch(0.275 0.04 262)`, not `0.28`.** The text above asked
   for 0.28, which is 0.011 from the WS-008 lightness (0.269) and so broke this spec's own
   rule of 0.01 (test 1). 0.275 keeps the rule; the look does not change. The text above is
   corrected.
2. **The sidebar became a client component** (`"use client"` in `app-sidebar.tsx`), since
   `usePathname()` needs one. Its links are now one `NavLink` each; the links, their order
   and who sees them are unchanged (the existing `app-shell.test.tsx` tests pass as they
   were).

## Implementation record

- **Reproduced first:** the neutrals were pure greys (`oklch(L 0 0)`), there were no
  `success`, `warning` or `info` tokens, columns had no accent, type icons and High
  priority had no colour, and no sidebar link was ever marked current.
- **Red:** `f72e22b`, 47 failing tests: 32 neutral-token, 7 status-token, 4 card, 2
  sidebar and 1 column test, and the raw palette scan, which failed only by its 5 s time
  limit under the full run. That scan passes on the old code: it guards a rule the code
  already kept (only `label-chip.tsx` and `components/ui/` use raw palette colours), so it
  is kept as a guardrail, with a 30 s limit. "No link current outside the navigation"
  passed on the old code too, as expected.
- **Green:** `769e38d`.
- **Existing tests changed:** none. `app-shell.test.tsx` gained a `usePathname` in its
  `next/navigation` mock.
- **Quality gate:** `pnpm check` on `769e38d`: first run failed (a `string` href against
  typed routes; a `type` instead of an `interface` in the test; Prettier on this spec), all
  three fixed before the commit, then typecheck, lint and format pass. `pnpm test` (unit
  and ui) on the green code: 2048 passed, 1 failed, `scripts/docs-index.test.ts`, by its
  10 s limit under load; it passes alone and is not touched here.
  `tests/e2e/accessibility.spec.ts` with 4 workers: 14 failed by timeouts, a different set
  on each run, with the pages rendered; with `--workers=2`: 41 passed (4.5 min), the two
  WS-155 checks included. Full gate on `769e38d`: `pnpm test` 3451 passed, 1 failed
  (`scripts/docs-index.test.ts`, 5 s timeout under load, as above); `pnpm test:e2e
--workers=2` 159 passed (6.9 min).
- **Screenshots:** the board in both themes, before (`origin/main`'s styling files) and
  after, taken by a temporary Playwright script against the end-to-end database, not
  committed.

## Follow-ups
