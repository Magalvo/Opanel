import type { Page } from "@playwright/test";

import { expect, test } from "./base";
import { E2E_BASE_URL } from "./environment";
import { seedAccount } from "./seed";

// WI-188 (WS-188 test 8): a Manager in Português opens the backlog and the board of a project
// with sprints. The chrome is Portuguese; the sprint's and the columns' stored names are not.

const password = "an e2e sprints-language password, long enough";
const headers = { Origin: E2E_BASE_URL };

async function created(page: Page, path: string, data: Record<string, unknown>): Promise<void> {
  const response = await page.request.post(path, { headers, data });
  expect(response.status(), path).toBe(201);
}

test("a Manager in Português reads the sprint chrome over the stored sprint and column names", async ({
  browser,
}) => {
  const context = await browser.newContext({ baseURL: E2E_BASE_URL });
  const page = await context.newPage();
  try {
    const id = crypto.randomUUID().slice(0, 8);
    const email = `sprints-language-${id}@example.com`;
    await seedAccount({ email, password, role: "manager", name: `manager ${id}` });
    expect(
      (
        await page.request.post("/api/v1/auth/sign-in", { headers, data: { email, password } })
      ).status(),
    ).toBe(200);
    expect(
      (
        await page.request.patch("/api/v1/me", {
          headers,
          data: { interfaceLanguage: "pt-PT" },
        })
      ).status(),
    ).toBe(200);

    const key = `S${crypto.randomUUID().replace(/-/g, "").slice(0, 7).toUpperCase()}`;
    await created(page, "/api/v1/projects", { key, name: `Sprints ${key}` });
    const columns = (
      (await (await page.request.get(`/api/v1/projects/${key}/columns`)).json()) as {
        items: { id: string }[];
      }
    ).items;
    await created(page, `/api/v1/projects/${key}/tasks`, {
      title: "On the board",
      columnId: columns[0]?.id,
    });
    const project = (await (await page.request.get(`/api/v1/projects/${key}`)).json()) as {
      version: number;
    };
    expect(
      (
        await page.request.patch(`/api/v1/projects/${key}`, {
          headers,
          data: { sprintsEnabled: true, version: project.version },
        })
      ).status(),
    ).toBe(200);
    await created(page, `/api/v1/projects/${key}/sprints`, {
      name: "Release train",
      startDate: "2026-12-15",
      endDate: "2026-12-28",
    });

    await page.goto(`/projects/${key}/backlog`);
    await expect(page.getByRole("region", { name: "Sprint ativo: Sprint 1" })).toBeVisible();
    const planned = page.getByRole("region", { name: "Release train", exact: true });
    await expect(planned).toContainText("0 tarefas · 0 pontos");
    await expect(planned.getByRole("button", { name: /^Iniciar sprint/ })).toBeVisible();
    await expect(page.getByRole("region", { name: "Sprints concluídos" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Criar sprint" })).toBeVisible();
    await expect(page.locator("html")).toHaveAttribute("lang", "pt-PT");

    await page.goto(`/projects/${key}`);
    const header = page.getByRole("region", { name: "Sprint ativo: Sprint 1" });
    await expect(header).toContainText("0 de 1 tarefa concluída");
    await expect(page.getByRole("heading", { level: 2, name: "To do" })).toBeVisible();
    await header.getByRole("button", { name: "Concluir sprint" }).click();
    const dialog = page.getByRole("dialog", { name: "Concluir Sprint 1?" });
    await expect(dialog).toContainText("1 tarefa por terminar sai do quadro.");
    await expect(dialog.getByRole("combobox")).toContainText("Release train");
  } finally {
    await context.close();
  }
});
