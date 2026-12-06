import { expect, test } from "./base";
import { E2E_BASE_URL } from "./environment";
import { seedAccount } from "./seed";

// WI-186: a Manager reading Português sees the projects list and a project's settings in
// Portuguese, while the project's name, its stored columns and a label's name stay as stored.

const password = "an e2e projects-language password, long enough";
const headers = { Origin: E2E_BASE_URL };

test("a Manager in Português reads the projects chrome over the stored names", async ({
  browser,
}) => {
  const context = await browser.newContext({ baseURL: E2E_BASE_URL });
  const page = await context.newPage();
  try {
    const id = crypto.randomUUID().slice(0, 8);
    const email = `projects-language-${id}@example.com`;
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

    const key = `P${crypto.randomUUID().replace(/-/g, "").slice(0, 7).toUpperCase()}`;
    const name = `Language ${key}`;
    expect(
      (await page.request.post("/api/v1/projects", { headers, data: { key, name } })).status(),
    ).toBe(201);
    expect(
      (
        await page.request.post(`/api/v1/projects/${key}/labels`, {
          headers,
          data: { name: "Needs design", colour: "red" },
        })
      ).status(),
    ).toBe(201);

    // The list: Portuguese chrome. Other journeys' projects fill its first page, so the
    // project's stored name is checked in its own header below.
    await page.goto("/projects");
    await expect(page.getByRole("heading", { level: 1, name: "Projetos" })).toBeVisible();
    await expect(page.getByRole("columnheader", { name: "Projeto" })).toBeVisible();
    await expect(page.getByRole("columnheader", { name: "Chave" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Novo projeto" })).toBeVisible();
    await expect(page.locator("html")).toHaveAttribute("lang", "pt-PT");
    await expect(page).toHaveTitle(/Projetos/);

    // The settings: Portuguese chrome; the seeded column names and the label as stored.
    await page.goto(`/projects/${key}/settings`);
    await expect(page.getByRole("heading", { level: 1, name })).toBeVisible();
    await expect(page.getByRole("link", { name: "Definições" })).toHaveAttribute(
      "aria-current",
      "page",
    );
    await expect(page.getByRole("heading", { level: 2, name: "Detalhes" })).toBeVisible();
    const columns = page.getByRole("region", { name: "Colunas" });
    const rows = columns.getByRole("row");
    await expect(rows).toHaveCount(4);
    await expect(rows.nth(1)).toContainText("To do");
    await expect(rows.nth(1)).toContainText("Por fazer");
    await expect(rows.nth(2)).toContainText("In progress");
    await expect(rows.nth(2)).toContainText("Em curso");
    await expect(rows.nth(3)).toContainText("Done");
    await expect(rows.nth(3)).toContainText("Concluído");
    const labels = page.getByRole("region", { name: "Etiquetas" });
    await expect(labels.getByText("Needs design", { exact: true })).toBeVisible();
    await expect(labels.getByText("Vermelho", { exact: true })).toBeVisible();
    await expect(page).toHaveTitle(/Definições do projeto/);
  } finally {
    await context.close();
  }
});
