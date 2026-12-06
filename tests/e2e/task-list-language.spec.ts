import type { Browser, Page } from "@playwright/test";

import { expect, test } from "./base";
import { E2E_BASE_URL } from "./environment";
import { seedAccount } from "./seed";

// WS-183 test 6: two Members read the list view through one filter link, one in Português.
// The chrome and the chips differ; the stored titles, the column name and the order do not.

const password = "an e2e task-list-language password, long enough";
const headers = { Origin: E2E_BASE_URL };

/** A new signed-in page for a fresh account of `role`. */
async function personPage(
  browser: Browser,
  role: "manager" | "member",
): Promise<{ page: Page; close: () => Promise<void> }> {
  const context = await browser.newContext({ baseURL: E2E_BASE_URL });
  const page = await context.newPage();
  const id = crypto.randomUUID().slice(0, 8);
  const email = `task-list-language-${role}-${id}@example.com`;
  await seedAccount({ email, password, role, name: `${role} ${id}` });
  const response = await page.request.post("/api/v1/auth/sign-in", {
    headers,
    data: { email, password },
  });
  expect(response.status()).toBe(200);
  return { page, close: () => context.close() };
}

/** One column of the list's table, row by row. */
async function cellsOf(page: Page, table: string, index: number): Promise<string[]> {
  const rows = page.getByRole("table", { name: table }).getByRole("row");
  const texts: string[] = [];
  for (const row of (await rows.all()).slice(1)) {
    texts.push((await row.getByRole("cell").nth(index).textContent()) ?? "");
  }
  return texts;
}

test("two Members read one filtered list in their own chrome, same titles and order", async ({
  browser,
}) => {
  const manager = await personPage(browser, "manager");
  const english = await personPage(browser, "member");
  const portuguese = await personPage(browser, "member");
  try {
    const key = `L${crypto.randomUUID().replace(/-/g, "").slice(0, 7).toUpperCase()}`;
    expect(
      (
        await manager.page.request.post("/api/v1/projects", {
          headers,
          data: { key, name: `List language ${key}` },
        })
      ).status(),
    ).toBe(201);
    const columns = (
      (await (await manager.page.request.get(`/api/v1/projects/${key}/columns`)).json()) as {
        items: { id: string }[];
      }
    ).items;
    for (const [title, type] of [
      ["Zebra list", "bug"],
      ["Alpha list", "story"],
    ] as const) {
      const created = await manager.page.request.post(`/api/v1/projects/${key}/tasks`, {
        headers,
        data: { title, type, columnId: columns[0]?.id },
      });
      expect(created.status()).toBe(201);
    }
    expect(
      (
        await portuguese.page.request.patch("/api/v1/me", {
          headers,
          data: { interfaceLanguage: "pt-PT" },
        })
      ).status(),
    ).toBe(200);

    const link = `/tasks?projectId=${key}&category=todo&sort=title`;
    await english.page.goto(link);
    await portuguese.page.goto(link);

    await expect(english.page.getByRole("heading", { name: "Tasks", exact: true })).toBeVisible();
    await expect(
      portuguese.page.getByRole("heading", { name: "Tarefas", exact: true }),
    ).toBeVisible();
    await expect(english.page.getByRole("status", { name: "List status" })).toHaveText(
      "Showing 2 tasks.",
    );
    await expect(portuguese.page.getByRole("status", { name: "Estado da lista" })).toHaveText(
      "A mostrar 2 tarefas.",
    );

    // The category chip in each reader's words.
    await expect(
      english.page.getByRole("button", { name: "Remove Column category: To do" }),
    ).toBeVisible();
    await expect(
      portuguese.page.getByRole("button", { name: "Remover Categoria da coluna: Por fazer" }),
    ).toBeVisible();

    // Same stored titles and column name, in the same order; the type is the app's word.
    expect(await cellsOf(english.page, "Tasks", 1)).toEqual(["Alpha list", "Zebra list"]);
    expect(await cellsOf(portuguese.page, "Tarefas", 1)).toEqual(["Alpha list", "Zebra list"]);
    expect(await cellsOf(portuguese.page, "Tarefas", 3)).toEqual(["To do", "To do"]);
    expect(await cellsOf(english.page, "Tasks", 2)).toEqual(["Story", "Bug"]);
    expect(await cellsOf(portuguese.page, "Tarefas", 2)).toEqual(["História", "Erro"]);
    await expect(portuguese.page).toHaveTitle(/^Tarefas/);
    await expect(portuguese.page.locator("html")).toHaveAttribute("lang", "pt-PT");
  } finally {
    await manager.close();
    await english.close();
    await portuguese.close();
  }
});
