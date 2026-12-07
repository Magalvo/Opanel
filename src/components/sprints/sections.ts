// The backlog of a project with sprints (WS-144 sections 4 and 5): its one ranking grouped
// into a section per planned sprint and one of unscheduled tasks, and the move a drop or a
// menu makes between them. The sections are held as a board whose columns are sections, so
// the board's drop, anchor and collision rules apply as they are. No React here.
import {
  applyDrop,
  type Board,
  columnDroppableId,
  moveRequest,
  type Place,
  placeOf,
  targetOf,
} from "@/components/board/moves";
import { type T, translatorFor } from "@/lib/i18n";
import type { Sprint } from "@/lib/schemas/sprints";
import type { MoveTaskRequest, TaskSummary } from "@/lib/schemas/tasks";

import { SUBTASK_STAYS } from "./messages";

// The sentences below are in `t`'s language, English without it (WI-188), as the board's
// menu moves are (WS-182).
const english = translatorFor("en");

/** The section of the unscheduled tasks; never a sprint's uuid. */
export const UNSCHEDULED = "unscheduled";

/** Each section's tasks in backlog order, keyed by sprint id or `UNSCHEDULED`, in order. */
export type Sections = Board;

/** The drop-target id of a section itself, as a column's is on the board. */
export const sectionDroppableId = columnDroppableId;

function byStart(a: Sprint, b: Sprint): number {
  if (a.startDate !== b.startDate) return a.startDate < b.startDate ? -1 : 1;
  return a.createdAt < b.createdAt ? -1 : a.createdAt > b.createdAt ? 1 : 0;
}

/** The planned sprints, by start date. */
export function plannedSprintsOf(sprints: readonly Sprint[]): Sprint[] {
  return sprints.filter((item) => item.state === "planned").sort(byStart);
}

/** The active sprint, or `null`. */
export function activeSprintOf(sprints: readonly Sprint[]): Sprint | null {
  return sprints.find((item) => item.state === "active") ?? null;
}

/** The section a backlog task is in: its sprint's, known or not, else the unscheduled one. */
export function sectionOf(task: TaskSummary): string {
  return task.sprint?.id ?? UNSCHEDULED;
}

/** Whether tasks may move out of, within and into a section: not one of an unknown sprint. */
function isKnown(sectionId: string, planned: readonly Sprint[]): boolean {
  return sectionId === UNSCHEDULED || planned.some((item) => item.id === sectionId);
}

/**
 * The sprints of the tasks that are not among the planned ones the page knows (WS-148
 * section 4), with the name the tasks carry, in the order of their first tasks.
 */
export function unknownSprintsOf(
  tasks: readonly TaskSummary[],
  planned: readonly Sprint[],
): { id: string; name: string }[] {
  const unknown = new Map<string, { id: string; name: string }>();
  for (const { sprint } of tasks) {
    if (sprint === null || isKnown(sprint.id, planned) || unknown.has(sprint.id)) continue;
    unknown.set(sprint.id, { id: sprint.id, name: sprint.name });
  }
  return [...unknown.values()];
}

/**
 * The ranking grouped into sections: the planned sprints in order, those the page does not
 * know, then the unscheduled.
 */
export function groupSections(tasks: readonly TaskSummary[], planned: readonly Sprint[]): Sections {
  const sections: Record<string, TaskSummary[]> = {};
  for (const item of planned) sections[item.id] = [];
  for (const item of unknownSprintsOf(tasks, planned)) sections[item.id] = [];
  sections[UNSCHEDULED] = [];
  for (const task of tasks) sections[sectionOf(task)]?.push(task);
  return sections;
}

/** A section's name, as a menu and an announcement say it. */
export function sectionName(
  sectionId: string,
  planned: readonly Sprint[],
  t: T = english,
): string {
  if (sectionId === UNSCHEDULED) return t("backlog.heading");
  return planned.find((item) => item.id === sectionId)?.name ?? t("sprints.aSprint");
}

/** The place a drop target stands for: a row's own place, or the end of a section. */
export function sectionTarget(sections: Sections, overId: string): Place | null {
  return targetOf(sections, overId);
}

/** The sections after moving a task to `index` of a section, with its sprint set to it. */
export function dropInSection(
  sections: Sections,
  planned: readonly Sprint[],
  taskId: string,
  sectionId: string,
  index: number,
): Sections {
  const after = applyDrop(sections, taskId, sectionId, index);
  if (after === sections) return sections;
  const sprint = sprintRefOf(sectionId, planned);
  return {
    ...after,
    [sectionId]: (after[sectionId] ?? []).map((item) =>
      item.id === taskId ? { ...item, columnId: null, sprint } : item,
    ),
  };
}

