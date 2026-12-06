import type { Browser, Page } from "@playwright/test";

import { expect, test } from "./base";
import { E2E_BASE_URL } from "./environment";
import { seedAccount } from "./seed";

// WI-182: two people on one board, one reading Português. The chrome differs; the stored
// column names, the card titles and their order do not.

const password = "an e2e board-language password, long enough";
const headers = { Origin: E2E_BASE_URL };

/** A new signed-in page for a fresh account of `role`. */
async function personPage(
  browser: Browser,
  role: "manager" | "member",
): Promise<{ page: Page; close: () => Promise<void> }> {
  const context = await browser.newContext({ baseURL: E2E_BASE_URL });
  const page = await context.newPage();
  const id = crypto.randomUUID().slice(0, 8);
  const email = `board-language-${role}-${id}@example.com`;
  await seedAccount({ email, password, role, name: `${role} ${id}` });
  const response = await page.request.post("/api/v1/auth/sign-in", {
    headers,
    data: { email, password },
  });
  expect(response.status()).toBe(200);
  return { page, close: () => context.close() };
}

async function namesIn(page: Page, region: string, role: "heading" | "link"): Promise<string[]> {
  const found = page.getByRole("region", { name: region, exact: true }).getByRole(role);
  return found.allTextContents();
}

test("two Members on one board read their own chrome over the same stored names and order", async ({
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
          data: { key, name: `Language ${key}` },
        })
      ).status(),
    ).toBe(201);
    const columns = (
      (await (await manager.page.request.get(`/api/v1/projects/${key}/columns`)).json()) as {
        items: { id: string }[];
      }
    ).items;
    for (const title of ["Zebra first", "Alpha second"]) {
      const created = await manager.page.request.post(`/api/v1/projects/${key}/tasks`, {
        headers,
        data: { title, columnId: columns[0]?.id },
      });
      expect(created.status()).toBe(201);
    }
    for (const title of ["Backlog one", "Backlog two"]) {
      const created = await manager.page.request.post(`/api/v1/projects/${key}/tasks`, {
        headers,
        data: { title, columnId: null },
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

    await english.page.goto(`/projects/${key}`);
    await portuguese.page.goto(`/projects/${key}`);

    // The board: same stored column names, titles and order; the category's words differ.
    for (const page of [english.page, portuguese.page]) {
      await expect(page.getByRole("heading", { level: 2, name: "To do" })).toBeVisible();
    }
    const enBoard = english.page.getByRole("region", { name: "Board", exact: true });
    const ptBoard = portuguese.page.getByRole("region", { name: "Quadro", exact: true });
    await expect(enBoard.getByRole("link", { name: "Alpha second" })).toBeVisible();
    await expect(ptBoard.getByRole("link", { name: "Alpha second" })).toBeVisible();
    expect(await namesIn(portuguese.page, "Quadro", "heading")).toEqual(
      await namesIn(english.page, "Board", "heading"),
    );
    expect(await namesIn(portuguese.page, "Quadro", "link")).toEqual(
      await namesIn(english.page, "Board", "link"),
    );
    expect(await namesIn(english.page, "Board", "link")).toEqual(["Zebra first", "Alpha second"]);
    expect(await namesIn(english.page, "Board", "heading")).toEqual([
      "To do",
      "In progress",
      "Done",
    ]);
    await expect(ptBoard.getByText("Por fazer", { exact: true })).toBeVisible();
    await expect(ptBoard.getByText("Em curso", { exact: true })).toBeVisible();
    await expect(ptBoard.getByRole("button", { name: "Adicionar tarefa" }).first()).toBeVisible();
    await expect(enBoard.getByRole("button", { name: "Add task" }).first()).toBeVisible();
    await expect(portuguese.page.locator("html")).toHaveAttribute("lang", "pt-PT");
    await expect(english.page.locator("html")).toHaveAttribute("lang", "en");

    // The backlog: same titles in the same order; its own words differ.
    await english.page.goto(`/projects/${key}/backlog`);
    await portuguese.page.goto(`/projects/${key}/backlog`);
    await expect(
      english.page.getByRole("button", { name: /^Move to board/ }).first(),
    ).toBeVisible();
    await expect(
      portuguese.page.getByRole("button", { name: /^Mover para o quadro/ }).first(),
    ).toBeVisible();
    expect(await namesIn(portuguese.page, "Backlog", "link")).toEqual(
      await namesIn(english.page, "Backlog", "link"),
    );
    expect(await namesIn(english.page, "Backlog", "link")).toEqual(["Backlog one", "Backlog two"]);
  } finally {
    await manager.close();
    await english.close();
    await portuguese.close();
  }
});
