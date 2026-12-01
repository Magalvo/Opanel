// A restored sub-task follows the sub-task rules of WT-09 (WS-147 tests 1 to 7).
import { eq, sql } from "drizzle-orm";
import { beforeEach, describe, expect, it } from "vitest";

import { positionsBetween } from "@/lib/position";
import type { Task } from "@/lib/schemas/tasks";
import { createTestAccount, testActor } from "@/server/auth/testing";
import { getDb } from "@/server/db/client";
import { taskEvents } from "@/server/db/schema";
import { ApiError } from "@/server/http/errors";

import { listColumns } from "./columns";
import { createEpic, updateEpic } from "./epics";
import { listenForEvents } from "./events-testing";
import { archiveProject, createProject, updateProject } from "./projects";
import { completeSprint, createSprint, startSprint } from "./sprints";
import { createTask, deleteTask, getTask, moveTask, restoreTask, updateTask } from "./tasks";

const DATES = { startDate: "2026-12-01", endDate: "2026-12-14" };

type Ref = Pick<Task, "id">;

/** A project with sprints or without, its columns, two epics, a Manager and a Member. */
async function setup(withSprints: boolean) {
  const manager = testActor(
    await createTestAccount({ name: "Manager", email: "manager@example.com", role: "manager" }),
  );
  const mia = testActor(
    await createTestAccount({ name: "Mia", email: "mia@example.com", role: "member" }),
  );
  const project = await createProject(manager, { key: "OPA", name: "Opanel" });
  if (withSprints) {
    await updateProject(manager, "OPA", { sprintsEnabled: true, version: project.version });
  }
  const [todo, doing, done] = (await listColumns(manager, "OPA")).items;
  if (!todo || !doing || !done) throw new Error("no columns");
  const one = await createEpic(manager, "OPA", { title: "One" });
  const two = await createEpic(manager, "OPA", { title: "Two" });

  const version = async (task: Ref) => (await getTask(mia, task.id)).version;
  return {
    manager,
    mia,
    projectId: project.id,
    todo,
    doing,
    done,
    one,
    two,
    version,
    /** A new backlog task. */
    create(title: string, epicId?: string) {
      return createTask(mia, "OPA", {
        title,
        columnId: null,
        ...(epicId === undefined ? {} : { epicId }),
      });
    },
    /** A new sub-task, in the backlog as its parent. */
    createSub(parent: Ref, title: string) {
      return createTask(mia, "OPA", { title, columnId: null, parentId: parent.id });
    },
    async edit(task: Ref, input: { parentId?: string | null; epicId?: string | null }) {
      return updateTask(mia, task.id, { ...input, version: await version(task) });
    },
    async move(task: Ref, columnId: string | null) {
      return moveTask(mia, task.id, { columnId, version: await version(task) });
    },
    remove(task: Ref) {
      return deleteTask(manager, task.id);
    },
    restore(task: Ref) {
      return restoreTask(manager, task.id);
    },
    /** A new sprint, started. */
    async start(name: string) {
      const sprint = await createSprint(manager, "OPA", { name, ...DATES });
      return startSprint(manager, sprint.id, { version: sprint.version });
    },
    /** Puts `count` live sub-tasks under a parent, in the backlog. */
    async fill(parent: Ref, count: number) {
      const [last] = await getDb().execute<{ position: string }>(sql`
        select position from tasks where project_id = ${project.id}
        order by position collate "C" desc limit 1`);
      const keys = JSON.stringify(positionsBetween(last?.position ?? null, null, count));
      await getDb().execute(sql`
        insert into tasks (project_id, number, type, title, position, reporter_account_id,
          parent_task_id)
        select ${project.id}, 1000 + n, 'task', 'Sibling ' || n,
          ${keys}::jsonb ->> (n - 1), ${manager.accountId}, ${parent.id}
        from generate_series(1, ${count}::int) as n`);
      expect(await liveUnder(parent)).toBe(count);
    },
  };
}

