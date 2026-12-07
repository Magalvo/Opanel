import { describe, expect, it } from "vitest";

import { translatorFor } from "@/lib/i18n";

import {
  activeSprintOf,
  dropRefusal,
  groupSections,
  plannedSprintsOf,
  positionText,
  rowMoves,
  sectionName,
  sectionMove,
  sectionOf,
  unknownSprintsOf,
  UNSCHEDULED,
} from "./sections";
import { inBacklog, sprint } from "./test-data";

const s4 = sprint(4, "active", "2026-12-01", "2026-12-14");
const s5 = sprint(5, "planned", "2026-12-15", "2026-12-28");
const s6 = sprint(6, "planned", "2026-12-29", "2027-01-11");
const s3 = sprint(3, "completed", "2026-11-17", "2026-11-30");

const b1 = inBacklog(1, s5);
const b2 = inBacklog(2, null);
const b3 = inBacklog(3, s5);
const b4 = inBacklog(4, s6);
const b5 = inBacklog(5, null);
// A sub-task of b1, in its sprint.
const sub = inBacklog(6, s5, { parent: { id: b1.id, key: b1.key, title: b1.title } });

// The backlog's one ranking: sprints and unscheduled tasks interleaved.
const ranking = [b1, b2, b3, b4, b5];
const planned = [s5, s6];

describe("the sprints of a backlog (WS-144 section 4)", () => {
  it("orders the planned sprints by start date and finds the active one", () => {
    expect(plannedSprintsOf([s6, s4, s5, s3]).map((item) => item.id)).toEqual([s5.id, s6.id]);
    expect(activeSprintOf([s6, s4, s5])?.id).toBe(s4.id);
    expect(activeSprintOf([s5, s6])).toBeNull();
  });

  it("groups the one ranking into a section per planned sprint, then the unscheduled ones", () => {
    const sections = groupSections(ranking, planned);

    expect(Object.keys(sections)).toEqual([s5.id, s6.id, UNSCHEDULED]);
    expect(sections[s5.id]?.map((item) => item.key)).toEqual(["OPA-1", "OPA-3"]);
    expect(sections[s6.id]?.map((item) => item.key)).toEqual(["OPA-4"]);
    expect(sections[UNSCHEDULED]?.map((item) => item.key)).toEqual(["OPA-2", "OPA-5"]);
  });

  it("keeps a planned sprint with no tasks as an empty section", () => {
    expect(groupSections([b2], planned)[s6.id]).toEqual([]);
  });

  it("puts a task whose sprint it does not know in that sprint's own section", () => {
    const stray = inBacklog(7, sprint(9, "planned", "2027-02-01", "2027-02-14"));
    expect(sectionOf(stray)).toBe(stray.sprint?.id);
    expect(sectionOf(b4)).toBe(s6.id);
  });
});

describe("a move between sections (WS-144 section 5, test 4)", () => {
  it("is one move with the target's sprint and the task above it as the anchor", () => {
    const moved = sectionMove(ranking, planned, b2.id, s5.id, 1);

    expect(moved?.request).toEqual({
      columnId: null,
      sprintId: s5.id,
      afterTaskId: b1.id,
      version: b2.version,
    });
    // In the ranking, right after its anchor, now in Sprint 5.
    expect(moved?.after.map((item) => item.key)).toEqual([
      "OPA-1",
      "OPA-2",
      "OPA-3",
      "OPA-4",
      "OPA-5",
    ]);
    expect(moved?.after[1]?.sprint).toEqual({ id: s5.id, name: s5.name, state: "planned" });
  });

  it("anchors on the task below when it goes first", () => {
    const moved = sectionMove(ranking, planned, b5.id, s5.id, 0);

    expect(moved?.request).toEqual({
      columnId: null,
      sprintId: s5.id,
      beforeTaskId: b1.id,
      version: b5.version,
    });
    expect(moved?.after.map((item) => item.key)).toEqual([
      "OPA-5",
      "OPA-1",
      "OPA-2",
      "OPA-3",
      "OPA-4",
    ]);
  });

  it("unschedules a task moved to the backlog's section, with sprintId null", () => {
    const moved = sectionMove(ranking, planned, b4.id, UNSCHEDULED, 2);

    expect(moved?.request).toEqual({
      columnId: null,
      sprintId: null,
      afterTaskId: b5.id,
      version: b4.version,
    });
    expect(moved?.after.at(-1)?.sprint).toBeNull();
  });

  it("goes to the end of the ranking in an empty section, with no anchor", () => {
    const moved = sectionMove([b1, b2], planned, b2.id, s6.id, 0);

    expect(moved?.request).toEqual({ columnId: null, sprintId: s6.id, version: b2.version });
    expect(moved?.after.map((item) => item.key)).toEqual(["OPA-1", "OPA-2"]);
  });

  it("is nothing when the task stays where it is", () => {
    expect(sectionMove(ranking, planned, b1.id, s5.id, 0)).toBeNull();
  });

  it("refuses a sub-task's move to another section before any request", () => {
    expect(dropRefusal(sub, s5.id, UNSCHEDULED)).toBe("A sub-task stays in its parent's sprint.");
    expect(dropRefusal(sub, s5.id, s5.id)).toBeNull();
    expect(dropRefusal(b1, s5.id, UNSCHEDULED)).toBeNull();
  });
});

