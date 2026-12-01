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

/** A live task with no parent (the head), then its live sub-tasks, and where they all go. */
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
 * each goes. The tasks are given in board order, then backlog order. A task nested under a
 * sub-task, which a restore in a project without sprints could leave before WI-147, is in
 * its head's family too.
 */
export function activationPlan<T extends ActivationTask>(
  tasks: readonly T[],
): ActivationFamily<T>[] {
  const subtasks = new Map<string, T[]>();
  for (const task of tasks) {
    if (task.parentId === null) continue;
    const siblings = subtasks.get(task.parentId);
    if (siblings) siblings.push(task);
    else subtasks.set(task.parentId, [task]);
  }
  const place = new Map(tasks.map((task, index) => [task.id, index]));
  const under = (task: T): T[] =>
    (subtasks.get(task.id) ?? []).flatMap((subtask) => [subtask, ...under(subtask)]);
  return tasks
    .filter((task) => task.parentId === null)
    .map((head) => {
      const rest = under(head).sort((a, b) => (place.get(a.id) ?? 0) - (place.get(b.id) ?? 0));
      const members = [head, ...rest];
      return { members, place: placeOf(head, members) };
    });
}
