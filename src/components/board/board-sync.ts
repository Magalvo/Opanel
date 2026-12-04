// The board's live sync (WT-18, WS-162): its state and every rule of doc 0002 section 9, with
// no React. It takes commands and publishes snapshots; `useBoard` is its adapter.
import type { Column } from "@/lib/schemas/columns";
import type { ProjectEvent } from "@/lib/schemas/events";
import type { Label } from "@/lib/schemas/labels";
import type { MoveTaskRequest, Task, TaskSummary } from "@/lib/schemas/tasks";

import type { Board } from "./moves";

export type BoardPhase = "loading" | "error" | "ready";

/** The six calls the board makes to the API (WT-18 decision 3). */
export interface BoardPort {
  columns(): Promise<Column[]>;
  allTasks(): Promise<TaskSummary[]>;
  columnTasks(columnId: string): Promise<TaskSummary[]>;
  /** The full task; a failure is thrown as its `ApiFailure`, `404` when it is gone. */
  task(taskId: string): Promise<Task>;
  labels(): Promise<Label[]>;
  move(taskId: string, request: MoveTaskRequest): Promise<Task>;
}

/** What the board's page shows. */
export interface BoardSnapshot {
  readonly phase: BoardPhase;
  readonly reloading: boolean;
  readonly columns: Column[];
  readonly board: Board;
  readonly moving: boolean;
}

export interface BoardSync {
  getSnapshot(): BoardSnapshot;
  subscribe(listener: () => void): () => void;
  opened(): void;
  fallback(): void;
  reconnected(): void;
  event(event: ProjectEvent): void;
  hold(on: boolean): void;
  drop(taskId: string, columnId: string, index: number): Promise<void>;
  added(task: Task): void;
  taskChanged(task: Task): void;
  taskDeleted(taskId: string): void;
  reload(): Promise<void>;
  attach(): void;
  detach(): void;
}

export function createBoardSync(_options: {
  port: BoardPort;
  announce: (message: string) => void;
  onArchived: () => void;
}): BoardSync {
  throw new Error("Not built yet (WS-162).");
}
