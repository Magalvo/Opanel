# WS-203 — One test run at a time per machine

- Status: Done (approved by the owner on 2026-12-09, with WI-203 and questions 1 to 3
  as recommended: filtered runs wait too, one lock per clone, no changelog line; done on
  2026-12-09)
- Work-item: [WI-203](../work-items/WI-203-one-gate-run-per-machine.md)
- Canonical docs: [0009](../canonical/0009-development-environment.md) (sections 3 and 4)

## Approach

One small module, `scripts/machine-lock.ts`, built on Node.js built-ins:

- **Where.** The lock is a file in the repository's common git directory
  (`git rev-parse --git-common-dir`), which every worktree of one clone shares:
  `opanel-test.lock`. A second clone of the repository on the same machine does not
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
  - `OPANEL_TEST_LOCK=off` skips the wait. It is documented in `CONTRIBUTING.md` next to
    the other test variables.

Canonical doc 0009 gains one paragraph in section 4: the lock, and why it exists.

## Files

| Path                                             | Change                               |
| ------------------------------------------------ | ------------------------------------ |
| `scripts/machine-lock.ts`                        | create                               |
| `scripts/machine-lock.test.ts`                   | create                               |
| `playwright.config.ts`                           | modify: take the lock                |
| `vitest.config.ts` and its `globalSetup`         | modify: integration project takes it |
| `CONTRIBUTING.md`                                | modify: `OPANEL_TEST_LOCK`           |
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
| 5   | unit        | With `CI` set, or `OPANEL_TEST_LOCK=off`, nothing is written and nothing waits                  | 5, 6             |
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
  start time lets a person see that the lock is stale, and `OPANEL_TEST_LOCK=off` gets
  past it.

## Deviations

- **The names follow canonical doc 0011 decision 6** (approved by the owner on
  2026-12-09). The approved text named the variable `SYMDECK_TEST_LOCK` and the file
  `symdeck-test.lock`; `scripts/living-record.test.ts` (WS-193) failed on the `SYMDECK_`
  spelling, because machine identifiers keep the `OPANEL_` prefix. They are now
  `OPANEL_TEST_LOCK` and `opanel-test.lock`, and the text above says so.

No other deviation changes behaviour, scope or an existing test. Choices the text left
open:

- **The Vitest `globalSetup` is a file of its own**, `vitest.machine-lock.global.ts`, listed
  before `vitest.integration.global.ts`. Vitest runs teardowns in reverse order, so the lock
  is released after the worker databases are dropped.
- **An unreadable lock file** (empty or not the expected JSON) is read again after one
  poll, in case it is being written that instant, and is then taken over as stale, with a
  message. The text did not cover it; a process that dies between creating and writing the
  file would otherwise block every run.
- **A file that names this process's own PID** counts as held by this process.
- **Messages go to stderr** (`console.warn`): the lint rule allows only `warn` and
  `error`, and a runner's own output stays clean.
- **Release on a signal** re-raises the signal only when no other handler is listening,
  so Playwright's and Vitest's own `SIGINT` handling is unchanged. A process killed outright
  (Windows `TerminateProcess`, `SIGKILL`) runs no handler; the next run then finds a dead
  PID and takes the lock over (test 6 checks this).
- **The two-process test** is `scripts/machine-lock.process.test.ts`, with its child in
  `scripts/machine-lock.fixture.ts` (`node --import tsx`). It runs in the `unit` project,
  where every `scripts/**/*.test.ts` runs; it uses a temporary path, not the clone's lock.
- **One test added to an existing file**: `scripts/vitest-config.test.ts` checks that the
  integration project, and only it, has the lock's `globalSetup`, first. Nothing in it was
  changed.

## Implementation record

- **Branch.** The session's branch took the approved docs by merging
  `origin/claude/wi-203-one-gate-run-per-machine` (the asked-for `git reset --hard` was
  refused by the session's permissions); `main` (`aa37b42`) was already in it.
- **Red.** `scripts/machine-lock.test.ts` and `scripts/machine-lock.process.test.ts` were
  written first and run with no `scripts/machine-lock.ts`: 2 files, 2 failures (the unit
  file could not import the module; the process test's children exited without taking the
  lock, and timed out at 60 s).
- **Green.** Then `scripts/machine-lock.ts`: 10 tests pass in 3.6 s.
- **Wiring, by hand** (the seam the tests miss). While `pnpm test` held the lock (the file
  named PID 8296, `vitest run`, this worktree), `playwright test --list` from the same
  worktree printed `Waiting for the test lock: held by PID 8296 in ... (vitest run), since
2026-12-09T17:13:54.140Z. Set OPANEL_TEST_LOCK=off to run anyway.` and waited until it
  was stopped.
- **Existing tests changed:** none; one test added to `scripts/vitest-config.test.ts`.
- **Quality gate**, commit `6605655`: `pnpm check` passed (typecheck 121 s, format 399 s,
  lint 483 s: the machine was loaded). `pnpm test` failed under load: 67 of 4,184 tests in
  16 files (integration, ui and two `scripts` files, none touched here), 42 of them "Test
  timed out in 5000ms". The coordinator reported other worktrees (gracious-euclid,
  modest-cori, amazing-ptolemy on Vitest, trusting-dhawan on Playwright) running at the same
  time, without this lock. Not counted as a result: the run is repeated on a quiet machine.
  The lock file was gone after the run, as it should be.
- **Quality gate on a quiet machine** (the coordinator confirmed no other worktree ran
  tests), commit `c39436f`: `pnpm test` 4,187 of 4,189 passed. The two failures:
  `scripts/docs-index.test.ts` timed out at 5 s (the known load-sensitive test; alone with
  `--testTimeout=60000`, 13 passed), and `scripts/living-record.test.ts` caught the
  `SYMDECK_` spelling (the first deviation). `pnpm test:e2e` 183 passed in 7.9 min.
- **Quality gate, final**, commit `8875e84` (after the rename), on a quiet machine with
  `main` (`aa37b42`) in: `pnpm check` passed; `pnpm test` 4,189 of 4,189 passed in 353 s;
  `pnpm test:e2e` 183 passed in 6.9 min.
- **The other order, by hand.** While that end-to-end run held the lock (PID 27400,
  `playwright test`), `vitest run --project integration` printed `Waiting for the test
lock: held by PID 27400 in ... (playwright test), since 2026-12-09T18:31:41.461Z` and
  waited until it was stopped.
- **Review** (`/code-review` against `origin/main`), fixed in `5bff132`, test-first (5 new
  tests failed, then passed): a race in the stale takeover (two waiters could both take
  over, or one delete the other's new lock), now a guard file with a re-read; the lock
  released on `SIGINT` before the runner's own shutdown, now on exit when the runner
  handles the signal; Windows `EPERM`/`EBUSY` while a file is being deleted, now waited
  out; an exit handler that could throw; listeners left behind across Vitest watch
  re-runs; the Playwright port check now runs after the wait. Answered, not changed: the
  missing `CHANGELOG.md` line (question 3: none); `SIGTERM` and console close (`SIGHUP`)
  are not delivered on Windows, and the next run takes the lock over as stale; a real
  `SIGINT` to a child cannot be sent on Windows, so the re-raise is tested through the
  injected `raise`.

## Follow-ups
