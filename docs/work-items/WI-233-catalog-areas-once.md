# WI-233 — Each interface-language catalog area is registered once

- Status: Approved (with WS-233, approved by the owner on 2026-12-11)
- Work-track: none (a small change)
- Depends on: none
- Work-spec: [WS-233](../work-specs/WS-233-catalog-areas-once.md)

## What to build

The interface's two catalogs are built in `src/lib/i18n/messages/index.ts` from 27 areas,
each spread by hand into an English list and a European Portuguese list. A key defined in
two areas is silently overwritten by the later one, and an area left out of the Portuguese
list reads as English without any check failing. After this item each area is registered
once, in one list from which both catalogs are built, and a test refuses a key repeated
across areas and a Portuguese sentence for a key its area does not have in English.

Nothing the reader sees changes: every sentence resolves as it does today.

## Acceptance criteria

- [ ] `src/lib/i18n/messages/index.ts` lists each area once, and both catalogs are built
      from that one list; adding an area is one line.
- [ ] `MessageKey` is still every English key of every area, and `catalogs` keeps its type
      and its exports, so no caller changes.
- [ ] A test refuses a key defined in two areas, naming the key and both areas.
- [ ] A test refuses a `pt-PT` key that its area does not define in `en`, naming the key
      and the area.
- [ ] Both checks pass on today's 27 areas, and each is shown to fail on made-up areas
      that break it.
- [ ] Doc 0010 decision 19 says each area is registered once and that a repeated key is
      refused by a test.
- [ ] The quality gate passes.

## Notes

- Source: the architecture review of 2026-12-10, candidate 5, kept by the owner on
  2026-12-11 as a small, low-priority change. Symdeck task SYMDK-213.
- Checked on `main` on 2026-12-11: no key is repeated across today's areas, so this
  prevents a mistake rather than fixing one.
