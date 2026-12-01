import { act, render, renderHook } from "@testing-library/react";
import { type ReactNode, useEffect } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { json, opa, page, PROJECT, PROJECT_ID } from "@/components/board/test-data";
import { calls, hold as holdRequest, installFetch, on, problem } from "@/components/fake-api";
import { ProjectEventsProvider } from "@/components/projects/project-events";
import { FakeSource } from "@/hooks/fake-event-source";
import type { ProjectEvent } from "@/lib/schemas/events";
import type { Sprint } from "@/lib/schemas/sprints";

import { NO_PROGRESS, OPEN_SPRINTS, sprint, sprintChanged } from "./test-data";
import { useOpenSprints } from "./use-open-sprints";

// WS-148 tests 1 to 6, and the owner's answers of 2026-12-01 (its deviations), on fake timers.

const s4 = sprint(4, "active", "2026-12-01", "2026-12-14", { version: 3 });
const s5 = sprint(5, "planned", "2026-12-15", "2026-12-28", { version: 2 });
const s6 = sprint(6, "planned", "2026-12-29", "2027-01-11");
const s7 = sprint(7, "planned", "2027-01-12", "2027-01-25");
const renamed6 = { ...s6, name: "Theirs", version: 2 };

const TASK_EVENTS = [
  "task.created",
  "task.updated",
  "task.moved",
  "task.deleted",
  "task.restored",
] as const;

async function pass(ms: number) {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(ms);
  });
}

function Provider({ children }: { children: ReactNode }) {
  return (
    <ProjectEventsProvider project={opa} setProject={vi.fn()}>
      {children}
    </ProjectEventsProvider>
  );
}

function mount(enabled = true, fallbackMs?: number) {
  const onActiveChanged = vi.fn<() => void>();
  const hook = renderHook(
    (props: { enabled: boolean }) =>
      useOpenSprints({
        projectKey: "OPA",
        enabled: props.enabled,
        onActiveChanged,
        ...(fallbackMs === undefined ? {} : { fallbackMs }),
      }),
    { wrapper: Provider, initialProps: { enabled } },
  );
  return { ...hook, onActiveChanged };
}

async function open() {
  act(() => {
    FakeSource.latest().open();
  });
  await pass(0);
}

/** Mounted with its stream open, read once, and more than a second ago. */
async function mounted() {
  const hook = mount();
  await open();
  await pass(2_000);
  return hook;
}

function reads(): number {
  return calls("GET").filter(([url]) => `GET ${url}` === OPEN_SPRINTS).length;
}

function answer(...sprints: Sprint[]) {
  on(OPEN_SPRINTS, page(sprints));
}

/** Sends an event and nothing else: the timers do not move. */
function send(type: ProjectEvent["type"]) {
  act(() => {
    FakeSource.latest().send(type, {
      ...sprintChanged(type === "project.changed" ? PROJECT_ID : s5.id, 9),
      type,
      entity: type.split(".")[0],
      ...(type === "comment.created" ? { taskId: s5.id, version: null } : {}),
    });
  });
}

/** Holds the next read; the function it returns answers it. */
function holdRead() {
  const release = holdRequest(OPEN_SPRINTS);
  return async (response: () => Response) => {
    const released = release(response);
    await pass(0);
    await released;
    await pass(0);
  };
}

function names(hook: ReturnType<typeof mount>) {
  return hook.result.current.sprints.map((item) => item.name);
}

beforeEach(() => {
  installFetch();
  FakeSource.all = [];
  vi.useFakeTimers({ toFake: ["Date", "setTimeout", "clearTimeout"] });
  on(PROJECT, json(opa));
  answer(s4, s5, s6);
});

afterEach(() => {
  vi.useRealTimers();
});

