# WI-155 — A calmer, more colourful facelift

- Status: Done (approved by the owner on 2026-12-03, with the recommended answers to its
  open questions; done on 2026-12-03)
- Work-track: none: a visual refresh asked for by the owner on 2026-12-03
- Depends on: none
- Work-spec: [WS-155](../work-specs/WS-155-facelift.md)

## Outcome

Opanel keeps its quiet, dense look, but uses colour where it carries meaning:

1. **Tinted neutrals.** The pure greys of the theme (WS-008) take a faint cool tint that
   matches the blue primary, in light and dark mode. White stays white; nothing becomes
   pastel.
2. **Status colours.** The theme gains `success`, `warning` and `info` tokens next to
   `destructive`, each with a `-strong` text variant that reads at 4.5:1 or more on its
   own tint (the WS-129 pattern). Components use these tokens, never a raw Tailwind
   colour.
3. **Columns show their category.** On the board, a column in the `todo`, `in_progress`
   or `done` category has a thin accent at its top and a dot beside its name: neutral,
   `info` and `success`. The name stays the label; colour is never the only signal.
4. **Cards say more at a glance.** The type icon is tinted (Task `info`, Bug
   `destructive`, Story `success`), and the High priority icon uses `warning`. Urgent stays
   `destructive`; Low and Medium stay muted.
5. **The sidebar shows where you are.** The link of the current page is highlighted and
   carries `aria-current="page"`.

Out of scope: fonts, spacing and density (the 14 px base stays), layout, new components,
label colours (WS-108 already has its palette), a dark-mode default.

## Acceptance criteria

- [x] No neutral token in `globals.css` (`background`, `foreground`, `card`, `muted`,
      `border`, `sidebar` and their pairs) has chroma 0 except pure white; each tinted one
      keeps its WS-008 lightness within 0.01.
- [x] `success`, `warning` and `info`, each with `-strong`, exist in light and dark mode
      and are mapped in `@theme inline`; a `-strong` text on its token at 10 % reads at
      4.5:1 or more (unit test, both themes).
- [x] A board column shows its category accent and dot; the dot is `aria-hidden`.
- [x] A card's type icon and a High priority icon use the colours above; their accessible
      names are unchanged.
- [x] The current page's sidebar link has `aria-current="page"` and the active style; no
      other link has either.
- [x] No component outside `src/components/ui/` and `label-chip.tsx` uses a raw Tailwind
      palette colour (`red-600`, `blue-100`, …): a unit test scans `src/`.
- [x] axe (WCAG 2.2 AA) reports no violation, in both themes, on the board with one
      column of each category and cards of each type and priority, and on the sidebar.
- [x] Every existing accessibility check still passes in both themes.

## Notes

- 2026-12-03: direction from a `ui-ux-pro-max` review (Swiss minimalism, dense, low
  motion; the SaaS palette it returned is the current blue-600 primary). Its suggestion of
  a dark default and monospace headings was not taken: it would change the product's
  character, not refresh it.
