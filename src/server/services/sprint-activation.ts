import type { SprintState } from "@/lib/schemas/sprints";

// Where each family of tasks goes when sprints are turned on (WT-10 decision 6, WS-145
// section 2). Pure: `startFirstSprint` reads the tasks and writes what this answers.

/** A live task as the activation reads it. */
export interface ActivationTask {
  id: string;
  parentId: string | null;
  columnId: string | null;
  sprintId: string | null;
  sprintState: SprintState | null;
}

/**
 * Where a family goes: it stays (it is a completed sprint's record), joins "Sprint 1", or
 * goes to the backlog, in its head's planned sprint or unscheduled.
 */
export type ActivationPlace =
  { kind: "record" } | { kind: "first-sprint" } | { kind: "backlog"; sprintId: string | null };

/** A live task with no parent, then its live sub-tasks, and where they all go. */
export interface ActivationFamily<T extends ActivationTask> {
  members: T[];
  place: ActivationPlace;
}

function placeOf(head: ActivationTask, members: readonly ActivationTask[]): ActivationPlace {
  const recorded = members.every(
    (task) =>
      task.columnId !== null && task.sprintState === "completed" && task.sprintId === head.sprintId,
  );
  if (recorded) return { kind: "record" };
  if (members.some((task) => task.columnId !== null)) return { kind: "first-sprint" };
  return { kind: "backlog", sprintId: head.sprintState === "planned" ? head.sprintId : null };
}

/**
 * The project's families, in their heads' order, each head before its sub-tasks, and where
 * each goes. The tasks are given in board order, then backlog order.
 */
export function activationPlan<T extends ActivationTask>(
  tasks: readonly T[],
): ActivationFamily<T>[] {
  const families = new Map<string, T[]>();
  for (const task of tasks) {
    if (task.parentId === null) families.set(task.id, [task]);
  }
  for (const task of tasks) {
    if (task.parentId !== null) families.get(task.parentId)?.push(task);
  }
  return [...families.values()].flatMap((members) => {
    const [head] = members;
    return head ? [{ members, place: placeOf(head, members) }] : [];
  });
}
