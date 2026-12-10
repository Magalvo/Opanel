// The open sprints as a part of the board's and the backlog's Live sync (WS-205): the rules
// of WS-148, its deviations 2 to 5, tested at the view modules' commands with their fake
// ports and fake timers, with no React. Each `describe` names the tests of the removed
// `use-open-sprints.test.tsx` it stands for (WS-205 test plan).
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { createBacklogSync } from "@/components/backlog/backlog-sync";
import { fakeBacklogPort } from "@/components/backlog/fake-backlog-port";
import { createBoardSync } from "@/components/board/board-sync";
import { fakeBoardPort } from "@/components/board/fake-board-port";
import { doing, full, PROJECT_ID, task, todo } from "@/components/board/test-data";
import { NO_PROGRESS, sprint } from "@/components/sprints/test-data";
import { type ProjectEvent, projectEventSchema } from "@/lib/schemas/events";
import type { Sprint } from "@/lib/schemas/sprints";

const s4 = sprint(4, "active", "2026-12-01", "2026-12-14", { version: 3 });
const s5 = sprint(5, "planned", "2026-12-15", "2026-12-28", { version: 2 });
const s6 = sprint(6, "planned", "2026-12-29", "2027-01-11");
const s7 = sprint(7, "planned", "2027-01-12", "2027-01-25");
const renamed6 = { ...s6, name: "Theirs", version: 2 };
const s5Active = { ...s5, state: "active" as const, version: 3 };
const t1 = task(1, todo.id);

const TASK_EVENTS = [
  "task.created",
  "task.updated",
  "task.moved",
  "task.deleted",
  "task.restored",
] as const;

function event(type: ProjectEvent["type"]): ProjectEvent {
  const entity = type.split(".")[0];
  return projectEventSchema.parse({
    id: crypto.randomUUID(),
    type,
    projectId: PROJECT_ID,
    entity,
    entityId: type === "project.changed" ? PROJECT_ID : type.startsWith("task.") ? t1.id : s5.id,
    version: type === "comment.created" ? null : 9,
    actorAccountId: "55555555-5555-4555-8555-555555555555",
    at: "2026-12-10T10:00:00.000Z",
    ...(type === "comment.created" ? { taskId: t1.id } : {}),
  });
}

async function pass(ms: number) {
  await vi.advanceTimersByTimeAsync(ms);
}

/** The board's module over a fake port, attached as the hook attaches it, sprints on. */
function board({ sprints = true }: { sprints?: boolean } = {}) {
  const fake = fakeBoardPort();
  const sync = createBoardSync({ port: fake.port, announce: vi.fn(), onArchived: vi.fn() });
  sync.attach();
  sync.sprints.setEnabled(sprints);
  const view = () => sync.getSnapshot().sprints;
  return {
    fake,
    sync,
    view,
    names: () => view().items.map((item) => item.name),
    active: () => view().items.find((item) => item.state === "active")?.id ?? null,
    reads: () => fake.count("openSprints"),
    /** How many times the board's tasks were loaded. */
    loads: () => fake.count("columns"),
    send: (type: ProjectEvent["type"]) => {
      sync.event(event(type));
    },
    /** Answers the board's pending load: two columns that are not Done, and one task. */
    answerLoad: async () => {
      await fake.answer("columns", [todo, doing]);
      await fake.answer("openTasks", [t1]);
    },
    answerSprints: (items: Sprint[]) => fake.answer("openSprints", items),
  };
}

type Board = ReturnType<typeof board>;

/** The board opened with its stream, loaded, its sprints read once, more than a second ago. */
async function mounted(): Promise<Board> {
  const made = board();
  made.sync.opened();
  await made.answerLoad();
  await made.fake.answer("openSprints", [s4, s5, s6]);
  await pass(2_000);
  return made;
}

/** The backlog's module, likewise. */
function backlog() {
  const fake = fakeBacklogPort();
  const sync = createBacklogSync({ port: fake.port, announce: vi.fn(), onArchived: vi.fn() });
  sync.attach();
  sync.sprints.setEnabled(true);
  const view = () => sync.getSnapshot().sprints;
  return {
    fake,
    sync,
    view,
    names: () => view().items.map((item) => item.name),
    active: () => view().items.find((item) => item.state === "active")?.id ?? null,
    reads: () => fake.count("openSprints"),
    loads: () => fake.count("backlog"),
    send: (type: ProjectEvent["type"]) => {
      sync.event(event(type));
    },
    answerLoad: async () => {
      await fake.answer("columns", [todo, doing]);
      await fake.answer("backlog", []);
    },
    answerSprints: (items: Sprint[]) => fake.answer("openSprints", items),
  };
}

