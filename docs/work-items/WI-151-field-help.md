# WI-151 — Help next to the fields people fill in

- Status: Done (approved by the owner on 2026-12-02, with WS-151; done on 2026-12-03)
- Work-track: none: asked by the owner on 2026-12-02 (index follow-up "Help next to the
  fields people fill in")
- Depends on: none
- Work-spec: [WS-151](../work-specs/WS-151-field-help.md)

## Outcome

Every form field whose meaning or rules are not obvious from its label has a help icon, a
circle with a question mark, next to the label. Opening it shows a short box that says what
the field is for and its rules. It works the same by pointer, keyboard, touch and screen
reader, and changes nothing that is sent.

## Acceptance criteria

- [x] The fields of WS-151 section 3, and only those, have the help icon next to their
      label.
- [x] Clicking, tapping, Enter or Space on the icon opens its box; Escape, a click outside
      or the icon again closes it. The focus goes back to the icon, except after a click on
      another field or control, where it stays (WS-151 deviation 2).
- [x] The icon's accessible name names its field ("About story points"), it says whether
      its box is open, and a screen reader reads the box when it opens.
- [x] Opening a box neither submits nor changes the form, and does not move the focus out
      of a dialog it is in.
- [x] A rule a box states (a range, a length, a format) comes from the same constant the
      validation uses, so the two cannot disagree.
- [x] The words of every box are in one file, each at most 200 characters.
- [x] The accessibility checks pass with a box open, in both themes, at 320 pixels and at
      full width; the icon is at least 24 by 24 pixels; the full quality gate passes.

## Notes

- From the owner's request of 2026-12-02.
- No new dependency: `lucide-react` has `CircleHelp`, and `radix-ui` 1.8.1 has the popover.
