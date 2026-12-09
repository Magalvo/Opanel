# WI-203 — One test run at a time per machine

- Status: Draft
- Work-track: none (a small change)
- Depends on: none
- Work-spec: [WS-203](../work-specs/WS-203-one-gate-run-per-machine.md)

## What to build

Worktrees on one machine share a PostgreSQL container and a CPU. When several run
`pnpm test` or `pnpm test:e2e` at once, unrelated tests fail. After this item, a second
run waits for the first and says who holds the machine.

## Acceptance criteria

- [ ] To be written with the work-spec.

## Notes
