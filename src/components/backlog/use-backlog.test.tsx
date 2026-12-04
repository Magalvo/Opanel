// The backlog's hook at `renderHook` (WS-163): only its wiring to the module, the stream, the
// task page and the timers. The policy cases are the module's (`backlog-sync.test.ts`).
import { act, renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import {
  COLUMNS,
  doing,
  done,
  full,
  json,
  opa,
  page,
  task,
  todo,
} from "@/components/board/test-data";
import { calls, installFetch, on } from "@/components/fake-api";
import { ProjectEventsProvider } from "@/components/projects/project-events";
import { FakeSource } from "@/hooks/fake-event-source";
import type { TaskSummary } from "@/lib/schemas/tasks";

import { useBacklog } from "./use-backlog";

const BACKLOG = "GET /api/v1/projects/OPA/backlog?limit=100";
const BACKLOG_URL = "/api/v1/projects/OPA/backlog?limit=100";

function inBacklog(number: number, extra: Partial<TaskSummary> = {}): TaskSummary {
  return task(number, "", { columnId: null, ...extra });
}

const t1 = inBacklog(1);
const t2 = inBacklog(2, { version: 4 });
const t3 = inBacklog(3);

function keys(tasks: readonly { key: string }[]) {
  return tasks.map((item) => item.key);
}

function Provider({ children }: { children: ReactNode }) {
  return (
    <ProjectEventsProvider project={opa} setProject={vi.fn()}>
      {children}
    </ProjectEventsProvider>
  );
}

function mount(fallbackMs = 60_000) {
  const announce = vi.fn<(message: string) => void>();
  const onArchived = vi.fn<() => void>();
  const hook = renderHook(
    () => useBacklog({ projectKey: "OPA", announce, onArchived, fallbackMs }),
    { wrapper: Provider },
  );
  return { ...hook, announce, onArchived };
}

/** Mounts the backlog, opens its events stream and waits for the first load. */
async function renderBacklog() {
  const mounted = mount();
  act(() => {
    FakeSource.latest().open();
  });
  await waitFor(() => {
    expect(mounted.result.current.phase).toBe("ready");
  });
  return mounted;
}

/** How many times the backlog's first page was read. */
function loads(): number {
  return calls("GET").filter(([url]) => url === BACKLOG_URL).length;
}

beforeEach(() => {
  installFetch();
  FakeSource.all = [];
  vi.stubGlobal("EventSource", FakeSource);
  on(COLUMNS, page([todo, doing, done]));
  on(BACKLOG, page([t1, t2, t3]));
});

describe("useBacklog: loading", () => {
  it("loads anyway when the stream has not opened in time, and reloads when it opens", async () => {
    const { result } = mount(10);
    await waitFor(() => {
      expect(result.current.phase).toBe("ready");
    });
    expect(loads()).toBe(1);

    act(() => {
      FakeSource.latest().open();
    });

    await waitFor(() => {
      expect(loads()).toBe(2);
    });
  });

  it("reloads after a reconnect", async () => {
    await renderBacklog();

    act(() => {
      FakeSource.latest().drop();
      FakeSource.latest().open();
    });

    await waitFor(() => {
      expect(loads()).toBe(2);
    });
  });
});

describe("useBacklog: the module's commands and snapshots (WS-163)", () => {
  it("forwards a drop, a hold, an added task, a move to the board and a reload to the module, and shows its snapshot", async () => {
    on(`POST /api/v1/tasks/${t3.id}/move`, json(full({ ...t3, version: 2 })));
    on(`POST /api/v1/tasks/${t2.id}/move`, json(full({ ...t2, columnId: todo.id, version: 5 })));
    const { result, announce } = await renderBacklog();

    act(() => {
      result.current.added(full(inBacklog(4)));
    });
    expect(keys(result.current.tasks)).toEqual(["OPA-1", "OPA-2", "OPA-3", "OPA-4"]);

    await act(() => result.current.drop(t3.id, 0));
    expect(keys(result.current.tasks)).toEqual(["OPA-3", "OPA-1", "OPA-2", "OPA-4"]);
    expect(result.current.moving).toBe(false);

    await act(() => result.current.moveToBoard(t2.id));
    expect(keys(result.current.tasks)).toEqual(["OPA-3", "OPA-1", "OPA-4"]);
    expect(announce).toHaveBeenCalledWith("OPA-2 was moved to To do.");

    act(() => {
      result.current.hold(true);
    });
    act(() => {
      FakeSource.latest().send("task.deleted", {
        id: crypto.randomUUID(),
        type: "task.deleted",
        projectId: opa.id,
        entity: "task",
        entityId: t1.id,
        version: 2,
        actorAccountId: "55555555-5555-4555-8555-555555555555",
        at: "2026-11-23T10:00:00.000Z",
      });
    });
    expect(keys(result.current.tasks)).toEqual(["OPA-3", "OPA-1", "OPA-4"]);
    act(() => {
      result.current.hold(false);
    });
    expect(keys(result.current.tasks)).toEqual(["OPA-3", "OPA-4"]);

    await act(() => result.current.reload());
    expect(loads()).toBe(2);
    expect(result.current.phase).toBe("ready");
  });

  it("hands a task-page change and delete to the module", async () => {
    const { result } = await renderBacklog();

    act(() => {
      window.dispatchEvent(
        new CustomEvent("opanel:task-changed", {
          detail: full({ ...t2, title: "Renamed", version: 5 }),
        }),
      );
      window.dispatchEvent(new CustomEvent("opanel:task-deleted", { detail: { id: t1.id } }));
    });

    expect(keys(result.current.tasks)).toEqual(["OPA-2", "OPA-3"]);
    expect(result.current.tasks[0]).toMatchObject({ title: "Renamed", version: 5 });
  });
});
