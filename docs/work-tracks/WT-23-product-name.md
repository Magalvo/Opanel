# WT-23 — The product is named Symdeck

- Status: Done (2026-12-07, WI-191 to WI-193; approved by the owner on 2026-12-06)
- Canonical docs: [0011](../canonical/0011-product-name.md) (approved by the owner on
  2026-12-06)

## Goal

A person reads Symdeck wherever the product speaks, an agent is offered tools named
`symdeck_<verb>_<thing>`, and the living record uses that name. Install identifiers, the
repository, stored names, and the approved history stay as they are.

## Problem

The product is still introduced under the name it was created with. That name does not
say that human teams and agents work in the same place. It is on the brand, on every MCP
tool, and through the documents a new contributor reads.

## Solution

The prose name becomes Symdeck, one capital S. Doc 0011 records why, and which spellings
move and which stay. The interface, the tool prefix, the packages, and the living
documents follow it. A machine identifier a person does not read stays spelled `opanel`,
so a checkout, a database, and a signed-in session keep working. There is no release yet
(doc 0007), so the tool prefix does not open a new API version.

## User stories

1. As a Member, I want the home brand to say Symdeck, so that I can see which product I
   am in.
2. As a Member, I want the document title to say Symdeck, so that a tab is recognizable.
3. As a Member, I want the account menu to show Symdeck and the version, so that I can
   see which version is running.
4. As a Member, I want a system comment to be spoken by Symdeck, so that the product's
   own actions carry its name.
5. As a Member, I want an activity sentence with no actor to name Symdeck, so that the
   timeline matches that speaker.
6. As a Member, I want an explanation of what an agent is to name Symdeck, so that the
   sentence matches the brand.
7. As a Member, I want a project I named Opanel to keep that name, so that stored text
   is not rewritten when the product is renamed.
8. As a Viewer, I want the same brand and the same system speaker, so that reading the
   board does not show the old product name.
9. As a Manager, I want the same name on the project chrome I use, so that managing a
   project does not bring the old name back.
10. As an Admin, I want the agents page to name Symdeck, so that the page that explains
    agents uses the product name.
11. As a Member, I want to stay signed in across the rename, so that the session cookie
    keeps its name.
12. As an agent, I want every tool named `symdeck_<verb>_<thing>`, so that the tool list
    carries the product name.
13. As an agent, I want the old tool prefix gone, so that I do not see two names for one
    tool.
14. As an agent, I want the OpenAPI document titled Symdeck API, with a description that
    names Symdeck, so that the contract I read matches the tools.
15. As an agent, I want **problem codes** and `x-opanel-permission` unchanged, so that I
    keep branching on the same fields.
16. As an agent author, I want the MCP package to be `@symdeck/mcp` and the command
    `symdeck-mcp`, so that what I run matches the tool prefix.
17. As an agent author, I want `OPANEL_URL` and `OPANEL_TOKEN` to keep their names, so
    that an existing configuration still points at the install.
18. As an operator, I want the database, the image `opanel-app`, and the Compose
    projects to keep their names, so that an existing volume and an existing command
    still work.
19. As an operator, I want the operations guide's prose to say Symdeck, so that the
    guide names the product I am installing.
20. As an operator, I want an example hostname in that guide to use Symdeck, and a
    command that uses a stayed identifier to keep it, so that the guide does not break
    an install while it updates the prose.
21. As a contributor, I want the README, the contributing guide, the security policy,
    the glossary, and the canonical docs to say Symdeck, so that the living record
    matches the product.
22. As a contributor, I want an approved work-item to keep the name it was written with,
    so that the history of a decision stays as it was approved.
23. As a contributor, I want the license to name Symdeck contributors, so that the
    copyright line matches the product.
24. As a contributor, I want a comment we wrote to say Symdeck, and upstream vendored
    text to stay, so that a copied component is not rewritten beyond our own sentence.
25. As a contributor, I want a link to this repository to keep resolving, so that the
    repository name stays in every URL.
26. As a Member whose **interface language** is European Portuguese, I want the product
    name to stay Symdeck once that sentence is in the catalog, so that it is a proper
    noun in both languages. This track does not build the catalog (WT-22).

## Implementation decisions

- Doc 0011 is the decision. A work-item implements it and does not reopen it. The owner
  approves this track, its items, and doc 0011 together.
- The glossary title and the sentences that define the product change in the item a
  person sees. No new glossary term.
- An interface sentence that names the product is renamed where it lives today. If
  WT-22 has already moved that sentence into the **interface language** catalog, the
  sentence is renamed there, and both languages use the proper noun Symdeck. This track
  does not add the catalog.
