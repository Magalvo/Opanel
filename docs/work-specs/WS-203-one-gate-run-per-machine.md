# WS-203 — One test run at a time per machine

- Status: Approved (approved by the owner on 2026-12-09, with WI-203 and questions 1 to 3
  as recommended: filtered runs wait too, one lock per clone, no changelog line)
- Work-item: [WI-203](../work-items/WI-203-one-gate-run-per-machine.md)
- Canonical docs: [0009](../canonical/0009-development-environment.md) (sections 3 and 4)

## Approach

One small module, `scripts/machine-lock.ts`, built on Node.js built-ins:

- **Where.** The lock is a file in the repository's common git directory
  (`git rev-parse --git-common-dir`), which every worktree of one clone shares:
  `symdeck-test.lock`. A second clone of the repository on the same machine does not
  share the lock (question 2).
- **Taking it.** The process creates the file exclusively (`open` with `wx`). The file holds
  JSON: PID, worktree path, command, start time. If the file already exists, the process
  reads it. A holder PID that is not running (`process.kill(pid, 0)` throws `ESRCH`) means
  the lock is stale: it is removed and taken, and the run says so. Otherwise the process
  prints the holder once and polls every 2 seconds.
- **Giving it back.** Release on exit, `SIGINT` and `SIGTERM`, and only when the file still
  names this PID.
- **Who takes it.**
  - Playwright takes it in `playwright.config.ts` in the main process only, next to
    `assertPortFree` and under the same marker, before the web server starts.
  - Vitest takes it in a `globalSetup` of the integration project only. The unit and UI
    projects use no database and do not wait.
- **Skipping it.**
  - When `CI` is set, nothing is taken.
  - `SYMDECK_TEST_LOCK=off` skips the wait. It is documented in `CONTRIBUTING.md` next to
    the other test variables.

Canonical doc 0009 gains one paragraph in section 4: the lock, and why it exists.

## Files

| Path                                             | Change                               |
| ------------------------------------------------ | ------------------------------------ |
| `scripts/machine-lock.ts`                        | create                               |
| `scripts/machine-lock.test.ts`                   | create                               |
| `playwright.config.ts`                           | modify: take the lock                |
| `vitest.config.ts` and its `globalSetup`         | modify: integration project takes it |
| `CONTRIBUTING.md`                                | modify: `SYMDECK_TEST_LOCK`          |
| `docs/canonical/0009-development-environment.md` | modify: section 4 paragraph          |
| `CHANGELOG.md`                                   | none (development only, question 3)  |

## Data model changes

None.

## API contract

None.

## Seams

- **`acquire(lockPath, holder)` and `release()`** in `scripts/machine-lock.ts`, with the
  clock, the poll interval and the "is this PID alive" check injected. Unit tests reach
  every branch without real processes or waiting:
  - free;
  - held by a live process;
  - held by a dead process;
  - released by its own holder;
  - left alone when the file names another PID.

  They miss the wiring into Playwright and Vitest.

- **Two real child processes** in one integration test, each taking the same lock on a
  temporary path. This catches the exclusive create and the release on exit. It misses the
  two runners' own start-up order, which is checked by hand and recorded.

## Test plan (written first, in this order)

| #   | Level       | Test                                                                                            | Covers criterion |
| --- | ----------- | ----------------------------------------------------------------------------------------------- | ---------------- |
| 1   | unit        | A free lock is taken, and the file names this PID, path, command and time                       | 1                |
| 2   | unit        | A lock held by a live PID waits, prints the holder once, and is taken when the file goes        | 1, 2             |
| 3   | unit        | A lock held by a dead PID is taken at once, and the run says it took over a stale lock          | 3                |
| 4   | unit        | Release removes the file only when it names this PID                                            | 4                |
| 5   | unit        | With `CI` set, or `SYMDECK_TEST_LOCK=off`, nothing is written and nothing waits                 | 5, 6             |
| 6   | integration | Two child processes: the second waits until the first exits, including when the first is killed | 1, 4             |

## Risks and open questions

1. **Scope of the wait.** Should a filtered run (`pnpm test:e2e -g ...`, one Vitest
   integration file) wait too? Recommendation: yes. A small run still loads the same
   container, and the wait is short when the holder is short. Alternative: lock only an
   unfiltered run, which is cheaper but leaves the case from the WI-198 session open.
2. **Lock per clone or per machine.** The lock lives in the clone's git directory, so two
   separate clones on one machine would not see each other. Recommendation: accept it.
   Every worktree on this machine comes from one clone. Alternative: a fixed path in the OS
   temporary directory, which covers every clone and also any other project that uses it.
3. **Changelog.** This item changes only development tooling, which users never see.
   Recommendation: no changelog line, as with WI-197. Alternative: a line under "Changed".

- **Risk.** On Windows, a PID can be reused, so a dead holder's PID may now belong to some
  other process. The lock then looks held until that process ends. The holder's printed
  start time lets a person see that the lock is stale, and `SYMDECK_TEST_LOCK=off` gets
  past it.

## Deviations

## Implementation record

## Follow-ups
