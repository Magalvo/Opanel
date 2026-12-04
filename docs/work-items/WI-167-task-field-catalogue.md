# WI-167 — One catalogue of task fields, and one task history writer

- Status: Done (with WT-20, approved by the owner on 2026-12-04; done on 2026-12-04)
- Work-track: [WT-20](../work-tracks/WT-20-task-changes.md)
- Depends on: none
- Work-spec: [WS-167](../work-specs/WS-167-task-field-catalogue.md)

## What to build

A task's editable fields are declared once, in a catalogue shared by the server, the
activity timeline and the MCP server. The update's list of recorded fields, the timeline's
labels, the activity read's named references, the API description of history values and
the update statement's set list are built from it, and the history's changed field is
typed from it in code. Every task history entry goes through the shared writer, and a
change that moves a task's column and sprint together records "moved" first on every
path.

## Acceptance criteria

- [x] Each of today's twelve editable fields has one catalogue entry: API name, column,
      recorded or not, comparison, and timeline label.
- [x] Removing a catalogue entry's label, or adding an entry without one, fails to
      compile; a unit test checks the catalogue's columns against the task table.
- [x] The history's changed field is a union of the catalogue's names in code, documented
      with its values in the API, and still a string on the wire.
- [x] No module but the shared writer inserts task history; label deletion and the sprint
      paths use it.
- [x] Updating a task and the sub-task sprint cascade record "moved" before "sprint
      changed"; the integration tests that pinned the old order are listed in the
      work-spec and updated.
- [x] Every task change is accepted or refused as today; every other integration test
      passes unchanged.
- [x] Doc 0003 section 9 states the one writer, the catalogue's names and the order;
      `GLOSSARY.md` defines **Task history**.

## Notes

- WT-20 decisions 2–5 and 9 apply.
