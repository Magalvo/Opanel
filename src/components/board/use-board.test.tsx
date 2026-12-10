import { act, render, renderHook, screen, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { calls, installFetch, on } from "@/components/fake-api";
import { ProjectEventsProvider } from "@/components/projects/project-events";
import { FakeSource } from "@/hooks/fake-event-source";
import type { ProjectEvent } from "@/lib/schemas/events";

import {
  COLUMNS,
  doing,
  done,
  full,
  json,
  onBoardTasks,
  opa,
  page,
  PROJECT_ID,
  task,
  todo,
} from "./test-data";
import { useBoard } from "./use-board";

const t1 = task(1, todo.id);
const t2 = task(2, todo.id, { version: 4 });
const t3 = task(3, doing.id);

function keys(board: Readonly<Record<string, readonly { key: string }[]>>, columnId: string) {
  return (board[columnId] ?? []).map((item) => item.key);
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
  const hook = renderHook(() => useBoard({ projectKey: "OPA", announce, onArchived, fallbackMs }), {
    wrapper: Provider,
  });
  return { ...hook, announce, onArchived };
}

/** Mounts the board, opens its events stream and waits for the first load. */
async function renderBoard() {
  const mounted = mount();
  act(() => {
    FakeSource.latest().open();
  });
  await waitFor(() => {
    expect(mounted.result.current.phase).toBe("ready");
  });
  return mounted;
}

function loads(): number {
  return calls("GET").filter(([url]) => url === "/api/v1/projects/OPA/columns").length;
}

function event(type: ProjectEvent["type"], entityId: string, version: number | null) {
  const entity = type.split(".")[0];
  return {
    id: crypto.randomUUID(),
    type,
    projectId: PROJECT_ID,
    entity,
    entityId: type === "project.changed" ? PROJECT_ID : entityId,
    version,
    actorAccountId: "55555555-5555-4555-8555-555555555555",
    at: "2026-11-18T10:00:00.000Z",
    ...(type === "comment.created" ? { taskId: t1.id } : {}),
  };
}

function send(type: ProjectEvent["type"], entityId: string, version: number | null) {
  act(() => {
    FakeSource.latest().send(type, event(type, entityId, version));
  });
}

beforeEach(() => {
  installFetch();
  FakeSource.all = [];
  vi.stubGlobal("EventSource", FakeSource);
  on(COLUMNS, page([todo, doing, done]));
  onBoardTasks([t1, t2, t3]);
});

describe("useBoard: changes made in the task detail (WS-038 section 4)", () => {
  function dispatch(name: string, detail: unknown) {
    act(() => {
      window.dispatchEvent(new CustomEvent(name, { detail }));
    });
  }

  it("ignores unknown tasks and malformed events", async () => {
    const { result } = await renderBoard();
    const before = result.current.board;

    dispatch("opanel:task-changed", full(task(9, todo.id)));
    dispatch("opanel:task-changed", { nonsense: true });
    dispatch("opanel:task-deleted", { id: "not a uuid" });

    expect(result.current.board).toEqual(before);
  });

  it("hands a task-page change and delete to the module", async () => {
    const { result } = await renderBoard();

    dispatch("opanel:task-changed", full({ ...t2, title: "Renamed", version: 5 }));
    dispatch("opanel:task-deleted", { id: t1.id });

    expect(keys(result.current.board, todo.id)).toEqual(["OPA-2"]);
    expect(result.current.board[todo.id]?.[0]).toMatchObject({ title: "Renamed", version: 5 });
  });
});

describe("useBoard: the first load waits for the events stream (WS-048 section 3)", () => {
  it("loads at once when the page's stream is already open (WS-049 section 2)", async () => {
    function Probe() {
      const { phase } = useBoard({ projectKey: "OPA", announce: vi.fn(), onArchived: vi.fn() });
      return <p>{phase}</p>;
    }
    function Page({ shown }: { shown: boolean }) {
      return <Provider>{shown && <Probe />}</Provider>;
    }
    const { rerender } = render(<Page shown={false} />);
    act(() => {
      FakeSource.latest().open();
    });

    rerender(<Page shown />);

    expect(await screen.findByText("ready")).toBeInTheDocument();
    expect(loads()).toBe(1);
    expect(FakeSource.all).toHaveLength(1);
  });

  it("opens the project's stream and loads only once it is open", async () => {
    const { result } = mount();

    expect(FakeSource.latest().url).toBe(`/api/v1/projects/${PROJECT_ID}/events`);
    expect(loads()).toBe(0);
    expect(result.current.phase).toBe("loading");

    act(() => {
      FakeSource.latest().open();
    });
    await waitFor(() => {
      expect(result.current.phase).toBe("ready");
    });
    expect(loads()).toBe(1);
  });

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

  it("reloads the whole board after a reconnect", async () => {
    await renderBoard();

    act(() => {
      FakeSource.latest().drop();
      FakeSource.latest().open();
    });

    await waitFor(() => {
      expect(loads()).toBe(2);
    });
  });

  it("reports the stream's status", async () => {
    const { result } = await renderBoard();
    expect(result.current.live).toBe("live");

    act(() => {
      FakeSource.latest().refuse();
    });

    expect(result.current.live).toBe("paused");
  });
});

describe("useBoard: the module's commands and snapshots (WS-162)", () => {
  it("forwards a drop, a hold, an added task and a reload to the module, and shows its snapshot", async () => {
    on(`POST /api/v1/tasks/${t2.id}/move`, json(full(t2, { columnId: doing.id, version: 5 })));
    const { result } = await renderBoard();

    act(() => {
      result.current.added(full(task(4, todo.id)));
    });
    expect(keys(result.current.board, todo.id)).toEqual(["OPA-1", "OPA-2", "OPA-4"]);

    await act(() => result.current.drop(t2.id, doing.id, 0));
    expect(keys(result.current.board, doing.id)).toEqual(["OPA-2", "OPA-3"]);
    expect(result.current.moving).toBe(false);

    act(() => {
      result.current.hold(true);
    });
    send("task.deleted", t1.id, 2);
    expect(keys(result.current.board, todo.id)).toEqual(["OPA-1", "OPA-4"]);
    act(() => {
      result.current.hold(false);
    });
    expect(keys(result.current.board, todo.id)).toEqual(["OPA-4"]);

    await act(() => result.current.reload());
    expect(loads()).toBe(2);
    expect(result.current.phase).toBe("ready");
  });
});
