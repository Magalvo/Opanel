// A person hides and shows board columns for themself (WS-227 test plan 8 and 9).
import { type Page } from "@playwright/test";

import { expect, test } from "./base";
import { E2E_BASE_URL } from "./environment";
import { seedAccount } from "./seed";

const password = "an e2e hidden-columns password, long enough";
const headers = { Origin: E2E_BASE_URL };

async function signInAs(page: Page, role: "manager" | "member"): Promise<void> {
  const id = crypto.randomUUID().slice(0, 8);
  const email = `hidden-${role}-${id}@example.com`;
  await seedAccount({ email, password, role, name: `${role} ${id}` });
  const response = await page.request.post("/api/v1/auth/sign-in", {
    headers,
    data: { email, password },
  });
  expect(response.status()).toBe(200);
}

async function newPerson(page: Page, role: "manager" | "member"): Promise<Page> {
  const other = await page.context().browser()?.newPage({ baseURL: E2E_BASE_URL });
  if (!other) throw new Error("no browser");
  await signInAs(other, role);
  return other;
}

/** A Manager, in a page of its own, creates a project with the three default columns. */
async function project(page: Page): Promise<string> {
  const manager = await newPerson(page, "manager");
  const key = `H${crypto.randomUUID().replace(/-/g, "").slice(0, 7).toUpperCase()}`;
  const response = await manager.request.post("/api/v1/projects", {
    headers,
    data: { key, name: `Hidden ${key}` },
  });
  expect(response.status()).toBe(201);
  await manager.close();
  return key;
}

/** The names of the columns the board draws, in order. */
function drawn(page: Page) {
  return page
    .getByRole("region", { name: "Board", exact: true })
    .getByRole("heading", { level: 2 });
}

function saved(page: Page) {
  return page.waitForResponse(
    (response) =>
      response.url().endsWith("/hidden-columns") && response.request().method() === "PUT",
  );
}

test("a hidden column stays hidden for its person only, after a reload", async ({ page }) => {
  await signInAs(page, "member");
  const key = await project(page);
  await page.goto(`/projects/${key}`);
  await expect(drawn(page)).toHaveText(["To do", "In progress", "Done"]);

  await page.getByRole("button", { name: "Columns" }).click();
  const save = saved(page);
  await page.getByRole("menuitemcheckbox", { name: "In progress" }).click();
  expect((await save).status()).toBe(200);
  await page.keyboard.press("Escape");
  await expect(drawn(page)).toHaveText(["To do", "Done"]);

  await page.reload();
  await expect(drawn(page)).toHaveText(["To do", "Done"]);
  await expect(page.getByRole("button", { name: "Columns (1 hidden)" })).toBeVisible();

  const colleague = await newPerson(page, "member");
  await colleague.goto(`/projects/${key}`);
  await expect(drawn(colleague)).toHaveText(["To do", "In progress", "Done"]);
  const columns = await colleague.request.get(`/api/v1/projects/${key}/columns`);
  expect(((await columns.json()) as { items: unknown[] }).items).toHaveLength(3);
  await colleague.close();
});

test("by keyboard at a narrow width, columns come back in board order and one stays", async ({
  page,
}) => {
  await page.setViewportSize({ width: 400, height: 800 });
  await signInAs(page, "member");
  const key = await project(page);
  await page.goto(`/projects/${key}`);
  await expect(drawn(page)).toHaveText(["To do", "In progress", "Done"]);

  const button = page.getByRole("button", { name: /^Columns/ });
  await button.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("menuitemcheckbox", { name: "To do" })).toBeFocused();
  let save = saved(page);
  await page.keyboard.press("Enter");
  await save;
  await page.keyboard.press("ArrowDown");
  await expect(page.getByRole("menuitemcheckbox", { name: "In progress" })).toBeFocused();
  save = saved(page);
  await page.keyboard.press("Enter");
  await save;
  await expect(page.getByRole("menuitemcheckbox", { name: "Done" })).toHaveAttribute(
    "aria-disabled",
    "true",
  );
  await page.keyboard.press("Escape");
  await expect(drawn(page)).toHaveText(["Done"]);

  await expect(button).toBeFocused();
  await page.keyboard.press("Enter");
  await page.keyboard.press("ArrowDown");
  await expect(page.getByRole("menuitemcheckbox", { name: "In progress" })).toBeFocused();
  save = saved(page);
  await page.keyboard.press("Enter");
  await save;
  await page.keyboard.press("Escape");
  await expect(drawn(page)).toHaveText(["In progress", "Done"]);

  await page.keyboard.press("Enter");
  await expect(page.getByRole("menuitemcheckbox", { name: "To do" })).toBeFocused();
  save = saved(page);
  await page.keyboard.press("Enter");
  await save;
  await page.keyboard.press("Escape");
  await expect(drawn(page)).toHaveText(["To do", "In progress", "Done"]);
});