describe("a row's Move to menu (WS-144 section 5, test 4)", () => {
  const sections = groupSections(ranking, planned);

  it("offers the top and bottom of its section, the other planned sprints, the backlog and the active sprint", () => {
    expect(rowMoves(sections, planned, b1.id, true)).toEqual([
      { label: "Move to top", sectionId: s5.id, index: 0, disabled: true },
      { label: "Move to bottom", sectionId: s5.id, index: 1, disabled: false },
      { label: "Sprint 6", sectionId: s6.id, index: 1, disabled: false },
      { label: "Backlog", sectionId: UNSCHEDULED, index: 2, disabled: false },
      { label: "Active sprint", sectionId: null, index: 0, disabled: false },
    ]);
  });

  it("leaves out the active sprint when none is active, and its own section", () => {
    expect(rowMoves(sections, planned, b2.id, false).map((move) => move.label)).toEqual([
      "Move to top",
      "Move to bottom",
      "Sprint 5",
      "Sprint 6",
    ]);
  });

  it("offers a sub-task only moves within its section", () => {
    const withSub = groupSections([b1, sub, b2], planned);
    expect(rowMoves(withSub, planned, sub.id, true).map((move) => move.label)).toEqual([
      "Move to top",
      "Move to bottom",
    ]);
  });
});

describe("sprints the page does not know (WS-148 section 4, test 7)", () => {
  const s8 = sprint(8, "planned", "2027-02-01", "2027-02-14");
  const started = { ...s5, state: "active" as const };
  const u1 = inBacklog(11, s8);
  const u2 = inBacklog(12, started);
  const u3 = inBacklog(13, s8);
  const mixed = [u1, b4, u2, b2, u3];
  const known = [s6];

  it("have sections of their own, between the planned ones and the unscheduled one", () => {
    const sections = groupSections(mixed, known);
    expect(Object.keys(sections)).toEqual([s6.id, s8.id, s5.id, UNSCHEDULED]);
    expect(sections[s8.id]?.map((item) => item.key)).toEqual(["OPA-11", "OPA-13"]);
    expect(sections[s5.id]?.map((item) => item.key)).toEqual(["OPA-12"]);
    expect(sections[s6.id]?.map((item) => item.key)).toEqual(["OPA-4"]);
    expect(sections[UNSCHEDULED]?.map((item) => item.key)).toEqual(["OPA-2"]);
  });

  it("are listed with the name their tasks carry, in the order of their first tasks", () => {
    expect(unknownSprintsOf(mixed, known)).toEqual([
      { id: s8.id, name: "Sprint 8" },
      { id: s5.id, name: "Sprint 5" },
    ]);
    expect(unknownSprintsOf(ranking, planned)).toEqual([]);
  });

  it("let no move out of them, within them or into them", () => {
    expect(sectionMove(mixed, known, u1.id, UNSCHEDULED, 0)).toBeNull();
    expect(sectionMove(mixed, known, u1.id, s6.id, 0)).toBeNull();
    expect(sectionMove(mixed, known, u1.id, s8.id, 1)).toBeNull();
    expect(sectionMove(mixed, known, b2.id, s8.id, 0)).toBeNull();
    // The others still move.
    expect(sectionMove(mixed, known, b2.id, s6.id, 1)?.request).toEqual({
      columnId: null,
      sprintId: s6.id,
      afterTaskId: b4.id,
      version: b2.version,
    });
  });

  it("are in no menu, and their tasks have none", () => {
    const sections = groupSections(mixed, known);
    expect(rowMoves(sections, known, u1.id, true)).toEqual([]);
    expect(rowMoves(sections, known, b2.id, true).map((move) => move.label)).toEqual([
      "Move to top",
      "Move to bottom",
      "Sprint 6",
      "Active sprint",
    ]);
  });
});

// WS-188 test 2: the menu, the section names and the positions in the reader's language.
// The stored sprint names stay; the order of the moves does not change.
describe("sections in the interface language (WS-188)", () => {
  const t = translatorFor("pt-PT");
  const sections = groupSections(ranking, planned);

  it("names a row's moves in Portuguese, in the same order, with the stored names", () => {
    const english = rowMoves(sections, planned, b1.id, true);
    const portuguese = rowMoves(sections, planned, b1.id, true, t);

    expect(portuguese.map((move) => move.label)).toEqual([
      "Mover para o topo",
      "Mover para o fim",
      "Sprint 6",
      "Backlog",
      "Sprint ativo",
    ]);
    expect(portuguese.map((move) => move.sectionId)).toEqual(
      english.map((move) => move.sectionId),
    );
  });

  it("says where a task is in Portuguese, and English without a translator", () => {
    expect(positionText(sections, planned, b3.id, undefined, t)).toBe(
      "Sprint 5, posição 2 de 2",
    );
    expect(positionText(sections, planned, b5.id, undefined, t)).toBe("Backlog, posição 2 de 2");
    expect(positionText(sections, planned, b3.id)).toBe("Sprint 5, position 2 of 2");
    expect(sectionName("unknown-id", planned, t)).toBe("um sprint");
  });

  it("refuses a sub-task's move in Portuguese", () => {
    expect(dropRefusal(sub, s5.id, UNSCHEDULED, t)).toBe(
      "Uma subtarefa fica no sprint da tarefa-mãe.",
    );
  });
});