describe("useOpenSprints: the first read (WS-148 section 2, test 1)", () => {
  it("waits for the stream to open", async () => {
    const hook = mount();
    await pass(2_900);
    expect(reads()).toBe(0);
    expect(hook.result.current.phase).toBe("loading");

    await open();

    expect(reads()).toBe(1);
    expect(hook.result.current.phase).toBe("ready");
    expect(hook.result.current.active?.id).toBe(s4.id);
  });

  it("is made after the fallback time without it, once", async () => {
    const hook = mount(true, 5_000);
    await pass(4_999);
    expect(reads()).toBe(0);
    await pass(1);
    expect(reads()).toBe(1);
    expect(hook.result.current.phase).toBe("ready");
    await pass(60_000);
    expect(reads()).toBe(1);
  });

  it("shows a change made between the fallback read and the first open", async () => {
    const hook = mount();
    await pass(3_000);
    expect(hook.result.current.active?.id).toBe(s4.id);
    answer({ ...s5, state: "active", version: 3 }, s6);

    await open();

    expect(hook.result.current.active?.id).toBe(s5.id);
    expect(hook.onActiveChanged).toHaveBeenCalledOnce();
  });

  it("reads again at every later open", async () => {
    const hook = await mounted();
    answer(s4, s5, renamed6);
    act(() => {
      FakeSource.latest().drop();
    });
    await open();

    expect(reads()).toBe(2);
    expect(names(hook)).toContain("Theirs");
  });
});

describe("useOpenSprints: what asks for a read (WS-148 section 2, test 2)", () => {
  it.each(TASK_EVENTS)("reads after %s", async (type) => {
    await mounted();
    send(type);
    await pass(0);
    expect(reads()).toBe(2);
  });

  it("reads after column.changed, whose category may change what is done (deviation 2)", async () => {
    await mounted();
    send("column.changed");
    await pass(0);
    expect(reads()).toBe(2);
    for (let index = 0; index < 50; index++) send("column.changed");
    await pass(999);
    expect(reads()).toBe(2);
    await pass(1);
    expect(reads()).toBe(3);
  });

  it.each(["comment.created", "epic.changed", "label.changed", "project.changed"] as const)(
    "does not read after %s",
    async (type) => {
      await mounted();
      send(type);
      await pass(5_000);
      expect(reads()).toBe(1);
    },
  );

  it.each(["before", "after"] as const)(
    "reads at most twice for 200 events at once, the sprint's own %s them",
    async (when) => {
      await mounted();
      if (when === "before") send("sprint.changed");
      for (let index = 0; index < 200; index++) send("task.moved");
      if (when === "after") send("sprint.changed");
      await pass(5_000);
      expect([2, 3]).toContain(reads());
    },
  );

  it("makes no read without an event", async () => {
    await mounted();
    await pass(60_000);
    expect(reads()).toBe(1);
  });

  it("reads at once on sprint.changed, also within a second of another read", async () => {
    await mounted();
    send("sprint.changed");
    await pass(0);
    send("sprint.changed");
    await pass(0);
    expect(reads()).toBe(3);
  });

  it("under a minute of steady moves and slow reads, reads at most once a second and shows each answer", async () => {
    const hook = await mounted();
    const starts: number[] = [];
    const shown = new Set<number>();
    on(OPEN_SPRINTS, () => {
      starts.push(Date.now());
      const body = {
        items: [{ ...s4, progress: { ...NO_PROGRESS, totalTasks: starts.length } }],
        nextCursor: null,
      };
      return Object.assign(Response.json(body), {
        json: () =>
          new Promise((resolve) => {
            setTimeout(() => {
              resolve(body);
            }, 700);
          }),
      });
    });
    for (let index = 0; index < 600; index++) {
      send("task.moved");
      await pass(100);
      shown.add(hook.result.current.active?.progress.totalTasks ?? 0);
    }
    shown.delete(0);

    // Both ends of the minute may have one.
    expect(starts.length - 1).toBeLessThanOrEqual(60);
    expect(starts.length).toBeGreaterThanOrEqual(50);
    for (const [index, at] of starts.slice(1).entries()) {
      expect(at - (starts[index] ?? 0)).toBeGreaterThanOrEqual(1_000);
    }
    // Every answer is shown as it comes; the last may still be on its way.
    expect(shown.size).toBeGreaterThanOrEqual(starts.length - 1);
  });

  it("with sprints off, never reads", async () => {
    const hook = mount(false);
    await pass(3_000);
    await open();
    send("sprint.changed");
    for (const type of TASK_EVENTS) send(type);
    send("column.changed");
    act(() => {
      FakeSource.latest().drop();
    });
    await open();
    await pass(10_000);
    expect(reads()).toBe(0);
    expect(hook.result.current.phase).toBe("loading");
  });
});

