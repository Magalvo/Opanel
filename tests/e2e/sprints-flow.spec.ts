import type { APIRequest, APIResponse } from "@playwright/test";
import type { ZodType } from "zod";

import { activityPageSchema } from "@/lib/schemas/activity";
import { agentSchema, createdApiTokenSchema } from "@/lib/schemas/agents";
import { bugReportCreatedSchema } from "@/lib/schemas/bug-reports";
import { columnListSchema } from "@/lib/schemas/columns";
import type { AgentRole } from "@/lib/schemas/permissions";
import { projectSchema } from "@/lib/schemas/projects";
import { sprintSchema } from "@/lib/schemas/sprints";
import { taskPageSchema, taskSchema } from "@/lib/schemas/tasks";

import { E2E_BASE_URL } from "./environment";
import { expect, PASSWORD, test } from "./fixtures";
import { seedAccount } from "./seed";

const headers = { Origin: E2E_BASE_URL };
const dates = { startDate: "2026-12-01", endDate: "2026-12-14" };

async function read<T>(response: APIResponse, schema: ZodType<T>, status = 200): Promise<T> {
  expect(response.status(), response.url()).toBe(status);
  return schema.parse(await response.json());
}

async function person(request: APIRequest, role: "admin" | "manager") {
  const context = await request.newContext({ baseURL: E2E_BASE_URL, extraHTTPHeaders: headers });
  const email = `sprint-flow-${crypto.randomUUID()}@example.com`;
  await seedAccount({ name: `Sprint flow ${role}`, email, password: PASSWORD, role });
  const signIn = await context.post("/api/v1/auth/sign-in", {
    data: { email, password: PASSWORD },
  });
  expect(signIn.status()).toBe(200);
  return context;
}

