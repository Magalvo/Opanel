// The backlog's live sync (WS-163): a stub until the module is written.
import type {
  LivePage,
  LivePort,
  LiveSnapshot,
  LiveSync,
} from "@/components/live-sync/live-sync";
import type { Column } from "@/lib/schemas/columns";
import type { MoveTaskRequest, Task, TaskSummary } from "@/lib/schemas/tasks";

type Rows = readonly TaskSummary[];

export interface BacklogPort extends LivePort {
  columns(): Promise<Column[]>;
  backlog(): Promise<TaskSummary[]>;
}

export interface BacklogSnapshot extends LiveSnapshot {
  readonly columns: Column[];
  readonly tasks: Rows;
  readonly sending: string | null;
}

export interface BacklogSync extends LiveSync<BacklogSnapshot> {
  added: (task: Task) => void;
  drop: (taskId: string, index: number) => Promise<void>;
  place: (taskId: string, after: Rows, request: MoveTaskRequest) => Promise<void>;
  moveToBoard: (taskId: string) => Promise<boolean>;
}

export function createBacklogSync(_: { port: BacklogPort } & LivePage): BacklogSync {
  throw new Error("not written yet");
}