describe("useOpenSprints: turned on and off while open (WS-148 deviation 5)", () => {
  it("drops everything when off, and reads as the first time when on", async () => {
    const hook = await mounted();
    const release = holdRead();
    act(() => {
      hook.result.current.hold(true);
    });
    send("sprint.changed");
    send("task.moved");

    hook.rerender({ enabled: false });
    expect(hook.result.current.phase).toBe("loading");
    expect(hook.result.current.sprints).toEqual([]);
    await release(page([{ ...s5, state: "active", version: 3 }]));
    await pass(10_000);
    expect(reads()).toBe(2);
    expect(hook.result.current.sprints).toEqual([]);

    answer({ ...s5, state: "active", version: 3 }, s6);
    hook.rerender({ enabled: true });
    expect(hook.result.current.phase).toBe("loading");
    await pass(0);
    // Read at once, the stream being open, and shown: the hold went with the rest.
    expect(reads()).toBe(3);
    expect(hook.result.current.active?.id).toBe(s5.id);
    // The board reads itself again when sprints are turned on or off.
    expect(hook.onActiveChanged).not.toHaveBeenCalled();
  });

  it("drops what a drag was holding, and reports nothing for it", async () => {
    const hook = await mounted();
    act(() => {
      hook.result.current.hold(true);
    });
    answer({ ...s5, state: "active", version: 3 }, s6);
    send("sprint.changed");
    await pass(0);
    hook.rerender({ enabled: false });
    act(() => {
      hook.result.current.hold(false);
    });
    expect(hook.result.current.sprints).toEqual([]);
    expect(hook.onActiveChanged).not.toHaveBeenCalled();
  });

  it("reports nothing for a list that ends its drag as it goes away with the sprints", async () => {
    const onActiveChanged = vi.fn<() => void>();
    let hook: ReturnType<typeof useOpenSprints> | null = null;
    function List({ hold }: { hold: (on: boolean) => void }) {
      useEffect(
        () => () => {
          hold(false);
        },
        [hold],
      );
      return null;
    }
    function Page({ enabled }: { enabled: boolean }) {
      const sprints = useOpenSprints({ projectKey: "OPA", enabled, onActiveChanged });
      useEffect(() => {
        hook = sprints;
      });
      return enabled ? <List hold={sprints.hold} /> : null;
    }
    const view = render(<Page enabled />, { wrapper: Provider });
    await open();
    await pass(2_000);
    act(() => {
      hook?.hold(true);
    });
    answer({ ...s5, state: "active", version: 3 }, s6);
    send("sprint.changed");
    await pass(0);

    view.rerender(<Page enabled={false} />);

    expect(hook).toMatchObject({ phase: "loading", sprints: [] });
    expect(onActiveChanged).not.toHaveBeenCalled();
  });

  it("turned on without the stream, waits for the fallback time", async () => {
    const hook = mount(false);
    await pass(10_000);
    hook.rerender({ enabled: true });
    await pass(2_999);
    expect(reads()).toBe(0);
    await pass(1);
    expect(reads()).toBe(1);
  });

  it("asks nothing more once unmounted", async () => {
    const hook = await mounted();
    const release = holdRead();
    send("sprint.changed");
    send("sprint.changed");
    hook.unmount();
    await release(page([s4]));
    await pass(10_000);
    expect(reads()).toBe(2);
  });
});

describe("useOpenSprints: one read at a time (WS-148 section 2, test 3)", () => {
  it("makes one more read for the reasons that arrive during one", async () => {
    const hook = await mounted();
    const release = holdRead();
    send("sprint.changed");
    send("sprint.changed");
    send("sprint.changed");
    expect(reads()).toBe(2);
    answer(s4, s5, renamed6);

    await release(page([s4, s5, s6]));

    expect(reads()).toBe(3);
    expect(names(hook)).toContain("Theirs");
    await pass(10_000);
    expect(reads()).toBe(3);
  });

  it("makes one more for a task event during a read, a second after it began", async () => {
    const hook = await mounted();
    const release = holdRead();
    send("sprint.changed");
    await pass(400);
    send("task.moved");
    answer(s4, s5, renamed6);
    await release(page([s4, s5, s6]));
    await pass(599);
    expect(reads()).toBe(2);
    await pass(1);
    expect(reads()).toBe(3);
    expect(names(hook)).toContain("Theirs");
  });

  it("at the same version shows the progress of the read asked last", async () => {
    const hook = await mounted();
    const at = (doneTasks: number) => ({ ...s4, progress: { ...NO_PROGRESS, doneTasks } });
    const release = holdRead();
    send("sprint.changed");
    send("sprint.changed");
    expect(reads()).toBe(2);
    answer(at(2), s5, s6);
    await release(page([at(1), s5, s6]));
    expect(hook.result.current.active?.progress.doneTasks).toBe(2);
  });
});

