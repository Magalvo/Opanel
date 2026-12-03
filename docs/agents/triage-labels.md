# Triage labels

The skills speak in terms of five canonical triage roles. Opanel's tracker has no labels:
a work-item's state is its `Status:` line (`AGENTS.md` section 4), so each role maps to a
status, sometimes with a note under the doc's `## Notes` heading.

| Role in mattpocock/skills | In an Opanel work-item                                     |
| ------------------------- | ---------------------------------------------------------- |
| `needs-triage`            | `Status: Draft`                                            |
| `needs-info`              | `Status: Draft`, open questions listed under `## Notes`    |
| `ready-for-agent`         | `Status: Proposed`                                         |
| `ready-for-human`         | `Status: Proposed`, "Implement by: human" under `## Notes` |
| `wontfix`                 | `Status: Superseded`, the reason under `## Notes`          |

When a skill says to apply a role, set the status (and note) from this table.

**Skills never set `Approved`.** Only the owner approves a doc (`AGENTS.md` section 4,
step 4), and the approval is recorded on its `Status:` line. Nothing is labelled or created
on GitHub.