async function mountedBacklog() {
  const made = backlog();
  made.sync.opened();
  await made.answerLoad();
  await made.fake.answer("openSprints", [s4, s5, s6]);
  await pass(2_000);
  return made;
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date", "setTimeout", "clearTimeout"] });
});

afterEach(() => {
  vi.useRealTimers();
});

describe("open sprints: the first read (WS-148 test 1)", () => {
  // "waits for the stream to open"
  it("waits for the view's opened", async () => {
    const { sync, fake, view, active, reads } = board();
    await pass(10_000);
    expect(reads()).toBe(0);
    expect(view().phase).toBe("loading");

    sync.opened();
    expect(reads()).toBe(1);
    await fake.answer("openSprints", [s4, s5, s6]);

    expect(view().phase).toBe("ready");
    expect(active()).toBe(s4.id);
  });

  // "is made after the fallback time without it, once"
  it("is made at the view's fallback, once", async () => {
    const { sync, fake, view, reads } = board();
    sync.fallback();
    expect(reads()).toBe(1);
    await fake.answer("openSprints", [s4]);
    expect(view().phase).toBe("ready");
    sync.fallback();
    await pass(60_000);
    expect(reads()).toBe(1);
  });

  // "shows a change made between the fallback read and the first open"
  it("shows a change made between the fallback read and the first open, and loads the view", async () => {
    const made = board();
    made.sync.fallback();
    await made.answerLoad();
    await made.fake.answer("openSprints", [s4, s5, s6]);
    expect(made.active()).toBe(s4.id);
    expect(made.loads()).toBe(1);

    made.sync.opened();
    await made.answerLoad();
    await made.fake.answer("openSprints", [s5Active, s6]);

    expect(made.active()).toBe(s5.id);
    // The open loaded the board once, and the new active sprint once more.
    expect(made.loads()).toBe(3);
  });

  // "reads again at every later open"
  it("reads again at every reconnect", async () => {
    const { sync, fake, names, reads } = await mounted();
    sync.reconnected();
    await fake.answer("openSprints", [s4, s5, renamed6]);
    expect(reads()).toBe(2);
    expect(names()).toContain("Theirs");
  });
});

describe("open sprints: what asks for a read (WS-148 test 2)", () => {
  it.each(TASK_EVENTS)("reads after %s", async (type) => {
    const { send, reads } = await mounted();
    send(type);
    await pass(0);
    expect(reads()).toBe(2);
  });

  it("reads after column.changed, at most once a second (deviation 2)", async () => {
    const { fake, send, reads } = await mounted();
    send("column.changed");
    await pass(0);
    expect(reads()).toBe(2);
    await fake.answer("openSprints", [s4, s5, s6]);
    for (let index = 0; index < 50; index++) send("column.changed");
    await pass(999);
    expect(reads()).toBe(2);
    await pass(1);
    expect(reads()).toBe(3);
  });

  it.each(["comment.created", "epic.changed", "label.changed", "project.changed"] as const)(
    "does not read after %s",
    async (type) => {
      const { send, reads } = await mounted();
      send(type);
      await pass(5_000);
      expect(reads()).toBe(1);
    },
  );

  it.each(["before", "after"] as const)(
    "reads at most twice for 200 events at once, the sprint's own %s them",
    async (when) => {
      const { fake, send, reads } = await mounted();
      if (when === "before") send("sprint.changed");
      for (let index = 0; index < 200; index++) send("task.moved");
      if (when === "after") send("sprint.changed");
      for (let round = 0; round < 5; round++) {
        await pass(1_000);
        if (fake.pending().includes("openSprints")) {
          await fake.answer("openSprints", [s4, s5, s6]);
        }
      }
      expect([2, 3]).toContain(reads());
    },
  );

  it("makes no read without an event", async () => {
    const { reads } = await mounted();
    await pass(60_000);
    expect(reads()).toBe(1);
  });

  it("reads at once on sprint.changed, also within a second of another read", async () => {
    const { fake, send, reads } = await mounted();
    send("sprint.changed");
    await fake.answer("openSprints", [s4, s5, s6]);
    send("sprint.changed");
    expect(reads()).toBe(3);
  });

  it("under a minute of steady moves and slow reads, reads at most once a second and shows each answer", async () => {
    const { fake, send, view } = await mounted();
    const starts: number[] = [];
    const read = fake.port.openSprints.bind(fake.port);
    fake.port.openSprints = () => {
      starts.push(Date.now());
      return read();
    };
    const shown = new Set<number>();
    for (let index = 0; index < 600; index++) {
      send("task.moved");
      await pass(100);
      const last = starts.at(-1);
      if (
        last !== undefined &&
        Date.now() - last >= 700 &&
        fake.pending().includes("openSprints")
      ) {
        await fake.answer("openSprints", [
          { ...s4, progress: { ...NO_PROGRESS, totalTasks: starts.length } },
        ]);
      }
      shown.add(view().items[0]?.progress.totalTasks ?? 0);
    }
    shown.delete(0);

    expect(starts.length - 1).toBeLessThanOrEqual(60);
    expect(starts.length).toBeGreaterThanOrEqual(50);
    for (const [index, at] of starts.slice(1).entries()) {
      expect(at - (starts[index] ?? 0)).toBeGreaterThanOrEqual(1_000);
    }
    expect(shown.size).toBeGreaterThanOrEqual(starts.length - 1);
  });

  it("with sprints off, never reads", async () => {
    const { sync, send, view, reads } = board({ sprints: false });
    sync.fallback();
    sync.opened();
    send("sprint.changed");
    for (const type of TASK_EVENTS) send(type);
    send("column.changed");
    sync.reconnected();
    sync.sprints.refresh();
    await sync.sprints.reload();
    await pass(10_000);
    expect(reads()).toBe(0);
    expect(view().phase).toBe("loading");
  });
});

