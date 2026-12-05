# WS-170 — The home counts count up to their number

- Status: Proposed (the owner approves this spec before any code; approval is recorded
  on this line)
- Work-item: [WI-170](../work-items/WI-170-home-count-up.md)
- Canonical docs: [0008](../canonical/0008-interface-motion.md) (written with this spec;
  its status becomes Approved when this spec is approved),
  [WS-111](WS-111-board-drag-accessibility.md) decision 4

## Approach

Canonical doc 0008 is the behaviour. This spec is how it is built. WT-16 item A must
already be Done: it renders the three counts and their labels. This item wraps each
number and does not move, rename, or recompute it.

Installed facts read on 2026-12-04, before this spec (`AGENTS.md` rule 13 applies again
at implementation, against the version actually installed):

- Count Up's registry item `CountUp-TS-TW` imports `animate`, `cubicBezier`, and
  `useInView` from `motion/react`, and declares a dependency `motion@^12.23.12`. Its
  `useInView` is `{ once: true }`, so one mount counts once. That is doc 0008's once
  per mount. Scrolling the same number out of view and back does not run it again.
- The same file, in count mode, writes intermediate digits into the text node. Its first
  painted text is the `from` value. It also skips its own animation when
  `prefers-reduced-motion: reduce` matches, but only after an effect, so the first paint
  can still be 0.
- `useReducedMotion` (`src/hooks/use-reduced-motion.ts`) is false on the server and true
  when the person has asked for reduced motion. That is the hook this item uses.
- The install command published on the Count Up page is
  `npx shadcn@latest add @react-bits/CountUp-TS-TW`. This repo uses pnpm, so the
  implementation runs that CLI through `pnpm dlx`. `components.json` points the `ui`
  alias at `@/components/ui`; the copied file is moved out of there (below).

### 1. Canonical doc and the stack table

On approval, doc 0008's status line becomes Approved with the date, and `AGENTS.md`
gains the two edits in that doc's section 8. Those land before `motion` is added to
`package.json`. The version is the exact `motion` version installed to satisfy the
registry range, with no caret, recorded in the implementation record. The wrapper does
not import `motion` itself.

### 2. The vendored file

Copy Count Up (TypeScript + Tailwind) and move it to `src/components/motion/count-up.tsx`.
No second copy remains under `src/components/ui/`. Add a header comment that names the
upstream license as stated by React Bits on 2026-12-04: MIT plus the Commons Clause,
use in this product allowed, the component not relicensed under Opanel's MIT license.
The rest of the file stays as copied. If typecheck or lint fails, change only what the
gate requires, with a reason on any `eslint-disable`, and record it under Deviations.
No `any`.

### 3. The home count

`HomeCount` in `src/components/home/home-count.tsx` is a client component. Its prop is
`value`, a whole number, 0 or greater. It renders a root element with `data-home-count`.

The tuning is one exported const, `homeCountOptions`, and the component passes it
through:

- `from: 0`
- `duration: 0.4`
- `mode: "count"`
- `easing: "easeOut"`
- `trigger: "view"`
- `replayOnHover: false`
- `direction: "up"`
- `format: "standard"`

No `separator`, `prefix`, `suffix`, `decimals`, or `delay`. The label stays outside
`HomeCount`, in whatever WT-16 item A rendered.

When `useReducedMotion()` is true, the root's only text is `value`, Count Up is not
mounted, and nothing is `aria-hidden`.

When it is false, Count Up is mounted once for the value from the first render, inside
an `aria-hidden` element, with `homeCountOptions` and `to` set to that first value. A
visually hidden element (`sr-only`) carries the current `value` and is the accessible
name. There is no `aria-live`.

Count Up's `onEnd` swaps the hidden animation for the plain number `value`, and removes
the visually hidden duplicate so the number is not read twice. If `value` changes before
or after that, including during the 0.4 seconds, the animation is dropped the same way
and the plain text becomes the new value. That is doc 0008 decision 7: the vendored
component would otherwise animate from its current figure to the new one, and this
wrapper does not let it.

The three dashboard counts each render one `HomeCount`. They are given no delay, so
when they are on screen together they start together. Recent projects are not wrapped.

### 4. Wiring

