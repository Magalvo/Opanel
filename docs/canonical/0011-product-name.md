# 0011 — The product name

- Status: Approved (2026-12-06, by the owner)
- Related: [0005](0005-mcp-server.md) (tool names), [0006](0006-operations.md) (install
  identifiers), [0007](0007-releases-and-versioning.md) (no release yet),
  [0010](0010-interface-language.md) (the copy a person reads),
  [WT-23](../work-tracks/WT-23-product-name.md)

The product people read is named Symdeck. The name is for the symbiotic collaboration of
human engineering teams and autonomous AI agents. What the product is does not change.

## 1. Context

The glossary title, the interface, the living documents, and the MCP tools have carried
the name the repository was created under. No release has been made: doc 0007 treats
`0.0.0` as the number before the first release, and the changelog has only an Unreleased
section. The promises that start at `1.0.0` have not started.

A system comment has no stored speaker. The interface draws the product name when the
actor is absent, so renaming that label does not migrate stored comments.

## 2. Summary of decisions

1. The prose name is **Symdeck**, one capital S. Code identifiers that spell the prose
   name in lower case spell `symdeck`.
2. Symdeck is the same product: a project-management app shared by human engineering
   teams and autonomous AI agents. The glossary keeps that definition and gains no new
   term. This doc is why the name changed.
3. Text a person reads uses Symdeck. That is the interface, the living documents, the
   OpenAPI title and description, the MCP package description, the license line, the
   changelog heading, and a comment we wrote that names the product.
4. MCP tools are named `symdeck_<verb>_<thing>`. Doc 0005 is updated to say so. There is
   no release yet, so this does not open a new API version (doc 0007).
5. The app package is `symdeck`, the MCP package is `@symdeck/mcp`, and its bin is
   `symdeck-mcp`.
6. Machine identifiers stay spelled `opanel`: the OpenAPI vendor field
   `x-opanel-permission`, the PostgreSQL role `opanel_app`, the listen channel
   `opanel_events`, the session cookie `opanel.session_token`, the Compose projects
   `opanel-dev` and `opanel`, the database `opanel`, the test databases `opanel_test`
   and `opanel_<worker>_test`, the image `opanel-app`, and the `OPANEL_` environment
   prefix. The version constant keeps its name. The account menu still shows the prose
   name and that version.
7. Applied migrations stay as they are. Nothing in the database is rewritten because of
   the name.
8. The git repository keeps its name, and every URL that points at it stays.
9. A sample project named Opanel, including the key `OPA`, stays fixture data. A stored
   project name is not the product name.
10. Work-tracks, work-items, and work-specs keep the wording they were approved with,
    including quoted interface text.
11. Upstream text in a vendored file stays. The sentence we added on the vendored Count
    Up file, that this product's license does not relicense that file, uses Symdeck.
12. The operations guide's prose uses Symdeck, and so does an example hostname. A command
    in that guide that uses an identifier from decision 6 stays.
13. The docs index title, and an index row whose title names the product, change in an
    index commit on `main`. A work-item branch does not edit the index.
14. The product name is a proper noun. When an **interface language** catalog owns a
    sentence that includes it, English and European Portuguese both use Symdeck. This
    doc does not build that catalog (doc 0010, WT-22). Until a sentence lives in the
    catalog, it is renamed where it lives today.

## 3. Why this spelling

Symdeck is one proper noun, the same pattern as the previous prose name: one capital,
then lower case, so it sits in a sentence. The internal capital was the alternative. It
reads as an identifier, and the lower-case forms in decision 1 would not have shown it.

The name is the collaboration, not a new kind of product. The glossary therefore does
not gain a term for the symbiosis. A reader who asks why looks here.

## 4. What a person reads

The brand a person follows home, the document title, the version line in the account
menu, and the speaker of a system comment and of an activity sentence with no actor are
Symdeck. An interface sentence that explains an agent and names the product uses it too.

A project, a task, or a comment someone wrote is stored text (doc 0010). It keeps the
words it was given, including a project that happens to be named Opanel.

## 5. What an agent is offered

An agent reads the product name on every tool. The prefix in doc 0005 becomes
`symdeck_`. The OpenAPI document's title is "Symdeck API", and its description names
Symdeck. The vendor field `x-opanel-permission` stays, and **problem codes** stay,
because clients branch on them and they do not spell the product name.

The package an operator runs is `@symdeck/mcp`, command `symdeck-mcp`. The environment
variables that point it at an install keep the `OPANEL_` prefix (decision 6).

## 6. What an install keeps

Decision 6 is what an existing checkout, database, and running session keep. Renaming
the Compose project or the database would hide the current volume. Renaming the session
cookie would sign everyone out. Renaming the role `opanel_app` would mean a new
migration, and decision 7 forbids editing an applied one. None of these are visible as
the product name, so they stay.

## 7. Out of scope

- Renaming the git repository, on the forge or in a URL.
- A new API version, a data migration, or an edit to an applied migration.
- Rewriting a work-track, a work-item, or a work-spec.
- Translating Symdeck, or adding a glossary term for the reason.
- Building the interface-language catalog (WT-22).
- Renaming a stored project that is called Opanel.

## 8. Questions decided by the owner

Each was asked on 2026-12-06, with the recommendation, and answered yes.

1. **Prose name Symdeck**, one capital S.
2. **The same product.** The glossary definition stays. The reason is this doc.
3. **Text a person reads** uses that prose name, including canonical docs and the
   OpenAPI title and description.
4. **Machine identifiers stay** spelled `opanel`, including the role, the channel, the
   cookie, Compose, the database, and the `OPANEL_` prefix.
5. **MCP tools** become `symdeck_<verb>_<thing>`, and doc 0005 says so.
6. **Packages** become `symdeck`, `@symdeck/mcp`, and `symdeck-mcp`.
7. **The repository name** stays, for a later step outside this work.
8. **Living documents** change. Work-tracks, work-items, and work-specs keep their
   approved wording. The changelog heading changes.
9. **A sample project** named Opanel stays. Assertions about the product's own name
   change.
10. **The copyright line** reads `Copyright (c) 2026 Symdeck contributors`.
11. **The image** `opanel-app` and the production Compose project `opanel` stay.
12. **Comments we wrote** say Symdeck, including the sentence on the vendored Count Up
    file. Upstream vendored text stays. Test database names stay.
13. **One canonical doc**, this one, records the whole decision. It stays Proposed until
    the owner approves it.
