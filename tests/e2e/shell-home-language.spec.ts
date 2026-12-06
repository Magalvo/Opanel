// The shell and the home in the interface language (WS-181 test 5).
import { formatCalendarDate } from "@/lib/i18n";

import { expect, test } from "./base";
import { E2E_BASE_URL } from "./environment";
import { seedAccount } from "./seed";

const headers = { Origin: E2E_BASE_URL };
const password = "an e2e shell language password";

test("a person whose interface language is Português reads the shell and the home in it, with stored text as stored", async ({
  page,
}) => {
  const suffix = crypto.randomUUID().replace(/-/g, "").slice(0, 6).toUpperCase();
  const email = `shell-language-${suffix.toLowerCase()}@example.com`;
  const name = `Língua Ada ${suffix}`;
  await seedAccount({ email, password, role: "admin", name });
  expect(
    (
      await page.request.post("/api/v1/auth/sign-in", { headers, data: { email, password } })
    ).status(),
  ).toBe(200);

  const key = `L${suffix}`;
  const projectName = `Project as stored ${suffix}`;
  expect(
    (
      await page.request.post("/api/v1/projects", { headers, data: { key, name: projectName } })
    ).status(),
  ).toBe(201);
  const me = (await (await page.request.get("/api/v1/me")).json()) as { id: string };
  expect(
    (
      await page.request.post(`/api/v1/projects/${key}/tasks`, {
        headers,
        data: { title: "Write the guide", assigneeAccountId: me.id, dueDate: "2099-01-01" },
      })
    ).status(),
  ).toBe(201);
  expect(
    (
      await page.request.patch("/api/v1/me", { headers, data: { interfaceLanguage: "pt-PT" } })
    ).status(),
  ).toBe(200);

  await page.goto("/");

  // The first paint is the account's language: the document, the title and the heading.
  await expect(page.locator("html")).toHaveAttribute("lang", "pt-PT");
  await expect(page).toHaveTitle(/Início/);
  await expect(page.getByRole("heading", { level: 1, name: "Início" })).toBeVisible();

  const nav = page.getByRole("navigation", { name: "Principal" });
  await expect(nav.getByRole("link", { name: "Projetos" })).toBeVisible();
  await expect(nav.getByRole("link", { name: "Tarefas" })).toBeVisible();
  await expect(nav.getByRole("link", { name: "Equipas" })).toBeVisible();
  await expect(nav.getByRole("link", { name: "Pessoas" })).toBeVisible();

  // Stored text stays as written; the due date's words follow the language.
  const open = page.getByRole("region", { name: "Tarefas abertas" });
  await expect(open.getByText("Write the guide")).toBeVisible();
  await expect(open.getByText(projectName)).toBeVisible();
  await expect(open.getByText(`Prazo: ${formatCalendarDate("pt-PT", "2099-01-01")}`)).toBeVisible();
  const recent = page.getByRole("region", { name: "Projetos recentes" });
  await expect(recent.getByRole("link", { name: projectName })).toBeVisible();

  await page.getByRole("button", { name: /^Menu da conta/ }).click();
  const menu = page.getByRole("menu");
  await expect(menu.getByText(name)).toBeVisible();
  await expect(menu.getByText("Administrador")).toBeVisible();
  await expect(menu.getByRole("menuitem", { name: "Perfil" })).toBeVisible();
  await expect(menu.getByRole("menuitem", { name: "Terminar sessão" })).toBeVisible();
});
