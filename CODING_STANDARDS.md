# Coding standards

What `/code-review` checks a diff against, on its Standards axis (WS-157). Every agent
reads `AGENTS.md`; this file is read at review. A rule a tool can check belongs in a check
(lint, a test, CI), not here.

## Hard rules

`AGENTS.md` section 6 holds them, and the review checks every one: no `any` and no silenced
guardrail, Zod at every boundary, a migration with every schema change, authentication and
an explicit permission on every endpoint, no secrets, the acting account recorded, the
OpenAPI document generated from the schemas, one work-item per pull request.

## Layering

- Route handlers and server components are thin: authenticate, validate with Zod, call a
  service, shape the response. No business logic, no direct DB access.
- Services own business rules and are the only code that imports the DB client.
- The web UI consumes the same `/api/v1` endpoints agents use. No private side-channel API.
- `mcp/` and `addons/` are clients of `/api/v1`, with no DB access (`AGENTS.md` section 3).

## API

The conventions of canonical doc [0004](docs/canonical/0004-api-conventions.md): paths,
pagination, problem-details errors with stable codes, versioning.

## Tests

- **Unit** (Vitest): pure logic, Zod schemas, permission checks.
- **Integration** (Vitest): services and route handlers against a **real PostgreSQL**
  database. The database is never mocked.
- **E2E** (Playwright): critical user and agent flows through the running app.
- Unit and integration tests are colocated as `*.test.ts(x)` next to the code under test.
- Tests sit at the seams the work-track or work-spec agreed, and check behaviour through
  the public interface, not internals (`/tdd`).

## Elsewhere

`CONTRIBUTING.md`: "Test-driven development", "Database roles and migrations", "Content
Security Policy" and "Commits and pull requests".
