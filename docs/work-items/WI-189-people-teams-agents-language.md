# WI-189 — People, teams, and agents follow the interface language

- Status: Approved (with WT-22, approved by the owner on 2026-12-05)
- Work-track: [WT-22](../work-tracks/WT-22-interface-language.md)
- Depends on: [WI-179](WI-179-profile-interface-language.md)
- Work-spec: WS-189 (once written)

## What to build

The people page, the teams pages, and the agents pages follow the reader's **interface
language**. The people list still does not show anyone's interface language, and an Admin
still cannot change someone else's. What an agent reads from the API stays English.

## Acceptance criteria

- [ ] The fixed copy of the people, teams, and agents pages, including dialogs and empty
      states, follows the reader's interface language.
- [ ] The people list does not gain an interface-language column. Changing another person's
      role or status still cannot set their language.
- [ ] A person's name, a team's name, and an agent's name stay stored. Dates and relative
      times, including last seen, follow the interface language.
- [ ] An agent's own account response still has no interface language, and a problem
      `detail` on the wire stays English.
- [ ] A missing Portuguese sentence shows the English sentence, never a key.

## Notes

Shares the catalog with the other items that depend only on WI-179. Parallel work on those
items will conflict there.
