# WS-171 — Avatars

- Status: Done (approved within WT-16; done on 2026-12-05)
- Work-item: [WI-171](../work-items/WI-171-avatars.md)
- Canonical docs: [0003 task management](../canonical/0003-task-management.md)

## Approach

An account's colour is derived from its id. A stored colour would be a schema change the
track did not decide, so this spec does not add one (`AGENTS.md` section 4 step 6).

The colour index is the sum of the id's code points, modulo 6. The six colours are theme
tokens `--avatar-1` to `--avatar-6`, with white text `--avatar-fg`. The same values apply
in light and dark, so the pair is fixed per account and the contrast does not depend on
the theme. They are fills of their own, like the primary button. They are not the status
colours WI-155 uses for meaning.

Initials are the first character of the first word and, when the name has more than one
word, the first character of the last word, in upper case. A one-word name is one
character. The avatar is `aria-hidden`. The name is always written beside it, so the
initials are not read as a second name. An inactive account still uses its own name for
the initials. The written name keeps the existing "(inactive)" suffix.

`AccountAvatar` takes `accountId` and `name`. No installed shadcn/ui component is an
avatar, so this is a span this repo owns.

It is shown in the five places the track names:

- The account menu: on the trigger, and beside the name in the menu. The trigger's
  accessible name is "Account menu, " plus the initials, so the visible letters are part
  of the name (WCAG 2.5.3). See deviations.
- A board card, in place of the person icon, when the task has an assignee. That assignee
  is a person or an agent.
- The list view, only when the row's assignee is an account. A team name and "Unassigned"
  stay text.
- The People page, beside each person's name.
- A team's member list, beside each member's name.

A team is not an account, so it has no avatar. The task page, the agents page, sub-tasks,
the person picker and the add-member dialog are out of scope: the track names the five
places above. They are follow-ups.

## Files

| Path                                           | Change                                                     |
| ---------------------------------------------- | ---------------------------------------------------------- |
| `src/app/globals.css`                          | The six avatar fills and their shared foreground           |
| `src/components/account-avatar.tsx`            | Initials, the colour, and the mark                         |
| `src/components/account-avatar.test.tsx`       | Tests 1 and 2                                              |
| `src/components/app-shell/account-menu.tsx`    | The trigger and the name in the menu                       |
| `src/components/board/task-card.tsx`           | The assignee on a card                                     |
| `src/components/task-list/task-list-table.tsx` | An account in the Assignee cell                            |
| `src/components/people/people-table.tsx`       | Beside each person's name                                  |
| `src/components/teams/team-page.tsx`           | Beside each member's name                                  |
| `tests/e2e/accessibility.spec.ts`              | Test 8, axe in light and dark with an avatar in each place |

The component tests of the menu, the card, the list, People and a team gain the
assertions in tests 3 to 7. They stay in their existing files.

## Data model changes

None.

## API contract

None.

## Seams

- `initials` and `avatarColourClass`, exported from `account-avatar.tsx`. A unit test of
  the functions catches a wrong initial or a colour that moves when the id does not. It
  misses contrast, which axe checks.
- Each of the five components, rendered with its existing fixtures. A test catches a
  missing avatar or a name that disappeared. It misses the other four places.
- `tests/e2e/accessibility.spec.ts`, one test per theme. It catches a contrast failure on
  the signed-in shell, People, a team with a member, a board card and the list. It misses
  a page that shows a person and is out of scope above.

## Test plan (written first, in this order)

| #   | Level | Test                                                                                                                                                                                                   | Covers criterion           |
| --- | ----- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------- |
| 1   | unit  | "Ada Lovelace" is AL, "Cher" is C, and a name with extra spaces uses the first and last word                                                                                                           | Initials                   |
| 2   | unit  | Id `00000000-0000-4000-8000-000000000001` sums to 1729, and 1729 modulo 6 is 1, the class `bg-avatar-2`. Id `00000000-0000-4000-8000-000000000002` is `bg-avatar-3`. The expected classes are literals | A colour fixed per account |
| 3   | unit  | The account menu trigger shows AA for "Ada Admin" on `bg-avatar-6`, and the open menu shows that avatar beside the name. Its accessible name is "Account menu, AA"                                     | Account menu, name written |
| 4   | unit  | A card shows AL on `bg-avatar-1` beside "Ada Lovelace", and an unassigned card has no avatar                                                                                                           | Board cards                |
| 5   | unit  | A list row shows the avatar beside the person, including "(inactive)". A team-only row and "Unassigned" have no avatar                                                                                 | List view                  |
| 6   | unit  | A People row shows A on `bg-avatar-1` beside "Ada"                                                                                                                                                     | People page                |
| 7   | unit  | A team member row shows A beside "Ada"                                                                                                                                                                 | Teams                      |
| 8   | e2e   | In light and in dark: the open account menu, People, a team with a member, a board card and the list each show an avatar, and axe reports no violations                                                | Axe in both themes         |

The fixture ids in tests 3 to 7 are the ones those files already use. Their classes are
hand-computed literals: the menu's id ends in `3e4f` and is index 5 (`bg-avatar-6`); the
card, list and People ids used below are index 0 (`bg-avatar-1`).

## Risks and open questions

The six fills are chosen so white text meets 4.5:1. Axe is the check. A unit test cannot
see the painted colour.

A name that is one character, or that starts with a mark that is not a letter, is shown
as that character. The tests use ordinary names.

## Deviations

1. The trigger's accessible name is "Account menu, " plus the initials, not "Account menu"
   alone. Axe's `label-content-name-mismatch` (WCAG 2.5.3) treats two visible letters as
   text that must appear in the name. One letter, which the trigger used to show, was
   ignored. The button is still found as "Account menu".

## Implementation record

- **Reproduced first:** the five places showed a name and no coloured initials.
- **Red:** `9a2c4f5`, 6 failing. The avatar module was missing, and the menu, card, list,
  People page and team member row had no initials.
- **Green:** `1ecf3fa`. `e9b42a9` puts the initials in the account menu's accessible name,
  after axe reported `label-content-name-mismatch` (deviation 1).
- **Existing tests changed:** the account menu expected one letter and the name "Account
  menu"; it now expects "AA" and "Account menu, AA". The shell's top-bar test expects the
  same. Two list-view rows that read the assignee cell's text now include the initials,
  `AL`, with no space between the initials and the name (the cell's text content).
- **Code review** (`/code-review` against `main` `20efe43`). Standards: one hard finding,
  the missing changelog line, added. Two judgement calls. Fixed: the six fills were copied
  into `.dark`; `:root` is enough, because `.dark` inherits them. Answered: the new axe
  test seeds its own Admin, team and assignee. The file's other tests each seed their own
  account the same way, and `projectWithATask` makes a Manager with an unassigned task, so
  this test keeps its own setup. Spec: nothing missing, nothing extra, nothing wrong.
- **Quality gate** on `e9b42a9`, PostgreSQL on port 5433, this worktree alone: `pnpm check`
  passed; `pnpm test` 3580 passed; `pnpm test:e2e` 165 passed. The changelog line and the
  single copy of the fills came after that run. `pnpm check` passed again after them, and
  the changelog test passed (11).

## Follow-ups

The task page's person row, a sub-task's assignee, the person picker, the add-member
dialog and the agents page still show a name with no avatar. Left out because the track
names five places. An index commit on `main` records them; this branch does not edit
`docs/README.md`.
