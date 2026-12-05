# WI-157 — The work method of the agent skills

- Status: Done (approved by the owner on 2026-12-03, with WS-157; done on 2026-12-03)
- Work-track: none: asked by the owner on 2026-12-03, after WI-154 installed the agent
  skills; the owner chose the four decisions below the same day
- Depends on: [WI-154](WI-154-claude-setup.md)
- Work-spec: [WS-157](../work-specs/WS-157-skills-workflow.md)

## Outcome

Opanel's spec-driven workflow (`AGENTS.md` section 4) runs the way the agent skills
propose: an idea is sharpened by interview, written as a rich spec (the work-track), split
into vertical tickets (the work-items) that the owner approves once, then each ticket is
built test-first at agreed seams, reviewed on two axes, opened as a pull request with
before-and-after evidence, and looked back on. The owner's decisions of 2026-12-03:

1. **Approval per work-track.** The owner approves a work-track and its list of
   work-items at once. Each work-item still gets a work-spec before any code (hard rule 1),
   approved by its track, and comes back to the owner only when it needs something the
   track did not decide.
2. **The work-track is a spec** in the `/to-spec` format (problem, solution, user stories,
   implementation decisions, testing decisions with seams, out of scope), and **each
   work-item is a vertical slice** that fits one fresh session.
3. **A two-axis `/code-review` before every pull request**, against the work-spec and
   against a new `CODING_STANDARDS.md` that takes the judgement-call rules out of
   `AGENTS.md`.
4. **Four more skills**: `implement`, `retro`, `implement-spec` and `to-questionnaire`.

## Acceptance criteria

- [ ] `AGENTS.md` section 4 describes the flow step by step, naming the skill for each
      step, with the owner's single stop at the work-track, and the cases that bring a
      work-item's work-spec back to the owner.
- [ ] A small change that needs no track keeps today's path: a standalone work-item whose
      work-spec the owner approves.
- [ ] The work-track template has the `/to-spec` sections; the work-item template asks for
      a vertical slice that fits one session; the work-spec template has a "Seams" section.
- [ ] `CODING_STANDARDS.md` exists, holds the judgement-call rules moved out of `AGENTS.md`
      and points at the hard rules; `AGENTS.md` gets shorter and points at it.
- [ ] The definition of done includes `/code-review` before the pull request, `/pr` for
      its body and `/retro` after it.
- [ ] `implement`, `retro`, `implement-spec` and `to-questionnaire` load in Claude Code,
      and `AGENTS.md` says when to use each.
- [ ] `docs/agents/` tells the skills how a track's approval, the frontier and
      `/implement-spec` work in this repository.
- [ ] The docs index check accepts a work-item approved with its track before its
      work-spec exists, and still refuses a missing work-spec once work has started.

## Notes