describe("open sprints: turned on and off while open (WS-148 deviation 5)", () => {
  // "drops everything when off, and reads as the first time when on"
  it("drops everything when off, and reads as the first time when on", async () => {
    const { sync, fake, send, view, active, reads, loads } = await mountedBacklog();
    sync.hold(true);
    send("sprint.changed");
    send("task.moved");

    sync.sprints.setEnabled(false);
    expect(view()).toEqual({ phase: "loading", items: [], stale: false });
    await fake.answer("openSprints", [s5Active]);
    await pass(10_000);
    expect(reads()).toBe(2);
    expect(view().items).toEqual([]);

    sync.sprints.setEnabled(true);
    expect(view().phase).toBe("loading");
    // Read at once, the stream being open, and shown: the hold went with the rest.
    expect(reads()).toBe(3);
    await fake.answer("openSprints", [s5Active, s6]);
    expect(active()).toBe(s5.id);
    // The first read after turning on reports no change of the active sprint.
    expect(loads()).toBe(1);
  });

  it("after turning on, the next drag or move holds them again", async () => {
    const { sync, fake, send, names } = await mountedBacklog();
    sync.hold(true);
    sync.sprints.setEnabled(false);
    sync.sprints.setEnabled(true);
    await fake.answer("openSprints", [s4, s5, s6]);
    sync.hold(false);

    sync.hold(true);
    send("sprint.changed");
    await fake.answer("openSprints", [s4, s5, renamed6]);
    expect(names()).not.toContain("Theirs");
    sync.hold(false);
    expect(names()).toContain("Theirs");
  });

  // "drops what a drag was holding, and reports nothing for it", and "reports nothing for a
  // list that ends its drag as it goes away with the sprints"
  it("drops what a drag was holding, and reports nothing for it", async () => {
    const { sync, fake, send, view, loads } = await mountedBacklog();
    sync.hold(true);
    send("sprint.changed");
    await fake.answer("openSprints", [s5Active, s6]);
    sync.sprints.setEnabled(false);
    sync.hold(false);
    await pass(0);
    expect(view()).toEqual({ phase: "loading", items: [], stale: false });
    expect(loads()).toBe(1);
  });

  // "turned on without the stream, waits for the fallback time"
  it("turned on before the view's first load, waits for its fallback", async () => {
    const { sync, reads } = board({ sprints: false });
    await pass(10_000);
    sync.sprints.setEnabled(true);
    await pass(10_000);
    expect(reads()).toBe(0);
    sync.fallback();
    expect(reads()).toBe(1);
  });

  it("turned on after the view's fallback load, reads at once (WS-205 deviation 1)", () => {
    const { sync, reads } = board({ sprints: false });
    sync.fallback();
    sync.sprints.setEnabled(true);
    expect(reads()).toBe(1);
  });

  // The board's page loaded itself again when sprints were turned on or off (WS-144).
  it("loads the board again when turned on or off once it has loaded, not before", async () => {
    const made = board({ sprints: false });
    made.sync.sprints.setEnabled(true);
    expect(made.loads()).toBe(0);
    made.sync.opened();
    await made.answerLoad();
    await made.fake.answer("openSprints", [s4]);
    expect(made.loads()).toBe(1);

    made.sync.sprints.setEnabled(false);
    expect(made.loads()).toBe(2);
    await made.answerLoad();
    made.sync.sprints.setEnabled(false);
    expect(made.loads()).toBe(2);
  });

  // "asks nothing more once unmounted"
  it("asks nothing more once detached", async () => {
    const { sync, fake, send, reads } = await mounted();
    send("sprint.changed");
    send("sprint.changed");
    send("task.moved");
    sync.detach();
    await fake.answer("openSprints", [s4]);
    await pass(10_000);
    expect(reads()).toBe(2);
  });
});

