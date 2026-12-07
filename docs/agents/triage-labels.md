# Triage labels

The skills speak in terms of five canonical triage roles. Symdeck's tracker has no labels:
a work-item's state is its `Status:` line (`AGENTS.md` section 4), so each role maps to a
status, sometimes with a note under the doc's `## Notes` heading.

| Role in mattpocock/skills | In a Symdeck work-item                                                                                |
| ------------------------- | ----------------------------------------------------------------------------------------------------- |
| `needs-triage`            | `Status: Draft`                                                                                       |
| `needs-info`              | `Status: Draft`, open questions listed under `## Notes`                                               |
| `ready-for-agent`         | `Status: Approved (with WT-NN)` if the owner approved it with its track; otherwise `Status: Proposed` |
| `ready-for-human`         | as `ready-for-agent`, with "Implement by: human" under `## Notes`                                     |
| `wontfix`                 | `Status: Superseded`, the reason under `## Notes`                                                     |

When a skill says to apply a role, set the status (and note) from this table.

**Skills never approve.** Only the owner approves: a work-track with its work-items at
once, or a small change's work-spec (`AGENTS.md` section 4 steps 5 and "small change").
A skill only writes down an approval the owner gave. An item `/triage` adds to an
approved track is `Proposed` until the owner approves it. Nothing is labelled or created on
GitHub.
