# WS-233 — Each interface-language catalog area is registered once

- Status: Done (approved by the owner on 2026-12-11)
- Work-item: WI-233
- Canonical docs: [0010 Interface language](../canonical/0010-interface-language.md)
  (decision 19)

## Approach

The interface has one area file per screen under `src/lib/i18n/messages/` (WS-179), each
exporting `{ en: {...}, "pt-PT": {...} } as const`. `index.ts` imports the 27 areas and
spreads each twice: into `en`, from which `MessageKey` is derived, and into `ptPT`, typed
`Catalogs<MessageKey>["pt-PT"]` (a `Partial`). Then `catalogs = { en, "pt-PT": ptPT }`.
Two mistakes pass every check today: a key defined in two areas (the later spread wins,
silently), and an area left out of the `ptPT` list (its sentences read as English, which
the `Partial` allows). Checked on `main` on 2026-12-11: no key is repeated today.

Decided with the owner on 2026-12-11:

1. **Scope.** `src/lib/i18n/messages/index.ts` and a new test beside it. No sentence of any
   catalog changes, and nothing the reader sees changes. The area files and
   `translator.ts` are unchanged.
2. **One list.** `index.ts` exports `areas`, a readonly tuple with one entry per area, and
   builds both catalogs from it with one function, once per language. The comment that
   asks a later item to add "its line in each list" becomes "its line in the list".
3. **The key type.** `MessageKey` is derived from the `en` keys of every entry of `areas`
   (a union over the tuple), so it stays exactly today's union. Building a catalog from
   the list needs one type assertion, in one place, with a comment saying why it holds.
   `catalogs` keeps its type `Catalogs<MessageKey>`, and no caller changes.
4. **The checks.** A pure function, beside `index.ts`, reads a list of areas and answers
   what is wrong with it: each key defined in two areas (the key and both areas), and each
   `pt-PT` key its own area does not define in `en` (the key and the area). Areas need a
   name for this: `areas` pairs each area with its name. A test asserts the answer is
   empty for the real `areas`, and that made-up areas breaking each rule are caught. The
   check runs in the tests only; nothing runs when the app starts.
5. **Docs.** Doc 0010 decision 19 gains one sentence: each area is registered once, and a
   test refuses a key repeated across areas. One line in `CHANGELOG.md`.
6. **A small change:** this work-item and work-spec, approved by the owner.

The interface, roughly: `areas` and `catalogs` exported from `index.ts`, and
`catalogProblems(areas)` in `src/lib/i18n/messages/catalog-problems.ts`. The exact shape
is settled test-first.

## Files

| Path                                             | Change                                      |
| ------------------------------------------------ | ------------------------------------------- |
| `src/lib/i18n/messages/index.ts`                 | modify (one list of named areas, one merge) |
| `src/lib/i18n/messages/catalog-problems.ts`      | create (the two checks, pure)               |
| `src/lib/i18n/messages/catalog-problems.test.ts` | create                                      |
| `docs/canonical/0010-interface-language.md`      | modify (decision 19: one sentence)          |
| `CHANGELOG.md`                                   | modify (one line under Unreleased)          |

## Data model changes

None.

## API contract

None.

## Seams

- **`catalogProblems(areas)`** (in-process, pure). Catches a repeated key and an orphan
  `pt-PT` key, on made-up areas and on the real ones. Misses a sentence that is wrong but
  well placed.
- **`catalogs` and `MessageKey`** through the existing tests (`translator.test.ts`,
  `problem-sentence.test.ts`, every component test that reads a sentence) and the
  typecheck. Catch a merge that loses or changes a sentence, and a key type that narrows
  or widens.

## Test plan (written first, in this order)

| #   | Level | Test                                                                                       | Covers criterion |
| --- | ----- | ------------------------------------------------------------------------------------------ | ---------------- |
| 1   | unit  | `catalog-problems.test.ts`: made-up areas with a key in two areas are refused, naming both | 3, 5             |
| 2   | unit  | same file: a made-up area with a `pt-PT` key absent from its `en` is refused, naming it    | 4, 5             |
| 3   | unit  | same file: the real `areas` have no problem                                                | 3, 4, 5          |
| 4   | unit  | same file: `catalogs.en` and `catalogs["pt-PT"]` hold every key of every area, as today    | 1, 2             |
| 5   | gate  | `pnpm check` (the key type and every caller), `pnpm test`, `pnpm test:e2e`                 | 2, 7             |

