import { formatCalendarDate } from "@/lib/i18n";

import { expect, test } from "./base";
import { E2E_BASE_URL } from "./environment";
import { seedAccount } from "./seed";

// WI-187: a Manager reading Português sees the epics page in Portuguese. The epic's title
// stays as stored, and its dates change words without changing the calendar day.

const password = "an e2e epics-language password, long enough";
const headers = { Origin: E2E_BASE_URL };

test("a Manager in Português reads the epics chrome over the stored title", async ({ browser }) => {
  const context = await browser.newContext({ baseURL: E2E_BASE_URL });
  const page = await context.newPage();
  try {
    const id = crypto.randomUUID().slice(0, 8);
    const email = `epics-language-${id}@example.com`;
    await seedAccount({ email, password, role: "manager", name: `Manager ${id}` });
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

    const key = `E${crypto.randomUUID().replace(/-/g, "").slice(0, 7).toUpperCase()}`;
    const title = `Stored epic ${id}`;
    expect(
      (
        await page.request.post("/api/v1/projects", {
          headers,
          data: { key, name: `Epics ${key}` },
        })
      ).status(),
    ).toBe(201);
    expect(
      (
        await page.request.post(`/api/v1/projects/${key}/epics`, {
          headers,
          data: { title, startDate: "2026-11-01", targetDate: "2026-12-01" },
        })
      ).status(),
    ).toBe(201);

    await page.goto(`/projects/${key}/epics`);
    await expect(page.locator("html")).toHaveAttribute("lang", "pt-PT");
    await expect(page).toHaveTitle(/Épicos/);
    await expect(page.getByRole("link", { name: "Épicos" })).toHaveAttribute(
      "aria-current",
      "page",
    );
    await expect(page.getByLabel("Mostrar", { exact: true })).toBeVisible();
    await expect(page.getByRole("columnheader", { name: "Título" })).toBeVisible();
    await expect(page.getByRole("columnheader", { name: "Alvo" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Novo épico" })).toBeVisible();
    const row = page.getByRole("row", { name: new RegExp(title) });
    await expect(row.getByRole("button", { name: title })).toBeVisible();
    await expect(row).toContainText("Aberto");
    await expect(row).toContainText(formatCalendarDate("pt-PT", "2026-11-01"));
    await expect(row).toContainText(formatCalendarDate("pt-PT", "2026-12-01"));
    await expect(row).not.toContainText("2026-11-01");
  } finally {
    await context.close();
  }
});