describe("open sprints: one read at a time (WS-148 test 3)", () => {
  it("makes one more read for the reasons that arrive during one", async () => {
    const { fake, send, names, reads } = await mounted();
    send("sprint.changed");
    send("sprint.changed");
    send("sprint.changed");
    expect(reads()).toBe(2);

    await fake.answer("openSprints", [s4, s5, s6]);
    expect(reads()).toBe(3);
    await fake.answer("openSprints", [s4, s5, renamed6]);

    expect(names()).toContain("Theirs");
    await pass(10_000);
    expect(reads()).toBe(3);
  });

  it("makes one more for a task event during a read, a second after it began", async () => {
    const { fake, send, names, reads } = await mounted();
    send("sprint.changed");
    await pass(400);
    send("task.moved");
    await fake.answer("openSprints", [s4, s5, s6]);
    await pass(599);
    expect(reads()).toBe(2);
    await pass(1);
    expect(reads()).toBe(3);
    await fake.answer("openSprints", [s4, s5, renamed6]);
    expect(names()).toContain("Theirs");
  });

  it("at the same version shows the progress of the read asked last", async () => {
    const { fake, send, view, reads } = await mounted();
    const at = (doneTasks: number) => ({ ...s4, progress: { ...NO_PROGRESS, doneTasks } });
    send("sprint.changed");
    send("sprint.changed");
    expect(reads()).toBe(2);
    await fake.answer("openSprints", [at(1), s5, s6]);
    await fake.answer("openSprints", [at(2), s5, s6]);
    expect(view().items[0]?.progress.doneTasks).toBe(2);
  });
});

