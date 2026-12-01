# WT-14 — App tour

- Status: Approved by the owner on 2026-12-01: decisions 1 to 11, proposal P1 and questions
  1 to 9 as recommended.
- Canonical docs: [0003](../canonical/0003-task-management.md) (section 3: what each role may
  do; a new section 14, proposal P1), [0004](../canonical/0004-api-conventions.md) (sections
  6 and 8: writes, compatibility, and the list of operations that need only a session),
  [0001](../canonical/0001-ai-qa-agents-and-triage.md) (section 3: agents are accounts)

## Goal

The first time a person signs in, Opanel offers a short tour of the app. They may take it,
refuse it, or end it at any step, and take it later from the account menu. It shows the real
screens, says only what their role can do, and changes nothing in their projects.

## Depends on

- **WT-02** (accounts): sign-in, setup, invitations, the profile and `PATCH /me`.
- **WT-03**, **WT-07**, **WT-08**, **WT-09**: the pages the tour shows.
- **WT-10**, item G included: the tour describes the finished sprint screens.

## Starting point

Checked on 2026-12-01 against `main` (`91a1998`), by reading:

- Nothing welcomes a new person. The home page (`src/app/(app)/page.tsx`) is a title and a
  sentence.
- A person reaches the app for the first time in two ways: `/setup` (the first Admin) and
  `/accept` (an invitation). Both sign them in; when that fails, they use `/sign-in`.
- `AppLayout` renders the frame of every signed-in page (`AppShell`: sidebar, top bar, account
  menu) and has the account. It stays mounted while the person moves between pages.
- `accounts` has no preference. `PATCH /api/v1/me` takes `name` only, needs a session, and
  refuses agents' tokens. `GET /me` and `PATCH /me` answer `HumanMe`, a strict object.
- Agents share the `accounts` table, and never see the web app.
- The sidebar has Projects, Tasks and Teams, with People and Agents for Admins. A project has
  Board, Backlog, Tasks and Epics, with Settings for those who manage projects.
- Radix (`radix-ui` 1.8.1) is installed; no tour or positioning library is. Whether its
  popover does what decision 6 needs is checked in item B.
- The end-to-end tests seed accounts and sign them in, so anything that appears at a first
  sign-in appears in almost every one of them (risk 1).

## In scope

- The offer, once per person; the tour, its steps by role, ending it at any time.
- "Take the tour" in the account menu.
- Remembering the answer on the account.
- Keyboard, screen reader, small screens, reduced motion.

## Out of scope

- Sample data, or anything written to a project.
- Tours for agents, or for single features; "what's new" notices; videos; translations (the
  app is in English).
- Statistics on who took the tour or where they stopped.
- A home page of its own (question 8).

## Design decisions

1. **One field on the account.** `accounts.tour_answered_at timestamptz null`: when the person
   first answered the offer, and `null` until then. A check keeps it `null` for agents.
   Existing accounts have `null`, so they are offered the tour once too (question 2).
2. **The API.** `HumanMe` gains `tourAnsweredAt`. `PATCH /me` takes `name`, `tourAnswered:
true`, or both, at least one. The first answer is kept: sending it again changes nothing.
   It cannot be unset. `AgentMe` does not change, so the MCP server does not either. The
   first answer writes `account.tour_answered` in the audit log, with no more than who and
   when (`AGENTS.md` rule 8, question 4).
3. **The offer.** On a signed-in page of a person with no answer, a card in the corner says
   "New to Opanel? Take a quick tour." with "Start the tour" and "Not now". It is not modal:
   it takes no focus, covers no control the person needs, and the page works under it. It is
   announced once. Escape inside it is "Not now".
4. **The answer is written when it is given**, by "Start the tour" or "Not now". Ending the
   tour at any step writes nothing more. If the request fails, the tour still runs or the
   card still closes, and the offer comes back at the next full page load.
5. **Ending.** Every step has "Back" (from the second), "Next" ("Finish" on the last) and
   "End tour". Escape ends it from anywhere, unless a dialog or a menu of the page is open,
   which takes it first. Leaving the steps' path by clicking in the page ends it too, with
   "The tour ended. Take it again from the account menu." A full reload ends it.
6. **How a step looks.** A card beside the part of the page it speaks about, which is outlined;
   the rest is not dimmed and stays usable. With no such part on the page, or no room beside
   it, the card is in the corner and the text stands on its own. Built on the Radix parts
   already installed, with no new dependency (question 6).
7. **Moving between pages.** "Next" and "Back" open the step's page with the app's own router.
   A page that leads to unsaved text asks first wherever it does so today. The state lives
   in the frame, so it survives the navigation.
8. **Which project.** The steps about a project use the first one of the projects list that is
   not archived. With none, they show no project page: one step says what a project has and,
   to those who may, how to create one (question 5).
