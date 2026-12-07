import type { Locator, Page } from "@playwright/test";

import { expect, test } from "./base";
import { E2E_BASE_URL } from "./environment";
import { seedAccount } from "./seed";

// WI-190: one journey through the exit of WT-22. A signed-out page follows the browser; the
// profile switch updates the open page; a stored column name stays while a category label
// changes; the people list shows no one's interface language; the document language matches.

const password = "an e2e interface-language-exit password, long enough";
const headers = { Origin: E2E_BASE_URL };

async function reveal(page: Page, target: Locator): Promise<void> {
  const more = page.getByRole("button", { name: "Carregar mais" });
  await expect(async () => {
    if ((await target.count()) === 0) {
      await expect(more).toBeVisible({ timeout: 1_000 });
      await more.click();
    }
    await expect(target).toBeVisible({ timeout: 1_000 });
  }).toPass({ timeout: 30_000 });
}

test.describe("the interface-language exit journey", () => {
  test.use({ locale: "pt-PT" });

  test("signed-out Português, the profile switch, stored columns and the people list", async ({
    page,
  }) => {
    const id = crypto.randomUUID().slice(0, 8);
    const email = `language-exit-${id}@example.com`;
    const adminName = `Exit admin ${id}`;
    await seedAccount({ email, password, role: "admin", name: adminName });

    // Signed out: the first response is already Portuguese.
    await page.goto("/sign-in");
    await expect(page.locator("html")).toHaveAttribute("lang", "pt-PT");
    await expect(
      page.getByRole("heading", { level: 1, name: "Iniciar sessão no Symdeck" }),
    ).toBeVisible();

    // Sign in leaves the account English (the cookie is not copied on).
    await page.getByLabel("Email").fill(email);
    await page.getByLabel("Palavra-passe").fill(password);
    await page.getByRole("button", { name: "Iniciar sessão" }).click();
    await expect(page).toHaveURL("/");
    await expect(page.locator("html")).toHaveAttribute("lang", "en");

    // The profile switch updates the open page and the document language.
    await page.goto("/profile");
    await expect(page.getByRole("heading", { level: 1, name: "Profile" })).toBeVisible();
    await page.getByRole("radio", { name: "Português" }).check();
    await expect(page.getByRole("heading", { level: 1, name: "Perfil" })).toBeVisible();
    await expect(page.locator("html")).toHaveAttribute("lang", "pt-PT");

    // A project: stored column names stay; category labels follow the language.
    const key = `E${crypto.randomUUID().replace(/-/g, "").slice(0, 7).toUpperCase()}`;
    const name = `Exit ${key}`;
    expect(
      (await page.request.post("/api/v1/projects", { headers, data: { key, name } })).status(),
    ).toBe(201);
    await page.goto(`/projects/${key}/settings`);
    await expect(page.getByRole("heading", { level: 1, name })).toBeVisible();
    const columns = page.getByRole("region", { name: "Colunas" });
    const rows = columns.getByRole("row");
    await expect(rows).toHaveCount(4);
    await expect(rows.nth(1)).toContainText("To do");
    await expect(rows.nth(1)).toContainText("Por fazer");
    await expect(rows.nth(2)).toContainText("In progress");
    await expect(rows.nth(2)).toContainText("Em curso");
    await expect(rows.nth(3)).toContainText("Done");
    await expect(rows.nth(3)).toContainText("Concluído");
    await expect(page.locator("html")).toHaveAttribute("lang", "pt-PT");

    // The people list has no interface-language column.
    await page.goto("/people");
    await expect(page.getByRole("heading", { level: 1, name: "Pessoas" })).toBeVisible();
    await expect(page.getByRole("columnheader", { name: "Interface language" })).toHaveCount(0);
    const person = page.getByRole("row", { name: new RegExp(adminName) });
    await reveal(page, person);
    await expect(person).toContainText(adminName);
    await expect(page.locator("html")).toHaveAttribute("lang", "pt-PT");
  });
});