- The system-comment speaker is drawn when there is no actor. There is no migration.
- The account menu shows the prose name and the version. The version constant keeps its
  name.
- MCP tools, the app package, the MCP package, its bin, and doc 0005 change together, in
  the item an agent sees. The OpenAPI title and description change in that same item.
  `x-opanel-permission` stays on the document.
- Living documents other than doc 0005, the license, the changelog heading, and comments
  we wrote change in the closing item. Doc 0005 is the agent item, so the two items do
  not edit it twice.
- The operations guide follows decision 12 of doc 0011: prose and example hostnames
  change; a command that uses a stayed identifier does not.
- A sample project named Opanel, key `OPA`, stays in the tests that are not asserting
  the product name.
- The docs index is not edited by a work-item. Its title, and any row title that still
  names the old product, change in an index commit once this track is done. The closing
  item's guard allows the index to keep the old name until that commit.
- No schema change, no new dependency, no new API version.

## Testing decisions

A good test asserts a name a caller can observe, and leaves a stored project name and a
stayed identifier alone. Three seams:

1. **What a person sees.** The existing component tests for the home brand, the document
   title, the account-menu version line, and the system speaker (a system comment, and
   an activity sentence with no actor). Catches the product name in the interface.
   Misses the documents, the tools, and the packages. Prior art is those tests as they
   stand; they already assert the old name. A project fixture named Opanel is not this
   seam and is not renamed.
2. **What an agent is offered.** The existing tests that list MCP tool names, and the
   test that reads the OpenAPI document's title and description. Catches the prefix and
   the document's name, and that `x-opanel-permission` is still present. Misses a real
   assistant's configuration file. The package name and the bin are asserted on the
   package manifests. Prior art is the MCP tool-list tests and the OpenAPI document
   test.
3. **The living record stays inside the lines.** A new test, in the spirit of the docs
   index test and the guide's code-drift check. It reads the living documents (not the
   docs index, and not work-tracks, work-items, or work-specs), the license, and the
   comments we own. It fails when the product is still named under the old prose name,
   except inside a repository URL or a stayed identifier from doc 0011 decision 6. It
   fails when one of those stayed identifiers was renamed. Misses the rendered interface
   (seam 1) and the tool list (seam 2).

## In scope

- Doc 0011, the glossary's product name, and the three seams above.
- The interface sentences that name the product, the MCP tool prefix, the two package
  names, the bin, and the OpenAPI title and description.
- Living documents, the license line, the changelog heading, and comments we wrote,
  including the sentence on the vendored Count Up file.
- Doc 0005's tool names, bin, and the prose that names the product.

## Out of scope

- Everything doc 0011 section 7 leaves out: the repository name, a data migration, an
  applied migration, historical work docs, a translation of the name, and WT-22's
  catalog.
- Renaming a sample project, a test database, or a machine identifier.
- Rewriting upstream vendored text.
- Editing `docs/README.md` from a work-item branch. The index commit is the track's exit,
  done on `main` when the owner asks.
- Implementing any of this before the owner approves the track, the items, and doc 0011.

## Work-items

Statuses live on each work-item. WI-191 and WI-192 can run in parallel. WI-193 waits
until both have merged, because its guard and its comment sweep cover the tree they
leave.

| Item                                                       | Title                                                       | Depends on                                                                                                        |
| ---------------------------------------------------------- | ----------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| [WI-191](../work-items/WI-191-person-sees-symdeck.md)      | A person sees Symdeck                                       | none                                                                                                              |
| [WI-192](../work-items/WI-192-agent-tools-and-packages.md) | An agent sees Symdeck tools, and the packages take the name | none                                                                                                              |
| [WI-193](../work-items/WI-193-living-record.md)            | The living record names Symdeck                             | [WI-191](../work-items/WI-191-person-sees-symdeck.md), [WI-192](../work-items/WI-192-agent-tools-and-packages.md) |

## Exit criteria

- Doc 0011 is approved and each of its decisions is covered by one of the three seams.
- A person sees Symdeck on the brand, the document title, the version line, and the
  system speaker, and a project named Opanel still shows that stored name.
- An agent is offered only `symdeck_` tools, the OpenAPI document is titled Symdeck API,
  and the packages and the bin use the new name. `x-opanel-permission` and the `OPANEL_`
  prefix remain.
- The living-record test passes, and the license names Symdeck contributors.
- An index commit on `main` has updated the docs index title, and any row title that
  still names the old product.
- The quality gate passes. No new dependency, no migration, no new API version.
