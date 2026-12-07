import type { Locator, Page } from "@playwright/test";

import { formatTimestamp } from "@/lib/i18n";

import { expect, test } from "./base";
import { E2E_BASE_URL } from "./environment";
import { seedAccount } from "./seed";

// The shared end-to-end database lists oldest first, fifty at a time, while other tests
// are still creating rows. Page until this one is on screen.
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

// WI-189: an Admin reading Português sees the people, teams and agents pages in Portuguese.
// A person's name, a team's name and an agent's name stay as stored. A timestamp changes
// words. The people list has no interface-language column.

const password = "an e2e people-teams-agents password, long enough";
const headers = { Origin: E2E_BASE_URL };

test("an Admin in Português reads people, teams and agents over stored names", async ({
  browser,
}) => {
  const context = await browser.newContext({ baseURL: E2E_BASE_URL });
  const page = await context.newPage();
  try {
    const id = crypto.randomUUID().slice(0, 8);
    const email = `people-language-${id}@example.com`;
    const adminName = `Admin ${id}`;
    const teamName = `Stored team ${id}`;
    const agentName = `Stored agent ${id}`;
    await seedAccount({ email, password, role: "admin", name: adminName });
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

    const teamResponse = await page.request.post("/api/v1/teams", {
      headers,
      data: { name: teamName },
    });
    expect(teamResponse.status()).toBe(201);
    const team = (await teamResponse.json()) as { id: string };
    const agentResponse = await page.request.post("/api/v1/agents", {
      headers,
      data: { name: agentName, role: "qa_agent", projectIds: null },
    });
    expect(agentResponse.status()).toBe(201);
    const agent = (await agentResponse.json()) as { id: string; createdAt: string };

    await page.goto("/people");
    await expect(page.locator("html")).toHaveAttribute("lang", "pt-PT");
    await expect(page).toHaveTitle(/Pessoas/);
    await expect(page.getByRole("heading", { level: 1, name: "Pessoas" })).toBeVisible();
    await expect(page.getByRole("columnheader", { name: "Pessoa" })).toBeVisible();
    await expect(page.getByRole("columnheader", { name: "Visto pela última vez" })).toBeVisible();
    await expect(page.getByRole("columnheader", { name: "Interface language" })).toHaveCount(0);
    const person = page.getByRole("row", { name: new RegExp(adminName) });
    await reveal(page, person);
    await expect(person).toContainText(adminName);
    await expect(person).toContainText("Ativo");

    await page.goto("/teams");
    await expect(page.getByRole("heading", { level: 1, name: "Equipas" })).toBeVisible();
    const teamLink = page.getByRole("link", { name: teamName });
    await reveal(page, teamLink);
    await page.goto(`/teams/${team.id}`);
    await expect(page.getByRole("heading", { level: 1, name: teamName })).toBeVisible();
    await expect(page.getByRole("link", { name: "Todas as equipas" })).toBeVisible();

    await page.goto("/agents");
    await expect(page.getByRole("heading", { level: 1, name: "Agentes" })).toBeVisible();
    const agentLink = page.getByRole("link", { name: agentName });
    await reveal(page, agentLink);
    await page.goto(`/agents/${agent.id}`);
    await expect(
      page.getByRole("heading", { level: 1, name: new RegExp(agentName) }),
    ).toBeVisible();
    await expect(page.getByText(formatTimestamp("pt-PT", agent.createdAt))).toBeVisible();
    await expect(page.getByText("Todos os projetos")).toBeVisible();
  } finally {
    await context.close();
  }
});