function sprintRefOf(sectionId: string, planned: readonly Sprint[]): TaskSummary["sprint"] {
  const found = planned.find((item) => item.id === sectionId);
  return found === undefined ? null : { id: found.id, name: found.name, state: found.state };
}

/**
 * "Sprint 4, position 2 of 5": where a task is, or where it would be at `to`.
 */
export function positionText(
  sections: Sections,
  planned: readonly Sprint[],
  taskId: string,
  to?: Place | null,
  t: T = english,
): string {
  const shown =
    to === undefined || to === null
      ? sections
      : dropInSection(sections, planned, taskId, to.columnId, to.index);
  const place = placeOf(shown, taskId);
  if (place === null) return "";
  const total = shown[place.columnId]?.length ?? 0;
  return t("sprints.drag.place", {
    section: sectionName(place.columnId, planned, t),
    index: place.index + 1,
    total,
  });
}

/**
 * A move of a task to `index` of a section (WS-141 section 5): the ranking as it is once
 * moved, and the one request that makes it, `columnId: null` with the section's sprint
 * (`null` for the unscheduled one) and the task next to it as the anchor. `null` when the
 * task stays where it is or is unknown, and when its section or the target's is of a sprint
 * the page does not know (WS-148 section 4).
 */
export function sectionMove(
  tasks: readonly TaskSummary[],
  planned: readonly Sprint[],
  taskId: string,
  sectionId: string,
  index: number,
): { after: TaskSummary[]; request: MoveTaskRequest } | null {
  const before = groupSections(tasks, planned);
  const from = placeOf(before, taskId);
  if (from === null || !isKnown(from.columnId, planned) || !isKnown(sectionId, planned)) {
    return null;
  }
  const moved = dropInSection(before, planned, taskId, sectionId, index);
  const anchors = moveRequest(before, moved, taskId);
  const task = moved[sectionId]?.find((item) => item.id === taskId);
  if (anchors === null || task === undefined) return null;

  const { columnId: _section, ...anchor } = anchors;
  const request: MoveTaskRequest = {
    columnId: null,
    sprintId: sectionId === UNSCHEDULED ? null : sectionId,
    ...anchor,
  };
  // In the one ranking: right after the task above, right before the task below, or at the
  // end of the backlog when the section was empty, as the API places it.
  const rest = tasks.filter((item) => item.id !== taskId);
  const at =
    anchor.afterTaskId !== undefined
      ? rest.findIndex((item) => item.id === anchor.afterTaskId) + 1
      : anchor.beforeTaskId !== undefined
        ? rest.findIndex((item) => item.id === anchor.beforeTaskId)
        : rest.length;
  rest.splice(at, 0, task);
  return { after: rest, request };
}

/**
 * Why a drop is refused before any request (section 5): a sub-task's sprint is its
 * parent's, so it moves only within its section. `null` when the drop may be sent.
 */
export function dropRefusal(
  task: TaskSummary,
  from: string,
  to: string,
  t: T = english,
): string | null {
  return task.parent !== null && from !== to ? t(SUBTASK_STAYS) : null;
}

/** One item of a row's "Move to" menu: a place in a section, or the active sprint (`null`). */
export interface RowMove {
  label: string;
  sectionId: string | null;
  index: number;
  disabled: boolean;
}

/**
 * A row's "Move to" menu (section 5): the top and bottom of its section, then each other
 * planned sprint's end, the end of the backlog, and the active sprint while one is active.
 * A sub-task only moves within its section, and a task of an unknown sprint nowhere.
 */
export function rowMoves(
  sections: Sections,
  planned: readonly Sprint[],
  taskId: string,
  hasActive: boolean,
  t: T = english,
): RowMove[] {
  const from = placeOf(sections, taskId);
  if (from === null) return [];
  const { columnId: sectionId, index } = from;
  if (!isKnown(sectionId, planned)) return [];
  const last = (sections[sectionId]?.length ?? 1) - 1;
  const within: RowMove[] = [
    { label: t("board.menu.top"), sectionId, index: 0, disabled: index === 0 },
    { label: t("board.menu.bottom"), sectionId, index: last, disabled: index === last },
  ];
  const task = sections[sectionId]?.[index];
  if (task?.parent !== null) return within;
  const others: RowMove[] = Object.keys(sections)
    .filter((id) => id !== sectionId && isKnown(id, planned))
    .map((id) => ({
      label: sectionName(id, planned, t),
      sectionId: id,
      index: sections[id]?.length ?? 0,
      disabled: false,
    }));
  const active: RowMove[] = hasActive
    ? [{ label: t("sprints.activeMove"), sectionId: null, index: 0, disabled: false }]
    : [];
  return [...within, ...others, ...active];
}