The three numbers WT-16 item A shows are passed as `value`. The labels and links A
wrote stay. `tests/e2e/home.spec.ts` is extended; it is not replaced.

## Files

| Path                                                | Change                                                                        |
| --------------------------------------------------- | ----------------------------------------------------------------------------- |
| `docs/canonical/0008-interface-motion.md`           | modify: status line becomes Approved, with the date                           |
| `AGENTS.md`                                         | modify: the two edits in doc 0008 section 8                                   |
| `package.json`                                      | modify: `motion`, exact version                                               |
| `pnpm-lock.yaml`                                    | modify: the lockfile for that install                                         |
| `src/components/motion/count-up.tsx`                | create: vendored Count Up, license header                                     |
| `src/components/home/home-count.tsx`                | create: `HomeCount` and `homeCountOptions`                                    |
| `src/components/home/home-count.test.tsx`           | create: tests 1 to 4                                                          |
| the home dashboard WT-16 item A left                | modify: the three counts render `HomeCount`                                   |
| `tests/e2e/home.spec.ts`                            | modify: test 5                                                                |

A `components.json` registries entry is added only if the CLI refuses the install
without one, and that edit is recorded under Deviations.

## Data model changes

None.

## API contract

None.

## Seams

`HomeCount`, rendered with Testing Library, is the seam for the number a person and a
screen reader get, for reduced motion, and for a value that changes. It misses the
easing curve inside the vendored file. `homeCountOptions` is the seam for the 0.4
seconds, count mode, and ease out: `motion` runs on its own clock, so a timer test
would not lock those. The home page in Playwright is the seam that the three dashboard
counts use `HomeCount` and that reduced motion leaves them still. It misses a sighted
check of the 0.4 second rise, which `/code-review` checks against section 3.

## Test plan (written first, in this order)

| #   | Level | Test                                                                                                                                                                                                                                                                                                                                                                                                                          | Covers criterion                  |
| --- | ----- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------- |
| 1   | unit  | `homeCountOptions` is the list in section 3, field for field                                                                                                                                                                                                                                                                                                                                                                  | 0.4 seconds, count mode, ease out |
| 2   | unit  | `HomeCount` of 12: the accessible text is "12" on the first render; the animated digits are `aria-hidden`; there is no live region. The same for 0                                                                                                                                                                                                                                                                            | accessible name, a count of 0     |
| 3   | unit  | with reduced motion, `HomeCount` of 12 shows "12", does not mount Count Up, and has no animation                                                                                                                                                                                                                                                                                                                              | reduced motion                    |
| 4   | unit  | `HomeCount` of 12, then 13, shows "13" as its accessible text and as its visible text, and Count Up is not still mounted                                                                                                                                                                                                                                                                                                      | a change is not a new count       |
| 5   | e2e   | `home.spec.ts`, `reducedMotion: "reduce"`: the home page has three `[data-home-count]` elements, each one's text is its number, and none of them has a running animation                                                                                                                                                                                                                                                      | the three counts, reduced motion  |

Test 3 stubs `matchMedia` the way `use-reduced-motion.test.tsx` does. Test 5 uses the
three counts WT-16 item A already renders; it does not invent a fourth number. It runs
red first because those counts have no `data-home-count` until `HomeCount` wraps them.

The license header is read in review against section 2, not asserted by scanning the
file in a test.

## Risks and open questions

1. **Server HTML.** `useReducedMotion` is false on the server, so the first HTML can
   include Count Up sitting on 0, plus the visually hidden final number. After
   hydration, a person who asked for reduced motion gets the plain number. Recommended:
   accept that, as the hook already documents a false server snapshot. The accessible
   name is the final number in either HTML.
2. **The Commons Clause.** The copied file is in a public MIT repository. The notice on
   the file is what keeps Opanel's MIT license from relicensing it. Recommended: that
   notice, and no other React Bits file. Already decided with doc 0008; recorded here
   so the approval of this spec covers it.
3. **WT-16 item A has no number yet.** The `Depends on:` line is updated to that number
   when the item is reserved. This spec does not guess A's component path: section 4
   says to wrap the three counts A shipped.

## Deviations

None yet.

## Implementation record

Filled while implementing.

## Follow-ups

None yet.
