# WT-19 — Problem catalogue

- Status: Done (2026-12-05, WI-164 to WI-166; approved by the owner on 2026-12-04:
  decisions 1 to 8, grill-with-docs / architecture review candidate 4)
- Canonical docs: [0004 API conventions](../canonical/0004-api-conventions.md) (section 4)

## Goal

Every **Problem code** lives once in a **Problem catalogue**. Factories, **endpoint
contracts**, the OpenAPI document and canonical doc 0004 derive from that catalogue, so a
code’s status, default detail and documentation cannot drift.

## Problem

A **Problem code**’s facts are spread across many places: the flat code list, an error
factory, shared conflict prose, each contract’s `409` (sometimes prose, sometimes a code
list), the service throw, and client comparisons. Nothing ties what a service throws to
what its **endpoint contract** declares. Adding a code means editing several modules and
two documentation styles; a missed edit leaves the OpenAPI text or doc 0004 wrong while
the runtime still works.

WT-17 already types failures from the code list. It left the catalogue itself as a
follow-up (architecture review candidate 4).

## Solution

One **Problem catalogue**: each entry is a **Problem code** with its HTTP status, default
detail, documentation sentence, and any extra body-field or Retry-After rule. The typed
code list is derived from the catalogue’s keys. Factories, contract conflict docs and
doc 0004 section 4 all read from it. Every multi-code error response on a contract lists
catalogue codes; OpenAPI descriptions are built from those entries.

## User stories

1. As a contributor, I want one place to define a **Problem code**, so that I never copy
   its status and meaning into factories and docs by hand.
2. As a contributor, I want factories to take status and default detail from the
   **Problem catalogue**, so that a factory cannot disagree with the code’s entry.
3. As a contributor, I want to override only the detail at the throw site when the case
   needs clearer English, so that the **Problem code** and status stay fixed.
4. As a contributor, I want every multi-code response on an **endpoint contract** to list
   **Problem codes**, so that the OpenAPI text is generated and checkable.
5. As a contributor, I want versioned writes to keep declaring which entity fills
   `current`, so that conflict parsing stays on the contract while the catalogue only
   marks that `version_conflict` includes `current`.
6. As a contributor, I want doc 0004’s code tables to track the **Problem catalogue**, so
   that the canonical list cannot drift from the code.
7. As a contributor, I want a test to fail when the catalogue and doc 0004 disagree, so
   that a missing row is caught before merge.
8. As a contributor, I want the agents guide’s named codes to stay a subset of the
   catalogue, so that the guide cannot invent a code.
9. As a contributor, I want `PROBLEM_CODES` / `ProblemCode` derived from the catalogue
   keys, so that a second hand-maintained list cannot drift.
10. As a contributor, I want codes that send `Retry-After` flagged on their catalogue
    entry, so that the rule lives with the code while the seconds stay at the throw site.
11. As a contributor, I want the generic `conflict` code kept, so that rare cases without
    a more specific code still have a valid answer.
12. As a contributor, I want new work to prefer a specific **Problem code** when one
    exists, so that clients can branch precisely.
13. As an agent author, I want every documented conflict code on an operation to be a real
    catalogue entry, so that my client never branches on a code the server cannot send.
14. As a Member, I want API failures to look and behave as they do today, so that this
    change is invisible in the product.
15. As an agent, I want the same **Problem codes** and bodies as today, so that existing
    tools keep working.
16. As a Viewer, I want no new public detail about internal errors, so that hard rule 6
    still holds.
17. As an Admin, I want vulnerability and error reporting unchanged, so that operations
    docs stay valid.
18. As a contributor, I want WT-17’s typed `ProblemCode` and `unknown_problem` behaviour
    unchanged, so that clients need no rewrite for this track.

## Implementation decisions

Settled with the owner on 2026-12-04 (`/grill-with-docs`, architecture review candidate 4).

1. **One catalogue object.** A single **Problem catalogue** keyed by **Problem code**.
   Each entry declares at least: HTTP status, default detail, documentation sentence;
   optionally that the body may include `current`, and that `Retry-After` belongs with the
   code. `PROBLEM_CODES` / `ProblemCode` are derived from its keys.
2. **Factories derive from the catalogue.** Each entry drives a thin factory that builds
   the existing API error type with that status, code and default detail. Call sites may
   override detail only; they never change code or status. Seconds for `Retry-After` stay
   at the throw site; the catalogue only records that the header applies.
