# WS-190 — The interface-language catalog is complete

- Status: Done (approved within WT-22 by the implementing session on 2026-12-07; done on 2026-12-07)
- Work-item: [WI-190](../work-items/WI-190-interface-language-exit.md)
- Canonical docs: [0010 interface language](../canonical/0010-interface-language.md)

## Approach

WT-22's decisions stand. This item is the exit of the track: it closes the catalog and
shows the **interface language** working across the pages the earlier items own. It does
not reopen doc 0010. It invents no new mechanism; it reuses what WI-179 to WI-189 built.

**Parity (decision 8).** A unit test compares the keys of the English catalog with the
keys of the European Portuguese catalog and fails when one is missing. That comparison is
stricter than decision 11's English fallback: a gap cannot ship. The translator's
fallback (a missing Portuguese sentence shows English, never a key) stays as WS-179 left
it; this item does not change it. The two catalogs already sit in `src/lib/i18n/messages/`;
this item adds the comparison and fills any gap it finds.

**One browser journey (seam 3).** One Playwright journey, as a signed-in person and once
signed out, shows:

1. a signed-out page already in the browser's language;
2. the profile switch updating the open page, with the document language matching;
3. a stored column name unchanged while a category label changes;
4. the people list without anyone's interface language.

Prior art is `signed-out-language.spec.ts`, `interface-language.spec.ts`,
`projects-language.spec.ts` and `people-teams-agents-language.spec.ts`. Those stay. This
journey stitches the exit criteria into one path; it does not retell every screen.

**Leftover English maps.** Earlier items moved screens onto `*_KEYS` and left the English
`*_LABELS` maps for callers that had not moved yet. Those callers are gone. This item
deletes `TYPE_LABELS`, `PRIORITY_LABELS`, `SEVERITY_LABELS`, `CATEGORY_LABELS`,
`formatDueDate`, and `TASK_HISTORY_LABELS` with `historyFieldLabel`. Tests that pinned those
exports move onto the catalog or onto `TASK_HISTORY_FIELDS` / `formatCalendarDate`.
`TASK_FIELDS.*.label` stays: it is the field catalogue's English name for the API and
OpenAPI, not interface chrome.

**What this item does not do.** It does not add a language, a dependency, or a language in
the URL. It does not change the account operation, the cookie, or any `/api/v1` contract.
Field help already lives in `messages/field-help.ts`; moving any remaining English help
box is out of this item's acceptance criteria. A wording pass over every Portuguese
sentence is out of scope unless the key comparison finds a gap.

## Files

| Path                                                       | Change                                             |
| ---------------------------------------------------------- | -------------------------------------------------- |
| `src/lib/i18n/translator.test.ts` or a catalog parity test | the key comparison                                 |
| `tests/e2e/interface-language-exit.spec.ts`                | create (the exit journey)                          |
| `src/components/board/task-card.tsx`                       | delete `TYPE_LABELS`                               |
| `src/components/task/task-meta.tsx` and its test           | delete `PRIORITY_LABELS`; update the test          |
| `src/components/task/bug-labels.ts` and its test           | delete `SEVERITY_LABELS`; update the test          |
| `src/components/projects/categories.ts`                    | delete `CATEGORY_LABELS`                           |
| `src/components/task/due-date.ts` and its test             | delete `formatDueDate` and its cases               |
| `src/lib/schemas/task-fields.ts` and its test              | delete `TASK_HISTORY_LABELS` / `historyFieldLabel` |
| `docs/work-items/WI-190-interface-language-exit.md`        | In progress → Done at ship                         |
| `CHANGELOG.md`                                             | one line                                           |

## Data model changes

None.

## API contract

None.

## Seams

WT-22's three, agreed by the owner on 2026-12-05. This item tests at 1 and 3; seam 2 is
already covered by WI-179.

1. **Catalog.** The public resolve, plus the key comparison of the two catalogs. Catches:
   every English key has European Portuguese; a missing Portuguese sentence in a private
   catalog still resolves to English and never to a key (WS-179). Misses: whether a
   screen calls it.
2. **The caller's account.** Untouched. The people-list half of the exit journey only
   checks that the column is absent.
3. **One browser journey.** Catches the signed-out first paint, the profile switch and
   `html lang`, a stored column name beside a translated category, and the people list
   without the language. Misses: sentence by sentence.

## Test plan (written first, in this order)

| #   | Level | Test                                                                                                                                                                                                                                                                                                                              | Covers criterion |
| --- | ----- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------- |
| 1   | unit  | Every key of `catalogs.en` is present in `catalogs["pt-PT"]` (sorted keys equal). Adding a Portuguese-only gap to a private catalog still shows English, never the key (WS-179's existing case stays)                                                                                                                             | 1, 3             |
| 2   | e2e   | With a Portuguese browser: sign-in is already Portuguese; signing in leaves the account English; the profile switch to Português updates the open page and `html lang`; project settings keep stored "To do" / "In progress" / "Done" beside "Por fazer" / "Em curso" / "Concluído"; `/people` has no "Interface language" column | 2, 4             |

The map deletions are covered by the quality gate (typecheck and the updated unit tests):
nothing imports the removed exports.

## Risks and open questions

None for the owner. The track already decided the three seams and the key comparison.

Risks:

- The shared e2e database lists people oldest first; revealing the seeded Admin may need
  "Carregar mais", as WI-189's journey does.
- A parallel branch that adds a catalog key without Portuguese fails this item's unit
  test once both land; that is the point of the comparison.

## Deviations

None.

## Implementation record

- **Reproduced first:** the catalogs already had matching keys (1203 each) after WI-180 to
  WI-189; the leftover English maps had no production callers. Raised here: the work is the
  shipping gate and the deletions, not a behaviour change. The exit journey's behaviour was
  already in place from those items.
- **Red / green:** the parity unit test and the exit e2e were added against already-green
  behaviour (the track's shipping gate). Deleting the maps broke the tests that still
  imported them; those tests moved onto the catalog / `TASK_FIELDS` labels /
  `formatCalendarDate`, then passed.
- **Existing tests changed:** `task-meta.test.tsx` (priority words from the catalog),
  `bug-labels.test.ts` (severity from the catalog), `due-date.test.ts` (dropped
  `formatDueDate` cases), `task-fields.test.ts` (dropped `TASK_HISTORY_LABELS` /
  `historyFieldLabel`; kept the entry-label requirement).
- **Quality gate:** `pnpm check` green; `pnpm test` 4163 passed; `pnpm test:e2e` 183
  passed (including the exit journey).
- **Code-review:** Standards 0 hard / 1 smell (duplicated `reveal` helper, left as prior
  art); Spec 0 findings.

## Follow-ups

None found beyond what `docs/README.md` already lists for WT-22.
