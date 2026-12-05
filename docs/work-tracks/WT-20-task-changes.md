# WT-20 — Task changes decided in one place

- Status: Done (2026-12-05, WI-167 to WI-169; approved by the owner on 2026-12-04)
- Canonical docs: [0003 task management](../canonical/0003-task-management.md) section 9,
  [0004 API conventions](../canonical/0004-api-conventions.md) section 8

## Goal

A task's editable fields are declared once, every **Task history** entry is written one
way, and the rules of creating and updating a task are decided by a module that can be
tested without a database.

## Problem

Updating a task is one transaction of about 180 lines that takes the locks, checks about
twelve rules, builds the new values by hand, writes a raw update, writes one history entry
per changed field, then cascades to sub-tasks and sends events. Its rules can only be
tested against a real database: 130 integration cases across ten files, and no unit tests.

Adding a task field (story points touched 29 files) means editing about eleven places in
the task service, the shared schemas and the activity timeline, and the compiler catches a
miss in only two of them. The changed field in a history entry is an untyped string at
every layer, so a field the timeline does not know shows as "changed the storyPoints".
Comparing old and new values works only because the service's read happens to convert
story points to a number and the due date to a string.

The rules are written twice in places: the sub-task's epic and the completed sprint are
checked separately on create and on update, and "only bugs have a severity" is a schema
rule on create but a service rule on update. History is written three ways: two modules
insert entries directly, bypassing the shared writer, and when a change moves a task's
column and sprint together, five paths record "moved" first while the update and the
sub-task cascade record the sprint first.

## Solution

One catalogue of task fields that the service, the history and the timeline are built
from; one history writer, with one order; and a task-change module that, given a task, the
input and the facts the service read, answers the new values, the history entries, or the
rule that failed. Creating and updating a task both use it.

## User stories

1. As a contributor, I want to add a task field by adding one catalogue entry, so that the
   compiler points at every place I missed.
2. As a contributor, I want the history's changed field typed from the catalogue, so that
   a field the timeline cannot show fails to compile.
3. As a contributor, I want each field to say how its old and new values compare, so that
   a new date, number or list field is recorded correctly.
4. As a contributor, I want to test a task rule with plain values, so that rule tests run
   in milliseconds and need no database.
5. As a contributor, I want each task rule written once, so that creating and updating a
   task cannot disagree.
6. As a contributor, I want every history entry written by one writer, so that history
   looks the same whichever path wrote it.
7. As a Member reading a task's activity, I want a move that changes the column and the
   sprint to read in the same order wherever it came from, so that the timeline is
   consistent.
8. As a Member or an agent, I want every task change to be accepted or refused as today,
   so that this change is invisible to me.
9. As an agent author, I want the history's changed field to stay a string on the wire,
   with its known values documented, so that my agent keeps working when a field is added.

## Implementation decisions

Settled with the owner on 2026-12-04 (`/improve-codebase-architecture`, candidate 6).

1. **Two parts.** A task field catalogue, then a task-change module built on it.
2. **The catalogue.** One typed entry per editable field: its API name, its column,
   whether task history records it, how its old and new values compare, and its label in
   the activity timeline. Built from it: the list of fields the update records, the
   timeline's labels (a complete map, so a missing label fails to compile), the fields the
   activity read resolves to named references, the API description of history values, and
   the set list of the update statement. The column, position and version parts of the
   update stay written by hand.
3. **Where it lives.** With the shared schemas, so the server, the timeline in the browser
   and the MCP server import it. It holds names, columns, comparisons and labels, and no
   server code.
4. **The history field.** Typed as a union of the catalogue's names in code; documented,
   with its values, in the API; still a string on the wire, so a client built against
   today's list keeps working when one is added (as WT-17 decided for problem codes).
5. **One history writer, one order.** Every task history entry goes through the shared
   writer; the two modules that insert entries directly move onto it. When a change moves
   a task's column and sprint together, "moved" is recorded before "sprint changed"
   everywhere. Five paths already do this (move, restore, and the sprint start and
   completion paths); the update and the sub-task sprint cascade change. Chosen on
   2026-12-04 after a check showed that "sprint changed" first would have changed five
   paths. The update no longer passes its old sprint as the new one to avoid recording the
   sprint twice. Making the "created" entry list every field is out of scope.
6. **The task-change module.** It has no database access: given the locked task, the input
   and the facts the service read (the parent and its sub-task count, the sprint
   placement, whether the team, person and epic exist and are usable, the project's
   labels), it answers the new values and the history entries, or the rule that failed
   with its problem. The service keeps the lock order, the reads, the update, writing
   history and events, and the sub-task cascades.
7. **Creation too.** Creating a task decides its rules through the same module, so the
   sub-task epic, the completed sprint and the severity rule are each written once. The
   schema's severity check on create stays, so the error people get does not change.
8. **Tests.** Each rule gets unit tests at the module's interface. Every existing
   integration test stays, for the locks, transactions, history and events; none is
   deleted. Trimming integration tests that only repeat a rule is a possible later item.
9. **Docs.** Doc 0003 section 9 says that every task history entry goes through one
   writer, that its field is one of the catalogue's names, and that "moved" comes before
   "sprint changed". `GLOSSARY.md` gains **Task history**.

No schema change, no new dependency. The API changes only in the description of the
history field's values.

## Testing decisions

A good test gives the task-change module plain values and checks the answer: the new
values, the history entries, or the failed rule.

- **The task-change module, at its interface.** Catches every rule and the history entries
  each change produces, without a database. Misses the locks, the reads and the writes.
- **The task service, against a real PostgreSQL.** The existing integration tests,
  unchanged except where decision 5 changes the order of two history entries (listed in
  the work-spec). Catches locks, transactions, history, events and cascades.
- **The catalogue.** Compile-time completeness where types allow, and a unit test that its
  columns match the task table's.
- **The activity timeline.** Its existing tests, with the labels now from the catalogue.

Prior art: the task schemas' unit tests; the integration tests of tasks, sub-tasks and
sprint placement.

## In scope

- The field catalogue and everything built from it.
- One history writer and one order.
- The task-change module, used by creating and updating a task.
- Doc 0003 section 9 and the glossary term.

## Out of scope

- The fields the "created" entry lists.
- Moving tasks, restoring them, and the sprint paths onto the task-change module.
- Trimming the integration tests.
- Any change to what an operation accepts or refuses.

## Work-items

Split by `/to-tickets`. Statuses live in each work-item's own `Status:` line, not here.

| Item   | Title                                                     | Depends on |
| ------ | --------------------------------------------------------- | ---------- |
| WI-167 | One catalogue of task fields, and one task history writer | none       |
| WI-168 | Task updates decided by the task-change module            | WI-167     |
| WI-169 | Task creation decided by the task-change module           | WI-168     |

## Exit criteria

- Adding a task field is one catalogue entry plus its column, and the compiler reports
  every other place that needs it.
- No module but the shared writer inserts task history.
- Every rule of creating and updating a task is decided by the task-change module and has
  a unit test there; every existing integration test passes.
- The full quality gate passes.
