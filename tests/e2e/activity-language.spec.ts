import { expect, test } from "./base";
import { E2E_BASE_URL } from "./environment";
import { seedAccount } from "./seed";

// WI-185: a Member reading Português opens a task with a history. The activity's sentences
// are Portuguese; the title, the column names and the comment stay as stored.

const password = "an e2e activity-language password, long enough";
const headers = { Origin: E2E_BASE_URL };

interface Task {
  id: string;
  key: string;
  version: number;
}

test("a Member in Português reads the activity around the stored text", async ({ browser }) => {
  const context = await browser.newContext({ baseURL: E2E_BASE_URL });
  const page = await context.newPage();
  try {
    const id = crypto.randomUUID().slice(0, 8);
    const email = `activity-language-${id}@example.com`;
    const name = `Manager ${id}`;
    await seedAccount({ email, password, role: "manager", name });
    const signIn = await page.request.post("/api/v1/auth/sign-in", {
      headers,
      data: { email, password },
    });
    expect(signIn.status()).toBe(200);

    const key = `A${crypto.randomUUID().replace(/-/g, "").slice(0, 7).toUpperCase()}`;
    const project = await page.request.post("/api/v1/projects", {
      headers,
      data: { key, name: `Activity ${key}` },
    });
    expect(project.status()).toBe(201);
    const columns = (
      (await (await page.request.get(`/api/v1/projects/${key}/columns`)).json()) as {
        items: { id: string }[];
      }
    ).items;
    const created = await page.request.post(`/api/v1/projects/${key}/tasks`, {
      headers,
      data: { title: "Old stored title", columnId: columns[0]?.id },
    });
    expect(created.status()).toBe(201);
    const task = (await created.json()) as Task;
    const renamed = await page.request.patch(`/api/v1/tasks/${task.id}`, {
      headers,
      data: { title: "New stored title", version: task.version },
    });
    expect(renamed.status()).toBe(200);
    const moved = await page.request.post(`/api/v1/tasks/${task.id}/move`, {
      headers,
      data: { columnId: columns[1]?.id, version: ((await renamed.json()) as Task).version },
    });
    expect(moved.status()).toBe(200);
    const commented = await page.request.post(`/api/v1/tasks/${task.key}/comments`, {
      headers,
      data: { body: "A stored comment, written in English" },
    });
    expect(commented.status()).toBe(201);
    const language = await page.request.patch("/api/v1/me", {
      headers,
      data: { interfaceLanguage: "pt-PT" },
    });
    expect(language.status()).toBe(200);

    await page.goto(`/projects/${key}/tasks/${task.key}`);

    const activity = page.getByRole("region", { name: "Atividade" });
    await expect(activity.getByRole("heading", { name: "Atividade" })).toBeVisible();
    await expect(activity).toContainText(`${name} criou a tarefa em To do`);
    await expect(activity).toContainText(
      `${name} alterou o título de “Old stored title” para “New stored title”`,
    );
    await expect(activity).toContainText(`${name} moveu-a de To do para In progress`);
    await expect(activity.getByText("A stored comment, written in English")).toBeVisible();
    await expect(activity.getByRole("button", { name: "Adicionar comentário" })).toBeVisible();
    await expect(page.locator("html")).toHaveAttribute("lang", "pt-PT");
  } finally {
    await context.close();
  }
});
