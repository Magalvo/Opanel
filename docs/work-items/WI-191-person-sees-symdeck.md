# WI-191 — A person sees Symdeck

- Status: Done (with WT-23, approved by the owner on 2026-12-06; done on 2026-12-06)
- Work-track: [WT-23](../work-tracks/WT-23-product-name.md)
- Depends on: none
- Work-spec: [WS-191](../work-specs/WS-191-person-sees-symdeck.md)

## What to build

A signed-in person sees Symdeck as the product: the home brand, the document title, the
version line, and the speaker of a system comment and of an activity sentence that has
no actor. An interface sentence that explains an agent and names the product uses
Symdeck too. The glossary's title and its definition of the product use Symdeck, and the
definition stays the one doc 0011 decision 2 records. A project that is stored under the
old name still shows that stored name.

## Acceptance criteria

- [x] The home brand, the document title, and the account-menu version line show
      Symdeck. The version line still shows the version. The version constant keeps its
      name (doc 0011 decision 6).
- [x] A system comment, and an activity sentence with no actor, name Symdeck as the
      speaker. No stored comment is rewritten.
- [x] An interface sentence that explains what an agent is, and names the product, says
      Symdeck.
- [x] A project fixture named Opanel, including the key `OPA`, still shows that name.
      Tests that assert the product's own name expect Symdeck (WT-23 seam 1).
- [x] The glossary title is Symdeck, and the definition is still a project-management
      app shared by human engineering teams and autonomous AI agents. No new term.
- [x] If a sentence in this list already lives in the **interface language** catalog,
      both languages use Symdeck. This item does not build the catalog.

## Notes

Doc 0011 is the decision. This item does not reopen it. WI-192 may run beside this one.
Comments we wrote, other than the interface sentences above, wait for WI-193.