describe("open sprints: the page's own changes (WS-148 tests 4 and 5)", () => {
  it("put during a read: shown at once, and both changes are there at the end", async () => {
    const { sync, fake, send, names, reads } = await mounted();
    send("sprint.changed");
    const mine = { ...s5, name: "Mine", version: 3 };
    sync.sprints.put(mine);
    expect(names()).toEqual(["Sprint 4", "Mine", "Sprint 6"]);

    await fake.answer("openSprints", [s4, s5, renamed6]);
    expect(names()).toEqual(["Sprint 4", "Mine", "Theirs"]);
    expect(reads()).toBe(3);
    await fake.answer("openSprints", [s4, mine, renamed6]);
    expect(names()).toEqual(["Sprint 4", "Mine", "Theirs"]);
  });

  it("put of a new sprint during a read stays until the read after it decides", async () => {
    const { sync, fake, send, names } = await mounted();
    send("sprint.changed");
    sync.sprints.put(s7);
    await fake.answer("openSprints", [s4, s5, s6]);
    expect(names()).toContain("Sprint 7");
    await fake.answer("openSprints", [s4, s5, renamed6]);
    expect(names()).toEqual(["Sprint 4", "Sprint 5", "Theirs"]);
  });

  it("remove during a read: both changes are there at the end", async () => {
    const { sync, fake, send, names, reads } = await mounted();
    send("sprint.changed");
    sync.sprints.remove(s5.id);
    expect(names()).toEqual(["Sprint 4", "Sprint 6"]);
    await fake.answer("openSprints", [s4, s5, renamed6]);
    expect(names()).toEqual(["Sprint 4", "Theirs"]);
    expect(reads()).toBe(3);
  });

  it("an older version replaces nothing, by put", async () => {
    const { sync, fake, send, names } = await mounted();
    send("sprint.changed");
    await fake.answer("openSprints", [s4, { ...s5, name: "Newest", version: 4 }, s6]);
    sync.sprints.put({ ...s5, name: "Old", version: 3 });
    expect(names()).toContain("Newest");
  });

  it("an older version replaces nothing, by a read", async () => {
    const { sync, fake, send, names } = await mounted();
    sync.sprints.put({ ...s5, name: "Mine", version: 4 });
    send("sprint.changed");
    await fake.answer("openSprints", [s4, { ...s5, name: "Old", version: 3 }, renamed6]);
    expect(names()).toEqual(["Sprint 4", "Mine", "Theirs"]);
  });

  it("put at the version already held changes nothing (deviation 3)", async () => {
    const { sync, fake, send, view } = await mounted();
    send("sprint.changed");
    await fake.answer("openSprints", [
      s4,
      { ...s5, version: 3, progress: { ...NO_PROGRESS, totalTasks: 8 } },
      s6,
    ]);
    sync.sprints.put({ ...s5, version: 3, progress: { ...NO_PROGRESS, totalTasks: 1 } });
    expect(view().items.find((item) => item.id === s5.id)?.progress.totalTasks).toBe(8);
  });

  it("put of a sprint not held asks for one read, so a ghost goes (deviation 4)", async () => {
    const { sync, fake, send, names, reads } = await mounted();
    send("sprint.changed");
    await fake.answer("openSprints", [s4, s6]);
    const before = reads();
    sync.sprints.put({ ...s5, version: 3 });
    expect(names()).toContain("Sprint 5");
    await pass(999);
    expect(reads()).toBe(before);
    await pass(1);
    expect(reads()).toBe(before + 1);
    await fake.answer("openSprints", [s4, s6]);
    expect(names()).toEqual(["Sprint 4", "Sprint 6"]);
    await pass(10_000);
    expect(reads()).toBe(before + 1);
  });

  it("put of a sprint held asks for none when no read runs", async () => {
    const { sync, reads } = await mounted();
    sync.sprints.put({ ...s5, version: 3 });
    await pass(10_000);
    expect(reads()).toBe(1);
  });

  it("a deleted sprint does not come back from a read asked before, or from a late put", async () => {
    const { sync, fake, send, names } = await mounted();
    send("sprint.changed");
    sync.sprints.remove(s5.id);
    await fake.answer("openSprints", [s4, s5, s6]);
    expect(names()).toEqual(["Sprint 4", "Sprint 6"]);
    sync.sprints.put({ ...s5, version: 9 });
    expect(names()).toEqual(["Sprint 4", "Sprint 6"]);
    await fake.answer("openSprints", [s4, s6]);
    expect(names()).toEqual(["Sprint 4", "Sprint 6"]);
  });

  it("a completed sprint leaves at once, and a read asked before does not bring it back", async () => {
    const { sync, fake, send, names } = await mounted();
    send("sprint.changed");
    sync.sprints.put({ ...s4, state: "completed", version: 4 });
    expect(names()).toEqual(["Sprint 5", "Sprint 6"]);
    await fake.answer("openSprints", [s4, s5, s6]);
    expect(names()).toEqual(["Sprint 5", "Sprint 6"]);
    await fake.answer("openSprints", [s5, s6]);
    expect(names()).toEqual(["Sprint 5", "Sprint 6"]);
  });
});

describe("open sprints: the active sprint loads the view (WS-148, WS-205 criterion 4)", () => {
  // "calls onActiveChanged once per change of the active sprint"
  it("on the board, another active sprint, or none, loads it once per change", async () => {
    const { fake, send, loads, answerLoad } = await mounted();
    send("sprint.changed");
    await fake.answer("openSprints", [s4, s5, s6]);
    expect(loads()).toBe(1);

    send("sprint.changed");
    await fake.answer("openSprints", [s5, s6]);
    expect(loads()).toBe(2);
    await answerLoad();
    send("sprint.changed");
    await fake.answer("openSprints", [s5, s6]);
    expect(loads()).toBe(2);

    send("sprint.changed");
    await fake.answer("openSprints", [s5Active, s6]);
    expect(loads()).toBe(3);
  });

  it("on the backlog, likewise", async () => {
    const { fake, send, loads } = await mountedBacklog();
    send("sprint.changed");
    await fake.answer("openSprints", [s5, s6]);
    expect(loads()).toBe(2);
  });
});

