# WI-170 — The home counts count up to their number

- Status: Proposed (a small change; the owner approves it with WS-170, recorded on this
  line)
- Work-track: none
- Depends on: WT-16 item A (the home page as a personal dashboard). That item has no
  work-item number yet. When it is reserved, this line names that number. This item does
  not start until that item is Done.
- Work-spec: [WS-170](../work-specs/WS-170-home-count-up.md)

## Outcome

On the home dashboard, the three counts each rise from 0 to their value once, in 0.4
seconds, when they come into view. The counts are the signed-in person's open tasks,
their overdue tasks, and the bugs filed by agents that nobody has picked up. The words
beside each number stay still. A screen reader reads the final number at once, and a
person who has asked for reduced motion sees that number with no animation. The count
runs once each time it mounts. A number that changes while it is already on screen
changes to the new value and does not count from 0 again.

The behaviour is canonical doc 0008. Recent projects, the board, and every control are
unchanged.

## Acceptance criteria

- [ ] The home dashboard's three counts (open tasks, overdue tasks, unpicked bugs) each
      count from 0 to their value once each time they mount, and the label beside each
      stays still. Recent projects do not count.
- [ ] From the first render, the accessible name of each count is its final number.
      Intermediate values are not exposed, and the count is not a live region.
- [ ] With reduced motion, each count shows its final number and runs no animation.
      Without it, the count is the one canonical doc 0008 describes: count mode, easing
      out, 0.4 seconds.
- [ ] Changing a count that is already visible replaces the shown value with the new
      one and does not start again from 0. A count of 0 shows 0.
- [ ] `motion` is a pinned runtime dependency. Count Up's source is in
      `src/components/motion/` with the upstream license notice on the file. Canonical
      doc 0008 is Approved, and `AGENTS.md` sections 2 and 3 match its section 8.
- [ ] The full quality gate passes.

## Notes

- Decided with the owner on 2026-12-04. The free React Bits catalogue, TypeScript and
  Tailwind, Count Up only.
- WT-16 item A decides which tasks those three numbers include, and the layout around
  them. This item only changes how the numbers appear.