type Setup = Awaited<ReturnType<typeof setup>>;

async function liveUnder(parent: Ref) {
  const [row] = await getDb().execute<{ count: number }>(sql`
    select count(*)::int as count from tasks
    where parent_task_id = ${parent.id} and deleted_at is null`);
  return row?.count;
}

async function rowOf(task: Ref) {
  const [row] = await getDb().execute<{
    column_id: string | null;
    sprint_id: string | null;
    parent_task_id: string | null;
    epic_id: string | null;
    position: string;
    version: number;
  }>(sql`
    select column_id, sprint_id, parent_task_id, epic_id, position, version from tasks
    where id = ${task.id}`);
  if (!row) throw new Error("no task");
  return row;
}

async function historyOf(task: Ref) {
  return getDb()
    .select()
    .from(taskEvents)
    .where(eq(taskEvents.taskId, task.id))
    .orderBy(taskEvents.id);
}

/** What `write` added to a task's history, and the events it sent. */
async function effectsOf(task: Ref, write: () => Promise<unknown>) {
  const before = (await historyOf(task)).length;
  const listener = await listenForEvents();
  try {
    await write();
    await listener.settle();
    return {
      entries: (await historyOf(task))
        .slice(before)
        .map((e) => [e.type, e.field, e.oldValue, e.newValue, e.actorAccountId]),
      events: listener.events().map((e) => [e.type, e.entityId, e.version]),
    };
  } finally {
    await listener.close();
  }
}

/** Restores a task that must lose its parent and keep everything else. */
async function expectNormalTask(s: Setup, sub: Ref, parent: Ref) {
  const before = await rowOf(sub);
  const { entries, events } = await effectsOf(sub, () => s.restore(sub));
  expect(await rowOf(sub)).toEqual({
    ...before,
    parent_task_id: null,
    version: before.version + 1,
  });
  expect(entries).toEqual([
    ["restored", null, null, null, s.manager.accountId],
    ["field_changed", "parentId", parent.id, null, s.manager.accountId],
  ]);
  expect(events).toEqual([["task.restored", sub.id, before.version + 1]]);
}

/** Restores a task that must come back under its parent, and answers what it recorded. */
async function expectUnder(s: Setup, sub: Ref, parent: Ref, epicId: string | null) {
  const before = await rowOf(sub);
  const { entries, events } = await effectsOf(sub, () => s.restore(sub));
  expect(await rowOf(sub)).toEqual({ ...before, epic_id: epicId, version: before.version + 1 });
  expect((await getTask(s.mia, sub.id)).parent?.id).toBe(parent.id);
  expect(events).toEqual([
    ["task.restored", sub.id, before.version + 1],
    ["task.updated", parent.id, (await rowOf(parent)).version],
  ]);
  return entries;
}

/** A refusal of the API is an outcome; anything else, such as a deadlock, fails. */
function outcome(promise: Promise<unknown>): Promise<string> {
  return promise.then(
    () => "ok",
    (error: unknown) => {
      if (error instanceof ApiError) return error.code;
      return String(error instanceof Error ? (error.cause ?? error) : error);
    },
  );
}

async function waiting(count: number) {
  const deadline = Date.now() + 5_000;
  for (;;) {
    const [row] = await getDb().execute<{ n: number }>(sql`
      select count(*)::int as n from pg_stat_activity
      where datname = current_database() and wait_event_type = 'Lock'`);
    if ((row?.n ?? 0) >= count) return;
    if (Date.now() > deadline) throw new Error(`fewer than ${String(count)} writes wait`);
    await new Promise((resolve) => setTimeout(resolve, 10));
  }
}

/** Holds the project's row, queues both writes behind it in order, then lets them run. */
async function queued(
  projectId: string,
  first: () => Promise<unknown>,
  second: () => Promise<unknown>,
) {
  const outcomes: Promise<string>[] = [];
  await getDb().transaction(async (tx) => {
    await tx.execute(sql`select 1 from projects where id = ${projectId} for update`);
    outcomes.push(outcome(first()));
    await waiting(1);
    outcomes.push(outcome(second()));
    await waiting(2);
  });
  return Promise.all(outcomes);
}