describe("useOpenSprints: the page's own changes (WS-148 section 3, tests 4 and 5)", () => {
  it("put during a read: shown at once, and both changes are there at the end", async () => {
    const hook = await mounted();
    const release = holdRead();
    send("sprint.changed");
    const mine = { ...s5, name: "Mine", version: 3 };
    act(() => {
      hook.result.current.put(mine);
    });
    expect(names(hook)).toEqual(["Sprint 4", "Mine", "Sprint 6"]);
    answer(s4, mine, renamed6);

    await release(page([s4, s5, renamed6]));

    expect(names(hook)).toEqual(["Sprint 4", "Mine", "Theirs"]);
    expect(reads()).toBe(3);
  });

  it("put of a new sprint during a read stays until the read after it decides", async () => {
    const hook = await mounted();
    const first = holdRead();
    send("sprint.changed");
    act(() => {
      hook.result.current.put(s7);
    });
    const answered = first(page([s4, s5, s6]));
    const second = holdRead();
    await answered;
    expect(names(hook)).toContain("Sprint 7");
    await second(page([s4, s5, renamed6]));
    expect(names(hook)).toEqual(["Sprint 4", "Sprint 5", "Theirs"]);
  });

  it("remove during a read: both changes are there at the end", async () => {
    const hook = await mounted();
    const release = holdRead();
    send("sprint.changed");
    act(() => {
      hook.result.current.remove(s5.id);
    });
    expect(names(hook)).toEqual(["Sprint 4", "Sprint 6"]);
    answer(s4, renamed6);
    await release(page([s4, s5, renamed6]));
    expect(names(hook)).toEqual(["Sprint 4", "Theirs"]);
    expect(reads()).toBe(3);
  });

  it("an older version replaces nothing, by put", async () => {
    const hook = await mounted();
    answer(s4, { ...s5, name: "Newest", version: 4 }, s6);
    send("sprint.changed");
    await pass(0);
    act(() => {
      hook.result.current.put({ ...s5, name: "Old", version: 3 });
    });
    expect(names(hook)).toContain("Newest");
  });

  it("an older version replaces nothing, by a read", async () => {
    const hook = await mounted();
    act(() => {
      hook.result.current.put({ ...s5, name: "Mine", version: 4 });
    });
    answer(s4, { ...s5, name: "Old", version: 3 }, renamed6);
    send("sprint.changed");
    await pass(0);
    expect(names(hook)).toEqual(["Sprint 4", "Mine", "Theirs"]);
  });

  it("put at the version already held changes nothing (deviation 3)", async () => {
    const hook = await mounted();
    answer(s4, { ...s5, version: 3, progress: { ...NO_PROGRESS, totalTasks: 8 } }, s6);
    send("sprint.changed");
    await pass(0);
    act(() => {
      hook.result.current.put({ ...s5, version: 3, progress: { ...NO_PROGRESS, totalTasks: 1 } });
    });
    expect(hook.result.current.planned[0]?.progress.totalTasks).toBe(8);
  });

  it("put of a sprint not held asks for one read, so a ghost goes (deviation 4)", async () => {
    const hook = await mounted();
    answer(s4, s6);
    send("sprint.changed");
    await pass(0);
    const before = reads();
    act(() => {
      hook.result.current.put({ ...s5, version: 3 });
    });
    expect(names(hook)).toContain("Sprint 5");
    await pass(999);
    expect(reads()).toBe(before);
    await pass(1);
    expect(reads()).toBe(before + 1);
    expect(names(hook)).toEqual(["Sprint 4", "Sprint 6"]);
    await pass(10_000);
    expect(reads()).toBe(before + 1);
  });

  it("put of a sprint held asks for none when no read runs", async () => {
    const hook = await mounted();
    act(() => {
      hook.result.current.put({ ...s5, version: 3 });
    });
    await pass(10_000);
    expect(reads()).toBe(1);
  });

  it("a deleted sprint does not come back from a read asked before, or from a late put", async () => {
    const hook = await mounted();
    const first = holdRead();
    send("sprint.changed");
    act(() => {
      hook.result.current.remove(s5.id);
    });
    const answered = first(page([s4, s5, s6]));
    const second = holdRead();
    await answered;
    expect(names(hook)).toEqual(["Sprint 4", "Sprint 6"]);
    act(() => {
      hook.result.current.put({ ...s5, version: 9 });
    });
    expect(names(hook)).toEqual(["Sprint 4", "Sprint 6"]);
    answer(s4, s6);
    await second(page([s4, s6]));
    expect(names(hook)).toEqual(["Sprint 4", "Sprint 6"]);
  });

  it("a completed sprint leaves at once, and a read asked before does not bring it back", async () => {
    const hook = await mounted();
    const first = holdRead();
    send("sprint.changed");
    act(() => {
      hook.result.current.put({ ...s4, state: "completed", version: 4 });
    });
    expect(names(hook)).toEqual(["Sprint 5", "Sprint 6"]);
    const answered = first(page([s4, s5, s6]));
    const second = holdRead();
    await answered;
    expect(names(hook)).toEqual(["Sprint 5", "Sprint 6"]);
    await second(page([s5, s6]));
    expect(names(hook)).toEqual(["Sprint 5", "Sprint 6"]);
  });

  it("calls onActiveChanged once per change of the active sprint", async () => {
    const hook = await mounted();
    send("sprint.changed");
    await pass(0);
    expect(hook.onActiveChanged).not.toHaveBeenCalled();
    answer(s5, s6);
    send("sprint.changed");
    await pass(0);
    send("sprint.changed");
    await pass(0);
    expect(hook.onActiveChanged).toHaveBeenCalledOnce();
  });
});

