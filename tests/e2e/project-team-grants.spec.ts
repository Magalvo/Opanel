import type { Page } from "@playwright/test";

import { accountSummarySchema } from "@/lib/schemas/auth";
import { projectSchema } from "@/lib/schemas/projects";
import { teamSchema } from "@/lib/schemas/teams";

import { expect, test } from "./base";
import { E2E_BASE_URL } from "./environment";
import { showEveryProject } from "./paged-lists";
import { seedAccount } from "./seed";

const headers = { Origin: E2E_BASE_URL };
const password = "an e2e project team grants password";

async function signIn(page: Page, key: string, role: "manager" | "member") {
  const email = `team-grants-${role}-${key.toLowerCase()}@example.com`;
  await seedAccount({ email, password, role, name: `${role} ${key}` });
  const response = await page.request.post("/api/v1/auth/sign-in", {
    headers,
    data: { email, password },
  });
  expect(response.status()).toBe(200);
  return accountSummarySchema.parse(await response.json());
}

test("a Manager grants and removes a team's access from project settings", async ({
  page,
  browser,
}) => {
  const key = `P${crypto.randomUUID().slice(0, 7).toUpperCase()}`;
  const projectName = `Team project ${key}`;
  const teamName = `Frontend ${key}`;
  const memberContext = await browser.newContext({ baseURL: E2E_BASE_URL });
  try {
    const member = await memberContext.newPage();
    const account = await signIn(member, key, "member");
    await signIn(page, key, "manager");
    const publicKey = `O${key.slice(1)}`;
    const publicProject = await page.request.post("/api/v1/projects", {
      headers,
      data: { key: publicKey, name: publicKey },
    });
    expect(publicProject.status()).toBe(201);
    const teamResponse = await page.request.post("/api/v1/teams", {
      headers,
      data: { name: teamName },
    });
    expect(teamResponse.status()).toBe(201);
    const team = teamSchema.parse(await teamResponse.json());
    const add = await page.request.post(`/api/v1/teams/${team.id}/members`, {
      headers,
      data: { accountId: account.id },
    });
    expect(add.status()).toBe(200);
    const created = await page.request.post("/api/v1/projects", {
      headers,
      data: { key, name: projectName, visibility: "restricted" },
    });
    expect(created.status()).toBe(201);
    expect(projectSchema.parse(await created.json()).key).toBe(key);

    await page.goto(`/projects/${key}/settings`);
    const access = page.getByRole("region", { name: "Project access" });
    const picker = access.getByLabel("Team to grant access");
    await expect(picker.locator("option", { hasText: teamName })).toHaveCount(1);
    await picker.selectOption({ label: teamName });
    await access.getByRole("button", { name: "Grant team access" }).click();
    const revoke = access.getByRole("button", { name: `Remove team access for ${teamName}` });
    await expect(revoke).toBeVisible();

    await member.goto("/projects");
    await showEveryProject(member);
    const projectLink = member.getByRole("link", { name: projectName, exact: true });
    const connected = member.waitForResponse(
      (response) => response.url().endsWith("/events") && response.status() === 200,
    );
    await projectLink.click();
    await connected;
    await expect(member.getByRole("heading", { name: projectName, exact: true })).toBeVisible();

    await revoke.click();
    await expect(revoke).toHaveCount(0);
    await expect(member.getByText("This project does not exist.")).toBeVisible();
    await member.goto("/projects");
    await showEveryProject(member);
    await expect(member.getByRole("link", { name: publicKey, exact: true })).toBeVisible();
    await expect(projectLink).toHaveCount(0);
  } finally {
    await memberContext.close();
  }
});
