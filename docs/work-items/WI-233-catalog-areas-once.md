# WI-233 — Each interface-language catalog area is registered once

- Status: Draft
- Work-track: none (a small change)
- Depends on: none
- Work-spec: [WS-233](../work-specs/WS-233-catalog-areas-once.md)

## What to build

The interface's two catalogs are built in `src/lib/i18n/messages/index.ts` from 27 areas,
each spread by hand into an English list and a European Portuguese list. A key defined in
two areas is silently overwritten by the later one, and an area left out of the Portuguese
list reads as English without any check failing. After this item each area is registered
once, and a test refuses a key repeated across areas.

## Acceptance criteria

- [ ] To be written with the work-spec.

## Notes