describe("useOpenSprints: a read that fails (WS-148 section 5, test 6)", () => {
  it("is the error when it is the first, until one succeeds", async () => {
    const hook = mount();
    on(OPEN_SPRINTS, problem(500, "internal_error"));
    await open();
    expect(hook.result.current.phase).toBe("error");
    expect(hook.result.current.stale).toBe(false);
    answer(s4);
    await act(() => hook.result.current.reload());
    expect(hook.result.current.phase).toBe("ready");
  });

  it("keeps the sprints and is reported when it is a later one, until one succeeds", async () => {
    const hook = await mounted();
    on(OPEN_SPRINTS, problem(500, "internal_error"));
    send("sprint.changed");
    await pass(0);
    expect(hook.result.current.phase).toBe("ready");
    expect(names(hook)).toEqual(["Sprint 4", "Sprint 5", "Sprint 6"]);
    expect(hook.result.current.stale).toBe(true);

    answer(s4, s5, renamed6);
    send("sprint.changed");
    await pass(0);
    expect(hook.result.current.stale).toBe(false);
    expect(names(hook)).toContain("Theirs");
  });
});

describe("useOpenSprints: during a drag (WS-148 section 6)", () => {
  it("applies what was read at its end, and only then reports a change of the active sprint", async () => {
    const hook = await mounted();
    act(() => {
      hook.result.current.hold(true);
    });
    answer({ ...s5, state: "active", version: 3 }, s6);
    send("sprint.changed");
    await pass(0);
    expect(hook.result.current.active?.id).toBe(s4.id);
    expect(hook.onActiveChanged).not.toHaveBeenCalled();
    act(() => {
      hook.result.current.hold(false);
    });
    expect(hook.result.current.active?.id).toBe(s5.id);
    expect(hook.onActiveChanged).toHaveBeenCalledOnce();
  });

  it("reports a failure only at its end, over the answer read before it", async () => {
    const hook = await mounted();
    act(() => {
      hook.result.current.hold(true);
    });
    answer(s4, s5, renamed6);
    send("sprint.changed");
    await pass(0);
    on(OPEN_SPRINTS, problem(500, "internal_error"));
    send("sprint.changed");
    await pass(0);
    expect(hook.result.current.stale).toBe(false);
    act(() => {
      hook.result.current.hold(false);
    });
    expect(hook.result.current.stale).toBe(true);
    expect(names(hook)).toContain("Theirs");
  });
});
