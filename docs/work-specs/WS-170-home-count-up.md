# WS-170 — The home counts count up to their number

- Status: Done (approved by the owner on 2026-12-05, with the recommendations of
  "Risks and open questions"; doc 0008 with it)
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

| Path                                      | Change                                              |
| ----------------------------------------- | --------------------------------------------------- |
| `docs/canonical/0008-interface-motion.md` | modify: status line becomes Approved, with the date |
| `AGENTS.md`                               | modify: the two edits in doc 0008 section 8         |
| `package.json`                            | modify: `motion`, exact version                     |
| `pnpm-lock.yaml`                          | modify: the lockfile for that install               |
| `src/components/motion/count-up.tsx`      | create: vendored Count Up, license header           |
| `src/components/home/home-count.tsx`      | create: `HomeCount` and `homeCountOptions`          |
| `src/components/home/home-count.test.tsx` | create: tests 1 to 4                                |
| the home dashboard WT-16 item A left      | modify: the three counts render `HomeCount`         |
| `tests/e2e/home.spec.ts`                  | modify: test 5                                      |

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

| #   | Level | Test                                                                                                                                                                     | Covers criterion                  |
| --- | ----- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------- |
| 1   | unit  | `homeCountOptions` is the list in section 3, field for field                                                                                                             | 0.4 seconds, count mode, ease out |
| 2   | unit  | `HomeCount` of 12: the accessible text is "12" on the first render; the animated digits are `aria-hidden`; there is no live region. The same for 0                       | accessible name, a count of 0     |
| 3   | unit  | with reduced motion, `HomeCount` of 12 shows "12", does not mount Count Up, and has no animation                                                                         | reduced motion                    |
| 4   | unit  | `HomeCount` of 12, then 13, shows "13" as its accessible text and as its visible text, and Count Up is not still mounted                                                 | a change is not a new count       |
| 5   | e2e   | `home.spec.ts`, `reducedMotion: "reduce"`: the home page has three `[data-home-count]` elements, each one's text is its number, and none of them has a running animation | the three counts, reduced motion  |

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

1. **The vendored file is not byte-for-byte upstream.** Section 2 allows changing what the
   gate requires. Prettier reformatted it and ESLint's autofix sorted the imports and wrote
   the four `type` aliases as `interface`. Strict TypeScript needed four small type fixes,
   each marked `WS-170` in the file: `onStart` and `onEnd` in `Live` accept `undefined`
   (`exactOptionalPropertyTypes`), and two array reads get a default or `?.`
   (`noUncheckedIndexedAccess`). None of them changes what the file does. Twelve lint
   errors were left in place rather than fixed in upstream logic: one file-scoped
   `eslint-disable` of `no-unnecessary-condition`, `prefer-nullish-coalescing` and
   `restrict-template-expressions`, with a reason, closed by a matching `eslint-enable`
   (the repo requires the pair). The header says all of this.
2. **The CLI wrote a `components.json` registries entry and the file in
   `src/components/`.** `pnpm dlx shadcn@latest add @react-bits/CountUp-TS-TW --yes` did
   not refuse. It added `"@react-bits": "https://reactbits.dev/r/{name}.json"` itself. That
   edit was reverted, so `components.json` is unchanged. The file it wrote, with CRLF line
   endings, was moved to `src/components/motion/count-up.tsx`. Its content matched the
   registry item's `content` field exactly, apart from line endings.
3. **`vitest.setup.dom.ts` gained an `IntersectionObserver`.** jsdom has none, and Count
   Up's `useInView` constructs one, so every UI test that renders the dashboard would
   throw. The stub never reports an intersection. A count under test stays on its first
   frame unless the test installs one that does, which `home-count.test.tsx` does for its
   "count ends" test.
4. **WS-173's `expectCount` helper changed.** It found the number by its text and checked
   the parent's text. With Count Up mounted, the count holds a hidden `0` and a visually
   hidden final number, so the helper now reads the one `[data-home-count]` in the region
   and the line around it as assistive technology does (`aria-hidden` subtrees left out),
   through the new test helper `src/components/home/readable-text.ts`. Accepted by the owner on
   2026-12-05, after the change was made.
5. **Two tests beyond the plan.** In test 2's group, a count that comes into view runs to
   its end and becomes the plain number, with the visually hidden duplicate gone (the
   `onEnd` swap in section 3). In test 4's group, a number that changes and changes back
   stays plain: it does not count again.

## Implementation record

- **Installed facts (rule 13), 2026-12-05.** The CLI installed `motion` 12.43.0 for the
  registry range `^12.23.12`; `package.json` pins `12.43.0`. In that version `motion/react`
  re-exports `framer-motion`, whose types declare `animate`, `useInView(ref, { once,
margin, ... })` and (through `motion-utils`) `cubicBezier`. `useInView` creates an
  `IntersectionObserver` in an effect, with no guard for its absence. Count Up's count mode
  writes digits into a text node from `animate(0, duration, { onUpdate })`, motion's
  JavaScript clock, not CSS or Web Animations.
