# WI-160 — The rest of the web UI on the contract client

- Status: Approved (with WT-17, approved by the owner on 2026-12-03)
- Work-track: [WT-17](../work-tracks/WT-17-contract-client.md)
- Depends on: WI-159
- Work-spec: WS-160 (once written)

## What to build

Every remaining web UI screen calls the API through the contract client: projects,
backlog, sprints, epics, labels, people, teams, agents, the task list and the task page.
Pass-through client functions are deleted; the version-conflict handling on the task page,
the epic dialog and the project details uses the parsed `current`; comparisons against
problem codes are type-checked. Every screen behaves as before.

## Acceptance criteria

- [ ] No web UI file outside tests has a hand-written `/api/v1/` path, and the guard
      test's allow-list holds no web UI file.
- [ ] No web UI client function only fills in a path and a schema.
- [ ] The three hand-written conflict parsers of the web UI are gone, replaced by the
      parsed `current`.
- [ ] Every comparison against a problem code in the web UI compiles against the code
      list.
- [ ] Component tests that mocked a feature client module use the fake `fetch`.
- [ ] `CODING_STANDARDS.md` says the web UI and the MCP server call the API only through
      the contract client.
- [ ] The Playwright suite passes unchanged.

## Notes

- WT-17 decisions 7–9 apply. Can run in parallel with WI-161.