Test 4 is written against today's `index.ts` first and passes there, so the rewrite is
held to the same catalogs.

## Risks and open questions

- **The type assertion** in decision 3 could hide a wrong key type. The typecheck of every
  caller of `t(...)` and test 4 hold it: a key lost from `MessageKey` fails a caller, a
  sentence lost from a catalog fails test 4.
- **An area exported in another shape** (not `{ en, "pt-PT" }`) would not fit the list.
  All 27 have that shape today.

## Deviations

None.

## Implementation record

- **Test 4 first.** Written against the old `index.ts` and green there (commit `210d1c7`),
  then held through the rewrite. It reads the area files from the folder itself, not from
  `areas`, so an area file left out of the list fails it too (checked by deleting the
  `time` line: the test failed, then the line came back).
- **The shape.** `areas` is a list of `{ name, messages }`, one line per area, declared
  `as const satisfies readonly CatalogArea[]`. `MessageKey` is a conditional type that distributes
  over the tuple's entries and takes each `en`'s keys; a throwaway type comparison against
  the old `keyof typeof en` showed the two unions equal (neither `never` nor `string`).
  `catalogs` is built by one `merge(language)` (`Object.fromEntries` over every area's
  entries) and one assertion to `Catalogs<MessageKey>`, with its comment.
- **The checks.** `catalogProblems(areas)` answers a list of problems, in the order of
  the areas: `{ problem: "repeated", key, areas: [first, second] }` and
  `{ problem: "untranslatable", key, area }`. Tests 1 and 2 were red on the missing
  module before it was written.
- **Code review** (`/code-review` against `origin/main`, both axes). Spec: nothing missing.
  Standards: no hard violation. Fixed: `CatalogArea` and `merge` take their languages
  from `InterfaceLanguage` rather than spelling them out; a key in three areas is now
  tested (two problems, each paired with the first area). Answered, unchanged:
  - _Each entry spells its name as a string beside its identifier._ Decision 4 pairs each
    area with its name; a typo in the name only mislabels a problem report.
  - _Test 4 finds area files by file name and by shape._ That is what lets it catch an
    area file left out of the list; a later helper in the folder exporting an object
    with `en` and `pt-PT` would have to be excluded there.
  - _The compiler no longer refuses a `pt-PT` key outside `MessageKey`;_ the
    "untranslatable" check does, in the tests. This is the trade decision 3 and its risk
    note accepted.
- **Quality gate** (2026-12-11, after taking `main` in, no other test run on the machine):
  `pnpm check` passed (typecheck, lint, format:check); `pnpm test` 314 files, 4490 tests
  passed; `pnpm test:e2e` 187 passed and 6 failed on timeouts (`accessibility.spec.ts:799`,
  `filters.spec.ts:57`, `links-flow.spec.ts:70`, `projects.spec.ts:184` and `:262`,
  `search-flow.spec.ts:50`). None reads a changed sentence. `--last-failed` then passed
  all of them (8 passed, with their setup).

## Follow-ups

From `/retro` (2026-12-11), in order of severity:

1. **A mutation check lost uncommitted work for a moment** (tool economy). To show test 4
   catches a dropped area, a line was deleted and then restored with
   `git checkout -- index.ts`, which restores `HEAD`, not the uncommitted rewrite; a copy
   taken first brought it back. The `tdd` skill could say: commit before a mutation
   check, and undo it with `git diff`/`git restore` from that commit.
2. **A commit with a lint error reached the branch** (automated checks). Test 4's first
   commit declared a `type` ESLint refuses; the next commit fixed it. This repeats the
   index's existing follow-up for a lint-staged pre-commit hook; no new item.
3. **Six end-to-end tests timed out in the full gate and passed alone** (automated
   checks), with no other test run on the machine; `search-flow.spec.ts:50` also failed
   in WS-232's gate. Evidence for the existing follow-ups on WI-199's gate lock and that
   spec.
