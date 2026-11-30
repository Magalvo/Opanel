// Where each family goes when sprints are turned on (WS-145 section 2, test 1).
import { describe, expect, it } from "vitest";

import { activationPlan, type ActivationTask } from "./sprint-activation";

type Place = Pick<ActivationTask, "columnId" | "sprintId" | "sprintState">;

/** The eight places a task can be in: lower case with no column, upper case with one. */
const PLACES = ["none", "planned", "same", "other", "NONE", "PLANNED", "SAME", "OTHER"] as const;
type PlaceName = (typeof PLACES)[number];

function place(name: PlaceName): Place {
  const columnId = name === name.toUpperCase() ? "column" : null;
  switch (name.toLowerCase()) {
    case "planned":
      return { columnId, sprintId: "next", sprintState: "planned" };
    case "same":
      return { columnId, sprintId: "old", sprintState: "completed" };
    case "other":
      return { columnId, sprintId: "older", sprintState: "completed" };
    default:
      return { columnId, sprintId: null, sprintState: null };
  }
}

function task(id: string, name: PlaceName, parentId: string | null = null): ActivationTask {
  return { id, parentId, ...place(name) };
}

function goes(tasks: ActivationTask[]) {
  const families = activationPlan(tasks);
  expect(families).toHaveLength(1);
  return families[0]?.place;
}

const RECORD = { kind: "record" } as const;
const SPRINT_1 = { kind: "first-sprint" } as const;
const PLANNED = { kind: "backlog", sprintId: "next" } as const;
const UNSCHEDULED = { kind: "backlog", sprintId: null } as const;

describe("activationPlan, a task alone (WS-145 test 1)", () => {
  it.each([
    ["none", UNSCHEDULED],
    ["planned", PLANNED],
    ["same", UNSCHEDULED],
    ["other", UNSCHEDULED],
    ["NONE", SPRINT_1],
    ["PLANNED", SPRINT_1],
    ["SAME", RECORD],
    ["OTHER", RECORD],
  ] as const)("%s", (name, expected) => {
    expect(goes([task("head", name)])).toEqual(expected);
  });
});

// One row per place of the head; one character per place of its sub-task, in PLACES' order.
// U: unscheduled. P: the head's planned sprint. 1: "Sprint 1". R: stays, the record.
const MATRIX: Record<PlaceName, string> = {
  none: "UUUU1111",
  planned: "PPPP1111",
  same: "UUUU1111",
  other: "UUUU1111",
  NONE: "11111111",
  PLANNED: "11111111",
  SAME: "111111R1",
  OTHER: "1111111R",
};
const MEANING: Record<string, unknown> = { U: UNSCHEDULED, P: PLANNED, "1": SPRINT_1, R: RECORD };

describe("activationPlan, a head and its sub-task (WS-145 test 1)", () => {
  for (const head of PLACES) {
    for (const [index, subtask] of PLACES.entries()) {
      it(`head ${head}, sub-task ${subtask}`, () => {
        const expected = MEANING[MATRIX[head].charAt(index)];
        expect(goes([task("head", head), task("sub", subtask, "head")])).toEqual(expected);
        // The order the tasks are read in does not matter to where a family goes.
        expect(goes([task("sub", subtask, "head"), task("head", head)])).toEqual(expected);
      });
    }
  }
});

describe("activationPlan, larger families and order (WS-145 test 1)", () => {
  it("lets one member out of the record take all of it out", () => {
    const recorded = [task("head", "SAME"), task("a", "SAME", "head")];

    expect(goes([...recorded, task("b", "SAME", "head")])).toEqual(RECORD);
    expect(goes([...recorded, task("b", "none", "head")])).toEqual(SPRINT_1);
  });

  it("lets one member on the board bring all of it", () => {
    expect(
      goes([task("head", "planned"), task("a", "planned", "head"), task("b", "NONE", "head")]),
    ).toEqual(SPRINT_1);
  });

  it("takes the planned sprint of the head, never of a sub-task", () => {
    expect(
      goes([task("head", "none"), task("a", "planned", "head"), task("b", "planned", "head")]),
    ).toEqual(UNSCHEDULED);
  });

  it("answers families by their head's place, each head before its sub-tasks in their order", () => {
    const families = activationPlan([
      task("sub of late", "NONE", "late"),
      task("early", "NONE"),
      task("middle", "none"),
      task("b of early", "none", "early"),
      task("late", "none"),
      task("a of early", "none", "early"),
    ]);

    expect(families.map((family) => family.members.map((member) => member.id))).toEqual([
      ["early", "b of early", "a of early"],
      ["middle"],
      ["late", "sub of late"],
    ]);
    expect(families.map((family) => family.place)).toEqual([SPRINT_1, UNSCHEDULED, SPRINT_1]);
  });

  it("counts a task nested under a sub-task in its head's family, at any place", () => {
    const families = activationPlan([
      task("nested", "NONE", "sub"),
      task("sub", "none", "head"),
      task("head", "none"),
    ]);

    expect(families.map((family) => family.members.map((member) => member.id))).toEqual([
      ["head", "nested", "sub"],
    ]);
    expect(families[0]?.place).toEqual(SPRINT_1);
    const recorded = [task("head", "SAME"), task("sub", "SAME", "head")];
    expect(goes([...recorded, task("nested", "SAME", "sub")])).toEqual(RECORD);
    expect(goes([...recorded, task("nested", "none", "sub")])).toEqual(SPRINT_1);
    expect(
      goes([task("head", "planned"), task("sub", "none", "head"), task("nested", "none", "sub")]),
    ).toEqual(PLANNED);
  });

  it("answers nothing for a project with no task", () => {
    expect(activationPlan([])).toEqual([]);
  });
});