9. **The steps.** At most eight for anyone. A step names only what the person's permissions
   allow, read from the same `can(...)` the pages use:

   | #   | Shows                      | Everyone                                   | More, with the permission                          |
   | --- | -------------------------- | ------------------------------------------ | -------------------------------------------------- |
   | 1   | the sidebar                | where projects, tasks and teams are        | People and Agents (Admins)                         |
   | 2   | the projects list          | keys and archived projects                 | creating one (`projects:manage`)                   |
   | 3   | the board                  | columns, cards, live updates               | moving by drag or menu, adding (`tasks:write`)     |
   | 4   | the backlog                | the ranking                                | reordering and moving to the board (`tasks:write`) |
   | 5   | sprints, where they are on | the active and planned sprints, the points | planning and starting (`sprints:manage`)           |
   | 6   | the task list              | search, filters, sharing a filtered link   | none                                               |
   | 7   | a task, described          | sub-tasks, links, the timeline             | editing (`tasks:write`)                            |
   | 8   | the account menu           | the profile, and this tour again           | project settings (`projects:manage`)               |

   Step 5 is left out where the project has no sprints. Step 7 opens no task: it speaks on
   the task list, so that nobody's task is shown as an example.

10. **Accessibility.** The card is a labelled region, not a dialog. When a step opens, the
    focus goes to its heading; when the tour ends, to the account menu's button. Each step is
    announced with its number ("Step 3 of 8"). Every control is reached by keyboard. Nothing
    moves for people who ask for reduced motion. The outline does not rely on colour alone.
    At 320 pixels the card fits, and does not cover what it speaks about where there is room.
11. **The words.** In one file, each step at most 240 characters, so they are reviewed together
    and item D can check that every page and control they name exists.

## Proposed canonical changes

Not edited until approved, then applied by item D.

- **P1 — doc 0003, a new section 14, "App tour":** "The first time a person signs in, the app
  offers a tour. They may refuse it or end it at any step, and take it again from the account
  menu. It shows only what their role can do and writes nothing but the answer to the offer,
  kept on the account. Agents have no tour."

## Work-items (outline)

Letters until each item starts; each gets its number on `main` when it starts, with its
work-spec.

| Item | Title                                                                                   | Depends on |
| ---- | --------------------------------------------------------------------------------------- | ---------- |
| A    | The answer on the account: the column, `GET` and `PATCH /me`, the audit entry           | none       |
| B    | The tour: the card, moving between pages, ending it, focus and announcements, two steps | none       |
| C    | The offer, "Take the tour", every step by role, the words                               | A, B       |
| D    | End-to-end flow by role, accessibility, proposal P1, exit check                         | C          |

A and B can be drafted together and are built one after the other, as one session tests at a
time.

## Exit criteria

- [ ] A person invited, and the first Admin after setup, are offered the tour on their first
      signed-in page, and never again after an answer, on any device.
- [ ] "Not now", "End tour" at every step, Escape, and leaving the path each end it, with
      nothing written but the answer; "Take the tour" starts it again from the first step.
- [ ] The page under the offer and under each step stays usable, by pointer and by keyboard.
- [ ] A Viewer, a Member, a Manager and an Admin each see only steps and words about what they
      can do; a project with and without sprints, and an install with no project, each have a
      tour that makes sense.
- [ ] No step shows or changes anyone's data, beyond opening pages the person may read.
- [ ] A failed answer loses nothing but the answer.
- [ ] Agents' `GET /me` and the MCP server are unchanged; a token cannot send the answer.
- [ ] The accessibility checks pass for the offer and for each step, in both themes, at 320
      pixels and at full width, and with reduced motion.
- [ ] Doc 0003 carries P1; the OpenAPI document describes the field; the full quality gate
      passes on `main`.

## Risks and open questions

Questions for the owner, each with a recommendation:

1. **Where the answer is kept.** **Recommend: on the account (decision 1)**, so it follows the
   person. A cookie would need no migration, and would offer the tour again on each device.
2. **People who already have accounts.** **Recommend: they are offered it once.** The
   alternative is that the migration marks every existing account as answered.
3. **"Not now".** **Recommend: not offered again (decision 4)**; the account menu keeps it.
   The alternative is asking again at the next sign-in, once or a few times.
4. **The audit log.** Rule 8 of `AGENTS.md` has every state change in it. **Recommend: one
   entry per person, ever (decision 2)**, rather than an exception to the rule.
5. **An install with no project.** **Recommend: explain, without sample data (decision 8).**
   The alternative is a sample project the Admin deletes, but projects can only be archived.
6. **Building it or a library.** **Recommend: build it (decision 6).** A library is a new
   dependency and a change to the stack table of `AGENTS.md`.
7. **Clicking in the page during the tour.** **Recommend: it works, and leaving the path ends
   the tour (decision 5).** The alternative is blocking the page, which makes ending it the
   only way out.
8. **The home page.** **Recommend: left as it is.** A useful first page is a work-track of its
   own; the tour does not need it.
9. **When.** **Recommend: after WT-10's item G**, and after the audit work-items that change
   what the tour shows.

Risks:

- **The end-to-end tests.** The offer would appear in almost all of them. The seed marks its
  accounts as having answered, except in the tour's own tests and in setup, invitation and
  sign-in, where it must be seen not to get in the way. Item C lists every spec it touches.
- **The words age.** A renamed button or page makes the tour wrong. Decision 11 and item D's
  check catch what is named, not what is described.
- **Layout.** Cards beside a moving board, a narrow screen or a collapsed sidebar are where
  tours break; the corner card is the answer to all of them, and is tested for each step.
- **The first page is also the first load.** The offer must not delay it: the answer comes
  with the account the layout already reads, with no request of its own.