- **Docs first.** Commit a7df788: doc 0008 Approved, `AGENTS.md` section 2 row and section 3
  line, word for word from doc 0008 section 8 (Prettier re-padded the stack table). Then
  52869a7: `motion` and the vendored file.
- **Red.** Tests 1 to 4 failed to load: `./home-count` did not exist. Test 5 failed at
  `toHaveCount(3)`: the dashboard had no `[data-home-count]`.
- **Green.** a08b32a: `HomeCount` and `homeCountOptions`; tests 1 to 4 and the two extra
  tests passed. 1e81145: the dashboard's `Count` renders `HomeCount` inside its existing
  styled number span, so labels, links and singular or plural words are unchanged; test 5
  and WS-173 tests 7 and 8 passed. `HomeCount` keeps the first value in state
  (`countedTo`), and a `settled` flag that the count's end, a changed value, or reduced
  motion sets for the rest of the mount.
- **Evidence.** A screenshot of the dashboard 120 ms after load shows "10 open tasks" on
  its way to 12, with the labels still; the next shows 12. Taken with a throwaway
  Playwright spec, not committed.
- **Gate.** `pnpm check` passed on 1988e34. `pnpm test`: on 1c88f0f 3675 passed (288 files); on 1988e34 3674 passed and `scripts/docs-index.test.ts` "lists every doc once" failed at 10.8 s under load, then passed alone (13 of 13). `pnpm test:e2e` on
  1c88f0f: 168 passed, 1 failed: `security-headers.spec.ts` "cannot run a script without
  the nonce" got the directive `script-src` where it expects `script-src-attr`, on
  `/sign-in`, which renders no count. Re-run of that file with `home.spec.ts` after the
  review fixes (1988e34): 8 passed.

### Review

`/code-review` against `main`, on 1c88f0f. Spec axis: no missing requirement, no scope
creep beyond the two tests in Deviations 5. Standards axis: no hard violation in the code;
the CHANGELOG line and status lines were not yet written (done in this commit).

| Finding                                                                                | Answer                                                                                                                                                            |
| -------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Possible Duplicated Code: `accessibleText` and `readText` in the two test files        | Fixed: one helper, `src/components/home/readable-text.ts`.                                                                                                        |
| Possible Mysterious Name: `first`                                                      | Fixed: `countedTo`.                                                                                                                                               |
| Test 5's `getAnimations()` cannot see motion's JavaScript-driven animation             | Fixed: removed. The absent `[data-home-count-animation]` element is what shows nothing runs; a comment says so.                                                   |
| Possible Duplicated Code: the `IntersectionObserver` stub in the setup and in one test | Kept. They differ in the one method that matters (`observe` reports an intersection or not); the setup file exports nothing to share.                             |
| The header adds "not to be sold, sublicensed or redistributed on its own"              | Kept. It is doc 0008 section 1's reading of the Commons Clause as React Bits stated it on 2026-12-04, which the owner approved.                                   |
| Test 3 checks `.tabular-nums` is absent as a sign that Count Up is not mounted         | Kept. `HomeCount` is rendered alone there, so the class can only come from Count Up's root; the `[data-home-count-animation]` check beside it is the primary one. |
| A file-wide `eslint-disable` rather than per line                                      | Kept. It is the "rules off for this file" choice of Deviations 1, with a reason and a matching `eslint-enable`.                                                   |
| Test 1 compares a constant to a literal                                                | Kept. Section "Seams" names `homeCountOptions` as the seam for 0.4 seconds, count mode and ease out.                                                              |

## Follow-ups

From `/retro` on this session:

1. **Flaky CSP test.** `tests/e2e/security-headers.spec.ts` "cannot run a script without
   the nonce" once received `script-src` instead of `script-src-attr` in a full run and
   passed on re-run. It resolves on the first `securitypolicyviolation` event, so any other
   violation on `/sign-in` in that window wins. It should wait for the event whose
   `effectiveDirective` it expects, or record all of them.
2. **Vendored files have no lint convention.** Nothing in `CODING_STANDARDS.md` or
   `eslint.config.mjs` says how a copied third-party file meets the gate. This item chose
   autofixes, marked type fixes, and a file-scoped disable of three rules. A future
   vendored component should not have to decide again: either an ESLint override for
   `src/components/motion/**` or a standards line naming this pattern.
3. **The shadcn CLI writes outside `components.json`'s `ui` alias and edits the config.**
   For a namespaced registry item it wrote `src/components/CountUp.tsx` with CRLF line
   endings and added a `registries` entry without asking. A note beside the stack row, or
   in CONTRIBUTING, would save the next vendoring the clean-up.