/** WT-09's rules, read from the database: one level, at most 100, the parent's epic. */
async function expectSubtaskRules(projectId: string) {
  const broken = await getDb().execute(sql`
    select t.title, p.title as parent from tasks t join tasks p on p.id = t.parent_task_id
    where t.project_id = ${projectId} and t.deleted_at is null
      and (p.deleted_at is not null or p.parent_task_id is not null
        or p.epic_id is distinct from t.epic_id
        or (select count(*) from tasks s
            where s.parent_task_id = p.id and s.deleted_at is null) > 100)`);
  expect([...broken]).toEqual([]);
}

for (const withSprints of [true, false]) {
  describe(`restoring a sub-task, ${withSprints ? "with" : "without"} sprints (WS-147)`, () => {
    let s: Setup;

    beforeEach(async () => {
      s = await setup(withSprints);
    });

    /** A deleted sub-task of a live parent, both of epic One. */
    async function family() {
      const parent = await s.create("Parent", s.one.id);
      const sub = await s.createSub(parent, "Sub");
      await s.remove(sub);
      return { parent, sub };
    }

    describe("whose parent became a sub-task (test 1)", () => {
      it("comes back as a normal task, with its entry, version and events", async () => {
        const { parent, sub } = await family();
        const top = await s.create("Top");
        await s.edit(parent, { parentId: top.id });

        await expectNormalTask(s, sub, parent);

        expect((await getTask(s.mia, parent.id)).parent?.id).toBe(top.id);
        await expectSubtaskRules(s.projectId);
      });

      it("stays where it is when the top task then moves", async () => {
        const { parent, sub } = await family();
        const top = await s.create("Top");
        await s.edit(parent, { parentId: top.id });
        if (withSprints) await s.start("Now");
        await s.restore(sub);
        const restored = await rowOf(sub);
        expect(restored.parent_task_id).toBeNull();

        await s.move(top, s.doing.id);
        expect(await rowOf(sub)).toEqual(restored);
        await s.move(top, null);
        expect(await rowOf(sub)).toEqual(restored);
      });
    });

    describe("whose parent is full (test 2)", () => {
      it("comes back as a normal task, with 100 live sub-tasks", async () => {
        const { parent, sub } = await family();
        await s.fill(parent, 100);

        await expectNormalTask(s, sub, parent);

        expect(await liveUnder(parent)).toBe(100);
      });

      it("comes back under it with 99, deleted ones not counting", async () => {
        const parent = await s.create("Parent");
        const sub = await s.createSub(parent, "Sub");
        const gone = await s.createSub(parent, "Gone");
        await s.remove(gone);
        await s.remove(sub);
        await s.fill(parent, 99);

        expect(await expectUnder(s, sub, parent, null)).toEqual([
          ["restored", null, null, null, s.manager.accountId],
        ]);

        expect(await liveUnder(parent)).toBe(100);
      });
    });

    it("takes the last place once, when two are restored at once (test 3)", async () => {
      const parent = await s.create("Parent");
      const first = await s.createSub(parent, "First");
      const second = await s.createSub(parent, "Second");
      await s.remove(first);
      await s.remove(second);
      await s.fill(parent, 99);

      const outcomes = await queued(
        s.projectId,
        () => s.restore(first),
        () => s.restore(second),
      );

      expect(outcomes).toEqual(["ok", "ok"]);
      expect((await rowOf(first)).parent_task_id).toBe(parent.id);
      expect((await rowOf(second)).parent_task_id).toBeNull();
      expect(await liveUnder(parent)).toBe(100);
    });

    describe("whose parent's epic is another one (test 4)", () => {
      it("takes the epic it changed to, with its entry", async () => {
        const { parent, sub } = await family();
        await s.edit(parent, { epicId: s.two.id });

        expect(await expectUnder(s, sub, parent, s.two.id)).toEqual([
          ["restored", null, null, null, s.manager.accountId],
          ["field_changed", "epicId", s.one.id, s.two.id, s.manager.accountId],
        ]);
      });

      it("takes a closed epic too", async () => {
        const { parent, sub } = await family();
        await s.edit(parent, { epicId: s.two.id });
        await updateEpic(s.manager, s.two.id, { status: "closed", version: s.two.version });

        await expectUnder(s, sub, parent, s.two.id);
      });

      it("has none when it was cleared, with its entry", async () => {
        const { parent, sub } = await family();
        await s.edit(parent, { epicId: null });

        expect(await expectUnder(s, sub, parent, null)).toEqual([
          ["restored", null, null, null, s.manager.accountId],
          ["field_changed", "epicId", s.one.id, null, s.manager.accountId],
        ]);
      });

      it("takes the one that was set, with its entry", async () => {
        const parent = await s.create("Parent");
        const sub = await s.createSub(parent, "Sub");
        await s.remove(sub);
        await s.edit(parent, { epicId: s.two.id });

        expect(await expectUnder(s, sub, parent, s.two.id)).toEqual([
          ["restored", null, null, null, s.manager.accountId],
          ["field_changed", "epicId", null, s.two.id, s.manager.accountId],
        ]);
      });

      it("writes no entry when it is the same", async () => {
        const { parent, sub } = await family();

        expect(await expectUnder(s, sub, parent, s.one.id)).toEqual([
          ["restored", null, null, null, s.manager.accountId],
        ]);
      });

      if (withSprints) {
        it("records it after the restore and before the place", async () => {
          const { parent, sub } = await family();
          await s.edit(parent, { epicId: s.two.id });
          const sprint = await s.start("Now");
          await s.move(parent, s.doing.id);

          const { entries } = await effectsOf(sub, () => s.restore(sub));

          expect(entries).toEqual([
            ["restored", null, null, null, s.manager.accountId],
            ["field_changed", "epicId", s.one.id, s.two.id, s.manager.accountId],
            ["moved", null, { columnId: null }, { columnId: s.todo.id }, s.manager.accountId],
            ["field_changed", "sprintId", null, sprint.id, s.manager.accountId],
          ]);
        });
      }
    });

    describe("that comes back as a normal task keeps its own epic (test 5)", () => {
      const reasons: [string, (parent: Ref) => Promise<unknown>][] = [
        ["the parent is deleted", (parent) => s.remove(parent)],
        [
          "the parent is a sub-task",
          async (parent) => s.edit(parent, { parentId: (await s.create("Top")).id }),
        ],
        ["the parent is full", (parent) => s.fill(parent, 100)],
      ];
      if (withSprints) {
        reasons.push([
          "the parent is in a completed sprint without it",
          async (parent) => {
            const sprint = await s.start("Now");
            await s.move(parent, s.done.id);
            await completeSprint(s.manager, sprint.id, {
              moveUnfinishedTo: null,
              version: sprint.version,
            });
          },
        ]);
      }

      for (const [reason, arrange] of reasons) {
        it(`when ${reason}, with one parentId entry`, async () => {
          const { parent, sub } = await family();
          await s.edit(parent, { epicId: s.two.id });
          await arrange(parent);

          await expectNormalTask(s, sub, parent);

          expect((await rowOf(sub)).epic_id).toBe(s.one.id);
        });
      }
    });

    describe("as today (test 6)", () => {
      it("becomes a normal task when its parent is deleted", async () => {
        const { parent, sub } = await family();
        await s.remove(parent);

        await expectNormalTask(s, sub, parent);
      });

      it("restores a task with no parent where it was", async () => {
        const task = await s.create("Task", s.one.id);
        await s.remove(task);
        const before = await rowOf(task);

        const { entries, events } = await effectsOf(task, () => s.restore(task));

        expect(await rowOf(task)).toEqual({ ...before, version: before.version + 1 });
        expect(entries).toEqual([["restored", null, null, null, s.manager.accountId]]);
        expect(events).toEqual([["task.restored", task.id, before.version + 1]]);
      });

      it("changes nothing on a task that is not deleted", async () => {
        const parent = await s.create("Parent", s.one.id);
        const sub = await s.createSub(parent, "Sub");
        // A state that a restore would correct.
        await getDb().execute(sql`
          update tasks set epic_id = ${s.two.id} where id = ${parent.id}`);
        const before = await rowOf(sub);

        const { entries, events } = await effectsOf(sub, () => s.restore(sub));

        expect(await rowOf(sub)).toEqual(before);
        expect([entries, events]).toEqual([[], []]);
      });

      it("is refused in an archived project, and to a Member", async () => {
        const { sub } = await family();
        const before = await rowOf(sub);

        expect(await outcome(restoreTask(s.mia, sub.id))).toBe("forbidden");
        await archiveProject(s.manager, "OPA");
        expect(await outcome(s.restore(sub))).toBe("project_archived");

        expect(await rowOf(sub)).toEqual(before);
      });
    });

    describe("beside another write (test 7)", () => {
      for (const restoreFirst of [true, false]) {
        const order = restoreFirst ? "before" : "after";

        it(`takes the last place or not, ${order} an attach`, async () => {
          const parent = await s.create("Parent");
          const sub = await s.createSub(parent, "Sub");
          await s.remove(sub);
          const other = await s.create("Other");
          await s.fill(parent, 99);
          const restore = () => s.restore(sub);
          const attach = () =>
            updateTask(s.mia, other.id, { parentId: parent.id, version: other.version });

          const outcomes = restoreFirst
            ? await queued(s.projectId, restore, attach)
            : await queued(s.projectId, attach, restore);

          expect(outcomes).toEqual(["ok", restoreFirst ? "too_many_subtasks" : "ok"]);
          expect((await rowOf(sub)).parent_task_id).toBe(restoreFirst ? parent.id : null);
          expect(await liveUnder(parent)).toBe(100);
          await expectSubtaskRules(s.projectId);
        });

        it(`never nests, ${order} its parent becomes a sub-task`, async () => {
          const { parent, sub } = await family();
          const top = await s.create("Top", s.two.id);
          const version = await s.version(parent);
          const restore = () => s.restore(sub);
          const attach = () => updateTask(s.mia, parent.id, { parentId: top.id, version });

          const outcomes = restoreFirst
            ? await queued(s.projectId, restore, attach)
            : await queued(s.projectId, attach, restore);

          expect(outcomes).toEqual(["ok", restoreFirst ? "invalid_request" : "ok"]);
          expect((await rowOf(sub)).parent_task_id).toBe(restoreFirst ? parent.id : null);
          await expectSubtaskRules(s.projectId);
        });
      }

      it("waits for whoever holds its live parent's row", async () => {
        const { sub, parent } = await family();

        const restored = await getDb().transaction(async (tx) => {
          await tx.execute(sql`select 1 from tasks where id = ${parent.id} for update`);
          const running = [outcome(s.restore(sub))];
          await waiting(1);
          return running;
        });

        expect(await Promise.all(restored)).toEqual(["ok"]);
      }, 10_000);

      it("does not deadlock with attaches, all started at once", async () => {
        const { parent, sub } = await family();
        const others = [await s.create("A"), await s.create("B"), await s.create("C")];

        const outcomes = await Promise.all([
          ...others.map((other) =>
            outcome(updateTask(s.mia, other.id, { parentId: parent.id, version: other.version })),
          ),
          outcome(s.restore(sub)),
        ]);

        expect(outcomes).toEqual(["ok", "ok", "ok", "ok"]);
        expect(await liveUnder(parent)).toBe(4);
        await expectSubtaskRules(s.projectId);
      });
    });
  });
}
