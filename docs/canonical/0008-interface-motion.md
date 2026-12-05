# 0008 — Interface motion

- Status: Proposed (the owner approves this doc with WS-170; approval is recorded on this line)
- Related: [WS-170](../work-specs/WS-170-home-count-up.md),
  [WT-16](../work-tracks/WT-16-ui-polish.md) item A,
  [WS-111](../work-specs/WS-111-board-drag-accessibility.md) decision 4 (reduced motion
  removes motion)

The web app has one animated component from the free React Bits catalogue: Count Up, on
the three numbers of the home dashboard. This doc is why that package is in the stack.

## 1. Context

The screens are shadcn/ui on Tailwind. Reduced motion already removes animation rather
than shortening it (WS-111 decision 4): the board uses `useReducedMotion`, and loading
skeletons use `motion-safe`. The home page is still a title and one sentence. WT-16 item
A turns it into a personal dashboard with the signed-in person's open tasks, their
overdue ones, the bugs filed by agents that nobody has picked up, and recent projects.

The owner asked to bring in components from the free React Bits catalogue (TypeScript
and Tailwind, source copied into the repo). On 2026-12-04 that catalogue's Count Up page
stated that the component depends on the `motion` package, and the site stated the free
library's license as MIT plus the Commons Clause: use in a product is allowed, and the
components themselves are not to be sold, sublicensed, or redistributed.

## 2. Summary of decisions

1. The web app gains one runtime dependency, the `motion` package, pinned exactly by
   WS-170. It exists so the vendored Count Up can run.
2. Count Up is the only React Bits component in the product. A second one is a new
   decision, and a new dependency (`gsap`, `three`, `ogl`, or anything else) is a new
   canonical-doc change.
3. It is used only for the three counts WT-16 item A shows: open tasks, overdue tasks,
   and bugs nobody has picked up. Recent projects stay ordinary links. Buttons, selects,
   dialogs, and the board are unchanged.
4. Each count runs once, from 0, when it comes into view: count mode, easing out, 0.4
   seconds. The label beside the number stays still. The three start together.
5. The accessible name is the final number for the whole animation.
6. With reduced motion, the final number is shown at once and nothing animates.
7. A later change to a number that is already visible replaces the displayed value. It
   does not count again from 0.
8. The component's source lives in `src/components/motion/`, with the upstream license
   notice kept on the file. Opanel's MIT license does not relicense that file.

## 3. Where the count is used

WT-16 item A decides which tasks are open, overdue, or an unpicked bug, and how the
dashboard is laid out. This doc only decides how those three numbers appear. The label
is ordinary text outside the count. A count of 0 is still that component: it shows 0.

The count runs once per mount. Within that mount it does not run again. The home page
is not a live board (doc 0002). If the number changes while it is on screen, decision 7
applies.

## 4. Reduced motion and the accessible name

Decision 6 follows WS-111: the animation is removed. The final number is what is painted
and what is in the accessibility tree from the first render. Intermediate ticks are not
exposed to assistive technology, and the count is not a live region.

## 5. The copied source

The file is the TypeScript and Tailwind Count Up from the free catalogue, copied in as
source. Its upstream license notice stays at the top of the file. No other React Bits
component is copied. Backgrounds, cursor effects, and the paid catalogue are out.

## 6. Out of scope

- Any motion on a page other than those three home counts.
- Replacing a shadcn/ui control, or changing fonts, spacing, or density (WT-16 leaves
  those as WI-155 set them).
- Making the home dashboard live.
- A general motion system, hover replay, an odometer roll, or compact number formats.

## 7. Questions decided by the owner

Each was asked on 2026-12-04, with the recommendation, and answered yes.

1. **Free catalogue only, TypeScript and Tailwind, source copied in, upstream license
   kept.** The paid catalogue stays out.
2. **Motion on the existing screens, only where it helps the work.** Controls stay.
   Backgrounds and cursor effects stay out.
3. **Count Up on the home counts, and the `motion` package.** `gsap`, `three`, and `ogl`
   stay out. A second component is a new decision.
4. **Count mode, easing out, 0.4 seconds, from 0, whole numbers.** The label stays
   still. The accessible name is the final number throughout.
5. **One work-item, after WT-16 item A.** This doc, the stack table, and the component
   are that item. No prototype: the dashboard it sits on is not built yet.

## 8. Changes to `AGENTS.md`

Applied when this doc is approved, by WS-170:

- **Section 2, tech stack:** a row "Interface motion | The `motion` package, for Count
  Up on the home counts (canonical doc 0008)".
- **Section 3, directory conventions:** under `components/`, a line `motion/` for
  vendored motion components whose upstream license is kept on the file.