test("a worker plans in an active sprint and triage files in each project's ranked queue (WS-150)", async ({
  page,
  playwright,
}) => {
  const request = playwright.request;
  const admin = await person(request, "admin");
  const manager = await person(request, "manager");
  const contexts = [admin, manager];
  const suffix = crypto.randomUUID().slice(0, 7).toUpperCase();

  async function project(key: string) {
    return read(
      await admin.post("/api/v1/projects", { data: { key, name: key } }),
      projectSchema,
      201,
    );
  }

  async function agent(name: string, role: AgentRole, projectIds: string[] | null) {
    const account = await read(
      await admin.post("/api/v1/agents", { data: { name, role, projectIds } }),
      agentSchema,
      201,
    );
    const { token } = await read(
      await admin.post(`/api/v1/agents/${account.id}/tokens`, { data: { name: "Sprint flow" } }),
      createdApiTokenSchema,
      201,
    );
    const api = await request.newContext({
      baseURL: E2E_BASE_URL,
      extraHTTPHeaders: { Authorization: `Bearer ${token}` },
    });
    contexts.push(api);
    return { account, api };
  }

  try {
    const sprintProject = await project(`S${suffix}`);
    const ordinaryProject = await project(`T${suffix}`);
    const sprints = `/api/v1/projects/${sprintProject.key}/sprints`;
    const sprintTasks = `/api/v1/projects/${sprintProject.key}/tasks`;
    const ordinaryTasks = `/api/v1/projects/${ordinaryProject.key}/tasks`;
    const enabled = await manager.patch(`/api/v1/projects/${sprintProject.key}`, {
      data: { version: sprintProject.version, sprintsEnabled: true },
    });
    expect(enabled.status()).toBe(200);
    const planned = await read(
      await manager.post(sprints, { data: { name: "Active work", ...dates } }),
      sprintSchema,
      201,
    );
    const active = await read(
      await manager.post(`/api/v1/sprints/${planned.id}/start`, {
        data: { version: planned.version },
      }),
      sprintSchema,
    );
    const next = await read(
      await manager.post(sprints, { data: { name: "Upcoming work", ...dates } }),
      sprintSchema,
      201,
    );
    const task = await read(
      await manager.post(sprintTasks, { data: { title: "Estimate the sprint task" } }),
      taskSchema,
      201,
    );
    const queued = await read(
      await manager.post(sprintTasks, { data: { title: "Existing backlog task" } }),
      taskSchema,
      201,
    );
    const onBoard = await read(
      await manager.post(ordinaryTasks, { data: { title: "Existing board task" } }),
      taskSchema,
      201,
    );
    const { items: columns } = await read(
      await manager.get(`/api/v1/projects/${ordinaryProject.key}/columns`),
      columnListSchema,
    );
    const [firstColumn] = columns;
    if (!firstColumn) throw new Error("The ordinary project has no first column");
    expect(task.sprint).toBeNull();
    expect(queued.columnId).toBeNull();
    expect(onBoard.columnId).toBe(firstColumn.id);
    const worker = await agent(`Worker ${suffix}`, "worker_agent", null);
    const restricted = await agent(`Restricted ${suffix}`, "worker_agent", [ordinaryProject.id]);

    await test.step("the worker's write reaches the Member's open board and keeps the actor", async () => {
      const stream = page.waitForResponse((response) => response.url().endsWith("/events"));
      await page.goto(`/projects/${sprintProject.key}`);
      expect((await stream).status()).toBe(200);
      const board = page.getByRole("region", { name: "Board", exact: true });
      await expect(board).toBeVisible();
      await expect(board.getByText(task.title, { exact: true })).toHaveCount(0);
      await page.locator("html").evaluate((root) => {
        root.setAttribute("data-wi150-open", "true");
      });

      const updated = await read(
        await worker.api.patch(`/api/v1/tasks/${task.key}`, {
          data: { version: task.version, sprintId: active.id, storyPoints: 3.5 },
        }),
        taskSchema,
      );
      expect(updated).toMatchObject({ sprint: { id: active.id }, storyPoints: 3.5 });
      const listed = await read(
        await worker.api.get(`${sprintTasks}?sprintId=active`),
        taskPageSchema,
      );
      expect(listed.items).toMatchObject([{ id: task.id, storyPoints: 3.5 }]);
      await expect(board.getByText(task.title, { exact: true })).toBeVisible();
      await expect(board.getByLabel("3.5 story points")).toBeVisible();
      await expect(page.locator("html")).toHaveAttribute("data-wi150-open", "true");

      const { items } = await read(
        await worker.api.get(`/api/v1/tasks/${task.key}/activity`),
        activityPageSchema,
      );
      for (const field of ["sprintId", "storyPoints"]) {
        expect(items).toContainEqual(
          expect.objectContaining({
            type: "field_changed",
            field,
            actor: { id: worker.account.id, name: worker.account.name, kind: "agent" },
          }),
        );
      }

      const routes = [
        { path: sprints, data: { name: "Forbidden sprint", ...dates } },
        { path: `/api/v1/sprints/${next.id}/start`, data: { version: next.version } },
        {
          path: `/api/v1/sprints/${active.id}/complete`,
          data: { version: active.version, moveUnfinishedTo: null },
        },
      ];
      for (const { path, data } of routes) {
        expect((await worker.api.post(path, { data })).status(), path).toBe(403);
      }
      expect((await restricted.api.get(sprints)).status()).toBe(403);
    });

    await test.step("triage puts the bugs first in the correct queues", async () => {
      const qa = await agent(`QA ${suffix}`, "qa_agent", null);
      async function file(key: string) {
        return read(
          await qa.api.post(`/api/v1/projects/${key}/bug-reports`, {
            data: {
              title: "Checkout fails",
              fingerprint: "checkout-server-error",
              originLayer: "api",
            },
          }),
          bugReportCreatedSchema,
          201,
        );
      }
      const sprintBug = await file(sprintProject.key);
      const ordinaryBug = await file(ordinaryProject.key);
      const backlog = await read(
        await qa.api.get(`/api/v1/projects/${sprintProject.key}/backlog`),
        taskPageSchema,
      );
      expect(backlog.items).toMatchObject([
        { id: sprintBug.taskId, columnId: null, sprint: null },
        { id: queued.id },
      ]);
      const ordinary = await read(await qa.api.get(ordinaryTasks), taskPageSchema);
      expect(ordinary.items.filter(({ columnId }) => columnId === firstColumn.id)).toMatchObject([
        { id: ordinaryBug.taskId, sprint: null },
        { id: onBoard.id },
      ]);
    });
  } finally {
    for (const context of contexts) await context.dispose();
  }
});
