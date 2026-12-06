import type { Page } from "@playwright/test";

import { E2E_BASE_URL } from "./environment";
import { expect, PASSWORD, test } from "./fixtures";
import { seedAccount } from "./seed";

// WI-179: the profile switch, the document language, another tab, and another person.

function becomeVisible(page: Page): Promise<void> {
  return page.evaluate(() => {
    document.dispatchEvent(new Event("visibilitychange"));
  });
}

test("a Member reads the profile in Português at once, and it follows them to a reload and their other tab, not to anyone else", async ({
  page,
  browser,
}) => {
  // The same person in a second tab, and another person in their own browser.
  const otherTab = await page.context().newPage();
  const someoneElse = await browser.newContext({ baseURL: E2E_BASE_URL });
  try {
    const email = `e2e-${crypto.randomUUID()}@example.com`;
    await seedAccount({ email, password: PASSWORD, role: "member" });
    expect(
      (
        await someoneElse.request.post("/api/v1/auth/sign-in", {
          headers: { Origin: E2E_BASE_URL },
          data: { email, password: PASSWORD },
        })
      ).status(),
    ).toBe(200);
    const theirPage = await someoneElse.newPage();
    await theirPage.goto("/profile");
    await otherTab.goto("/profile");

    await page.goto("/profile");
    await expect(page.locator("html")).toHaveAttribute("lang", "en");
    await expect(page.getByRole("radio", { name: "English" })).toBeChecked();

    await page.getByRole("radio", { name: "Português" }).check();

    await expect(page.getByRole("heading", { level: 1, name: "Perfil" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Guardar nome" })).toBeVisible();
    await expect(page.locator("html")).toHaveAttribute("lang", "pt-PT");
    await expect(page).toHaveTitle(/Perfil/);

    // The account holds it: the first paint of the next request is already Portuguese.
    await page.reload();
    await expect(page.getByRole("heading", { level: 1, name: "Perfil" })).toBeVisible();
    await expect(page.locator("html")).toHaveAttribute("lang", "pt-PT");
    await expect(page.getByRole("radio", { name: "Português" })).toBeChecked();

    // The other tab follows once it is visible again, without a reload.
    await expect(otherTab.getByRole("heading", { level: 1, name: "Profile" })).toBeVisible();
    await becomeVisible(otherTab);
    await expect(otherTab.getByRole("heading", { level: 1, name: "Perfil" })).toBeVisible();
    await expect(otherTab.locator("html")).toHaveAttribute("lang", "pt-PT");

    // Another person's page does not change.
    await becomeVisible(theirPage);
    await theirPage.reload();
    await expect(theirPage.getByRole("heading", { level: 1, name: "Profile" })).toBeVisible();
    await expect(theirPage.locator("html")).toHaveAttribute("lang", "en");

    // And back to English.
    await page.getByRole("radio", { name: "English" }).check();
    await expect(page.getByRole("heading", { level: 1, name: "Profile" })).toBeVisible();
    await expect(page.locator("html")).toHaveAttribute("lang", "en");
  } finally {
    await someoneElse.close();
    await otherTab.close();
  }
});