describe("open sprints: a read that fails (WS-148 test 6)", () => {
  it("is the error when it is the first, until one succeeds", async () => {
    const { sync, fake, view } = board();
    sync.opened();
    await fake.fail("openSprints", new Error("down"));
    expect(view()).toMatchObject({ phase: "error", stale: false });
    // The board itself is not an error (WS-148 section 5).
    await fake.answer("columns", [todo, doing]);
    await fake.answer("openTasks", [t1]);
    expect(sync.getSnapshot().phase).toBe("ready");

    const reloaded = sync.sprints.reload();
    await fake.answer("openSprints", [s4]);
    await reloaded;
    expect(view().phase).toBe("ready");
  });

  it("keeps the sprints and marks them stale when it is a later one, until one succeeds", async () => {
    const { fake, send, view, names } = await mounted();
    send("sprint.changed");
    await fake.fail("openSprints", new Error("down"));
    expect(view().phase).toBe("ready");
    expect(names()).toEqual(["Sprint 4", "Sprint 5", "Sprint 6"]);
    expect(view().stale).toBe(true);

    send("sprint.changed");
    await fake.answer("openSprints", [s4, s5, renamed6]);
    expect(view().stale).toBe(false);
    expect(names()).toContain("Theirs");
  });
});

describe("open sprints: under the view's one hold (WS-148 section 6, WS-205 criterion 2)", () => {
  it("applies what was read at the drag's end, and only then loads the view", async () => {
    const { sync, fake, send, active, loads } = await mounted();
    sync.hold(true);
    send("sprint.changed");
    await fake.answer("openSprints", [s5Active, s6]);
    expect(active()).toBe(s4.id);
    expect(loads()).toBe(1);

    sync.hold(false);

    expect(active()).toBe(s5.id);
    expect(loads()).toBe(2);
  });

  it("shows a failure only at the drag's end, over the answer read before it", async () => {
    const { sync, fake, send, view, names } = await mounted();
    sync.hold(true);
    send("sprint.changed");
    await fake.answer("openSprints", [s4, s5, renamed6]);
    send("sprint.changed");
    await fake.fail("openSprints", new Error("down"));
    expect(view().stale).toBe(false);
    expect(names()).not.toContain("Theirs");

    sync.hold(false);

    expect(view().stale).toBe(true);
    expect(names()).toContain("Theirs");
  });

  it("holds them while a move is saved, too", async () => {
    const { sync, fake, send, active } = await mounted();
    const dropped = sync.drop(t1.id, doing.id, 0);
    send("sprint.changed");
    await fake.answer("openSprints", [s5Active, s6]);
    expect(active()).toBe(s4.id);

    await fake.answer(["move", t1.id], full({ ...t1, columnId: doing.id, version: 2 }));
    await dropped;

    expect(active()).toBe(s5.id);
  });
});

describe("open sprints: one stream listener and one first-load trigger (WS-205 criterion 1)", () => {
  it.each(["board", "backlog"] as const)(
    "the %s's tasks and sprints are read from the same opened, fallback and reconnected",
    async (which) => {
      const made = which === "board" ? board() : backlog();
      const reads = () => made.fake.count("openSprints");
      made.sync.fallback();
      expect([made.loads(), reads()]).toEqual([1, 1]);
      await made.answerLoad();
      await made.answerSprints([s4]);

      made.sync.opened();
      expect([made.loads(), reads()]).toEqual([2, 2]);
      await made.answerLoad();
      await made.answerSprints([s4]);

      made.sync.reconnected();
      expect([made.loads(), reads()]).toEqual([3, 3]);
    },
  );

  it("the board's hold is the sprints' hold: one command holds both", async () => {
    const { sync, fake, send, names } = await mounted();
    sync.hold(true);
    send("sprint.changed");
    await fake.answer("openSprints", [s4, s5, renamed6]);
    expect(names()).not.toContain("Theirs");
    sync.hold(false);
    expect(names()).toContain("Theirs");
  });
});