3. **Contracts list codes.** Every operation that can answer more than one problem under
   the same status declares an explicit list of **Problem codes** on its **endpoint
   contract**. OpenAPI descriptions are built from the catalogue. Shared hand-written
   conflict prose maps go away. Prose-only multi-code responses go away.
4. **`current` is split.** The catalogue marks that `version_conflict` includes `current`.
   Which entity schema fills `current` remains on the contract (as today).
5. **Doc 0004 section 4.** The code tables track the catalogue (generated or checked
   equal). Base and specific codes live in the same catalogue. The rule that codes are
   never renamed or reused stays.
6. **Keep generic `conflict`.** The base `conflict` code and factory remain for rare
   cases; new work still adds a specific code when the case is stable.
7. **Rollout.** Three vertical slices: (1) catalogue module, derived code list, derived
   factories, and their tests; (2) contract / OpenAPI helpers and migrate every multi-code
   response onto catalogue lists; (3) doc 0004 section 4 and agents-guide sync. No
   long-lived dual system of prose map plus catalogue.
8. **Glossary.** **Problem code** and **Problem catalogue** are defined in `GLOSSARY.md`.

No database schema change. No new public endpoint. No intentional change to on-the-wire
status codes, **Problem codes**, or problem body shapes for existing operations.

## Testing decisions

A good test here checks behaviour through public interfaces: what a catalogue entry
implies for a factory result, what a contract contributes to the OpenAPI document, and
whether docs match the catalogue — not how the catalogue object is assembled.

Agreed seams:

1. **Problem catalogue module** (public catalogue / derived `ProblemCode`, factory
   helpers). Catches: entry shape; codes derived from keys; factory status, code, default
   detail, Retry-After flag, `current` flag; no dual-list drift. Misses: whether every
   contract lists the right codes for its operation.
2. **Endpoint contract → OpenAPI document** (existing document and response helpers;
   prior art WS-083). Catches: multi-code responses list catalogue codes; descriptions
   come from the catalogue; prose conflict maps gone; versioned `conflictOf` unchanged.
   Misses: doc 0004 and the agents guide.
3. **Doc sync tests** (existing API-conventions and agents-guide style). Catches: doc
   0004 section 4 and guide error spans match the catalogue. Misses: runtime HTTP
   behaviour (unchanged; covered elsewhere).

Prior art: problem schema tests; API-conventions tests that keep doc 0004 equal to the
code list; OpenAPI document tests for versioned `409` documentation (WS-083); WT-17
contract-client typing of **Problem codes**.

## In scope

- The **Problem catalogue**, derived code list and derived factories.
- Contract and OpenAPI helpers for listing codes and building descriptions.
- Migrating every multi-code error response onto catalogue code lists.
- Doc 0004 section 4 and agents-guide alignment with the catalogue.
- Glossary terms for **Problem code** and **Problem catalogue**.

## Out of scope

- New client branching models beyond WT-17’s typed `ProblemCode` / `unknown_problem`.
- Rewriting UI or MCP screens except as required by factory/import moves.
- Renaming or reusing any **Problem code**.
- New operations, new codes (except if a slice must add none — codes stay as today), or
  changing response shapes.
- Architecture review candidates 2 and 6; WT-18 (live sync).
- The release workflow (WT-15).

## Work-items

Statuses live in each work-item's own `Status:` line, not here.

| Item   | Title                                                                    | Depends on |
| ------ | ------------------------------------------------------------------------ | ---------- |
| WI-164 | Problem catalogue, derived codes and factories                           | none       |
| WI-165 | Contracts and OpenAPI list catalogue codes for every multi-code response | WI-164     |
| WI-166 | Doc 0004 section 4 and agents guide track the catalogue                  | WI-164     |

## Exit criteria

- Every **Problem code** has one catalogue entry; `ProblemCode` is derived from it.
- Every error factory’s status, code and default detail come from that entry.
- Every multi-code error response on an **endpoint contract** lists catalogue codes;
  OpenAPI descriptions come from the catalogue; hand-written conflict prose maps are
  gone.
- Doc 0004 section 4 and the agents guide’s named codes match the catalogue (tests fail
  on drift).
- Existing clients and end-to-end behaviour keep the same **Problem codes** and bodies.
- The full quality gate passes.
