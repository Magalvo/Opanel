import type { Page } from "@playwright/test";

import { accountSummarySchema } from "@/lib/schemas/auth";

import { expect, test } from "./base";
import { E2E_BASE_URL } from "./environment";
import { showEveryProject } from "./paged-lists";
import { seedAccount } from "./seed";

const password = "an e2e projects password, long";
const headers = { Origin: E2E_BASE_URL };

async function signInAs(page: Page, role: "admin" | "manager" | "viewer") {
  const id = crypto.randomUUID().slice(0, 8);
  const email = `${role}-${id}@example.com`;
  await seedAccount({ email, password, role, name: `${role} ${id}` });
  const response = await page.request.post("/api/v1/auth/sign-in", {
    headers,
    data: { email, password },
  });
  expect(response.status()).toBe(200);
  return accountSummarySchema.parse(await response.json());
}

/** A key no other test of the run uses: "P" and seven random letters and digits. */
function uniqueKey(): string {
  return `P${crypto.randomUUID().replace(/-/g, "").slice(0, 7).toUpperCase()}`;
}

async function createProjectThroughApi(page: Page, key: string, name = key): Promise<void> {
  const response = await page.request.post("/api/v1/projects", {
    headers,
    data: { key, name },
  });
  expect(response.status()).toBe(201);
}

test("a Manager creates a project, edits it and its columns, and archives it", async ({ page }) => {
  await signInAs(page, "manager");
  const key = uniqueKey();

  await page.goto("/");
  const main = page.getByRole("navigation", { name: "Main" });
  await main.getByRole("link", { name: "Projects" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Projects" })).toBeVisible();

  await page.getByRole("button", { name: "New project" }).click();
  const dialog = page.getByRole("dialog", { name: "New project" });
  await dialog.getByLabel("Key").fill(key.toLowerCase());
  await dialog.getByLabel("Name").fill(`Project ${key}`);
  await dialog.getByLabel("Visibility").selectOption("organization");
  await dialog.getByRole("button", { name: "Create project" }).click();
  await expect(page).toHaveURL(new RegExp(`/projects/${key}$`));
  await expect(page.getByRole("heading", { level: 1, name: `Project ${key}` })).toBeVisible();

  await page
    .getByRole("navigation", { name: "Project" })
    .getByRole("link", { name: "Settings" })
    .click();
  await expect(page).toHaveURL(new RegExp(`/projects/${key}/settings$`));

  const details = page.getByRole("region", { name: "Details" });
  await details.getByLabel("Description").fill("What we build.");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByRole("status")).toContainText("Saved.");

  await page.getByRole("button", { name: "Add column" }).click();
  const add = page.getByRole("dialog", { name: "Add a column" });
  await add.getByLabel("Name").fill("Review");
  await add.getByLabel("Category").selectOption({ label: "In progress" });
  await add.getByRole("button", { name: "Add column" }).click();
  const columns = page.getByRole("region", { name: "Columns" });
  await expect(columns.getByRole("row", { name: /Review/ })).toBeVisible();

  await page.getByRole("button", { name: "Move Review up" }).click();
  await expect(columns.getByRole("row").nth(3)).toContainText("Review");

  await page.getByRole("button", { name: "Edit Review" }).click();
  const edit = page.getByRole("dialog", { name: "Edit column" });
  await edit.getByLabel("Name").fill("Code review");
  await edit.getByRole("button", { name: "Save" }).click();
  await expect(columns.getByRole("row", { name: /Code review/ })).toBeVisible();

  await page.getByRole("button", { name: "Delete Code review" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Delete" }).click();
  await expect(columns.getByRole("row", { name: /Code review/ })).toHaveCount(0);

  await page.getByRole("button", { name: "Delete Done" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Delete" }).click();
  await expect(page.getByRole("status")).toContainText("A project needs at least one Done column.");

  await page.getByRole("button", { name: "Archive project" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Archive" }).click();
  await expect(page.getByText("This project is archived, so it is read-only.")).toBeVisible();
  await page.goto("/projects?view=archived");
  await expect(page.getByRole("link", { name: `Project ${key}` })).toBeVisible();

  await page.goto(`/projects/${key}/settings`);
  await page.getByRole("button", { name: "Unarchive project" }).click();
  await expect(page.getByRole("status")).toContainText(`${key} was unarchived.`);
});

test("a deleted task is restored from the settings page", async ({ page }) => {
  await signInAs(page, "manager");
  const key = uniqueKey();
  await createProjectThroughApi(page, key);
  const created = await page.request.post(`/api/v1/projects/${key}/tasks`, {
    headers,
    data: { title: "Brought back" },
  });
  expect(created.status()).toBe(201);
  expect((await page.request.delete(`/api/v1/tasks/${key}-1`, { headers })).status()).toBe(204);

  await page.goto(`/projects/${key}/settings`);
  await page.getByRole("button", { name: `Restore ${key}-1` }).click();
  await expect(page.getByRole("status")).toContainText(`${key}-1 was restored to To do.`);

  expect((await page.request.get(`/api/v1/tasks/${key}-1`)).status()).toBe(200);
});

test("a Manager sets the triage team and a layer's team in the settings (WS-092)", async ({
  page,
}) => {
  await signInAs(page, "manager");
  const key = uniqueKey();
  await createProjectThroughApi(page, key);
  const teamIds: Record<string, string> = {};
  for (const name of [`Triage ${key}`, `Web ${key}`]) {
    const created = await page.request.post("/api/v1/teams", { headers, data: { name } });
    expect(created.status()).toBe(201);
    teamIds[name] = ((await created.json()) as { id: string }).id;
  }

  await page.goto(`/projects/${key}/settings`);
  const triage = page.getByRole("region", { name: "Triage" });
  await triage.getByLabel("Triage team").selectOption({ label: `Triage ${key}` });
  await triage.getByLabel("Frontend").selectOption({ label: `Web ${key}` });
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByRole("status")).toContainText("Saved.");

  await page.reload();
  await expect(triage.getByLabel("Triage team")).toHaveValue(teamIds[`Triage ${key}`] ?? "");
  await expect(triage.getByLabel("Frontend")).toHaveValue(teamIds[`Web ${key}`] ?? "");
  await expect(triage.getByLabel("API")).toHaveValue("");

  const settings = await page.request.get(`/api/v1/projects/${key}/triage`);
  expect(await settings.json()).toMatchObject({
    triageTeamId: teamIds[`Triage ${key}`],
    rules: { frontend: teamIds[`Web ${key}`], api: null, backend: null },
  });
});

test("a Manager changes the name and the API layer's team, and one Save stores both (WS-199)", async ({
  page,
}) => {
  await signInAs(page, "manager");
  const key = uniqueKey();
  await createProjectThroughApi(page, key);
  const created = await page.request.post("/api/v1/teams", {
    headers,
    data: { name: `Platform ${key}` },
  });
  expect(created.status()).toBe(201);
  const platformId = ((await created.json()) as { id: string }).id;

  await page.goto(`/projects/${key}/settings`);
  const save = page.getByRole("button", { name: "Save", exact: true });
  await expect(save).toBeDisabled();
  await page.getByRole("region", { name: "Details" }).getByLabel("Name").fill(`Renamed ${key}`);
  await page
    .getByRole("region", { name: "Triage" })
    .getByLabel("API")
    .selectOption({ label: `Platform ${key}` });
  await save.click();
  await expect(page.getByRole("status")).toContainText("Saved.");
  await expect(save).toBeDisabled();

  const project = await page.request.get(`/api/v1/projects/${key}`);
  expect(await project.json()).toMatchObject({ name: `Renamed ${key}` });
  const triage = await page.request.get(`/api/v1/projects/${key}/triage`);
  expect(await triage.json()).toMatchObject({ rules: { api: platformId } });
});

test("a restricted project appears for its audience and leaves an open board after revocation", async ({
  page,
  browser,
}) => {
  await signInAs(page, "manager");
  const key = uniqueKey();
  const projectName = `Restricted ${key}`;
  const publicKey = uniqueKey();
  await createProjectThroughApi(page, publicKey);
  const recipientName = `Recipient ${key}`;
  const email = `recipient-${key.toLowerCase()}@example.com`;
  await seedAccount({ email, password, role: "viewer", name: recipientName });
  const grantedContext = await browser.newContext({ baseURL: E2E_BASE_URL });
  const deniedContext = await browser.newContext({ baseURL: E2E_BASE_URL });
  try {
    const recipient = await grantedContext.newPage();
    const outsider = await deniedContext.newPage();
    expect(
      (
        await recipient.request.post("/api/v1/auth/sign-in", { headers, data: { email, password } })
      ).status(),
    ).toBe(200);
    await signInAs(outsider, "viewer");

    await page.goto("/projects");
    await page.getByRole("button", { name: "New project" }).click();
    const dialog = page.getByRole("dialog", { name: "New project" });
    await dialog.getByLabel("Key").fill(key);
    await dialog.getByLabel("Name").fill(projectName);
    await dialog.getByLabel("Visibility").selectOption("restricted");
    await dialog.getByLabel("Find a person").fill(recipientName);
    await dialog.getByRole("button", { name: `Grant access to ${recipientName}` }).click();
    await dialog.getByRole("button", { name: "Create project" }).click();
    await expect(page.getByRole("heading", { name: projectName, exact: true })).toBeVisible();

    await recipient.goto("/projects");
    await showEveryProject(recipient);
    const allowed = recipient.getByRole("link", { name: projectName, exact: true });
    const connected = recipient.waitForResponse(
      (response) => response.url().endsWith("/events") && response.status() === 200,
    );
    await allowed.click();
    await connected;
    await expect(recipient.getByRole("heading", { name: projectName, exact: true })).toBeVisible();

    await outsider.goto(`/projects/${key}`);
    await expect(outsider.getByText("This project does not exist.")).toBeVisible();
    await outsider.goto("/projects");
    // Every page, so that the absent link is absent from the whole list, not only page one.
    await showEveryProject(outsider);
    await expect(outsider.getByRole("link", { name: publicKey, exact: true })).toBeVisible();
    await expect(outsider.getByRole("link", { name: projectName, exact: true })).toHaveCount(0);

    const sent = await page.request.post(`/api/v1/projects/${key}/tasks`, {
      headers,
      data: { title: `Live work ${key}` },
    });
    expect(sent.status()).toBe(201);
    await expect(recipient.getByText(`Live work ${key}`, { exact: true })).toBeVisible();

    await outsider.goto("/tasks");
    const searched = outsider.waitForResponse(
      (response) => new URL(response.url()).searchParams.get("q") === `Live work ${key}`,
    );
    await outsider.getByLabel("Search tasks").fill(`Live work ${key}`);
    expect((await searched).ok()).toBe(true);
    await expect(outsider.getByText(`Live work ${key}`, { exact: true })).toHaveCount(0);

    await page.goto(`/projects/${key}/settings`);
    const access = page.getByRole("region", { name: "Project access" });
    await access.getByRole("button", { name: `Remove access for ${recipientName}` }).click();
    await expect(recipient.getByText("This project does not exist.")).toBeVisible();
    await expect(recipient.getByText(`Live work ${key}`, { exact: true })).toHaveCount(0);
  } finally {
    await Promise.all([grantedContext.close(), deniedContext.close()]);
  }
});

test("an Admin recovers project grant management for an active Manager", async ({
  page,
  browser,
}) => {
  const departed = await browser.newPage({ baseURL: E2E_BASE_URL });
  const recipient = await browser.newPage({ baseURL: E2E_BASE_URL });
  try {
    const formerManager = await signInAs(departed, "manager");
    const newManager = await signInAs(recipient, "manager");
    const admin = await signInAs(page, "admin");
    const key = uniqueKey();
    const name = `Recover ${key}`;
    const created = await departed.request.post("/api/v1/projects", {
      headers,
      data: { key, name, visibility: "restricted", description: "Private project description" },
    });
    expect(created.status()).toBe(201);
    const deactivated = await page.request.patch(`/api/v1/accounts/${formerManager.id}`, {
      headers,
      data: { active: false },
    });
    expect(deactivated.status()).toBe(200);

    await recipient.goto("/projects");
    await expect(recipient.getByRole("link", { name: "Recover project access" })).toHaveCount(0);
    await page.goto("/projects");
    await page.getByRole("link", { name: "Recover project access" }).click();
    const row = page.getByRole("row", { name: new RegExp(name) });
    await row.getByRole("button", { name: "Recover" }).click();
    const dialog = page.getByRole("dialog", { name: "Recover project access" });
    await dialog.getByLabel("Manager").selectOption(newManager.id);
    await expect(dialog.getByText(/direct project access/)).toBeVisible();
    await dialog.getByRole("button", { name: "Restore grant management" }).click();
    await expect(page.getByRole("status")).toContainText("Grant management restored");
    await expect(row).toHaveCount(0);

    await page.goto(`/projects/${key}`);
    await expect(page.getByText("This project does not exist.")).toBeVisible();
    await recipient.goto(`/projects/${key}/settings`);
    await expect(recipient.getByRole("heading", { name, exact: true })).toBeVisible();
    const grants = recipient.getByRole("region", { name: "Project access" });
    await grants.getByLabel("Find a person").fill(admin.name);
    await grants.getByRole("button", { name: `Grant access to ${admin.name}` }).click();
    await expect(
      grants.getByRole("button", { name: `Remove access for ${admin.name}` }),
    ).toBeVisible();
    await page.goto(`/projects/${key}`);
    await expect(page.getByRole("heading", { name, exact: true })).toBeVisible();
  } finally {
    await Promise.all([departed.close(), recipient.close()]);
  }
});

test("a Viewer sees projects but no New project, no Settings, and not the settings page", async ({
  page,
  browser,
}) => {
  const manager = await browser.newPage({ baseURL: E2E_BASE_URL });
  await signInAs(manager, "manager");
  const key = uniqueKey();
  await createProjectThroughApi(manager, key, `Viewed ${key}`);
  await manager.close();
  await signInAs(page, "viewer");

  await page.goto("/projects");
  await expect(page.getByRole("heading", { level: 1, name: "Projects" })).toBeVisible();
  await expect(page.getByRole("table")).toBeVisible();
  await showEveryProject(page);
  await expect(page.getByRole("link", { name: `Viewed ${key}` })).toBeVisible();
  await expect(page.getByRole("button", { name: "New project" })).toHaveCount(0);

  await page.goto(`/projects/${key}`);
  await expect(page.getByRole("heading", { level: 1, name: `Viewed ${key}` })).toBeVisible();
  // Scoped to the project tabs and exact: a page-wide substring match would also count a
  // task card whose title contains "Settings" (WI-085).
  const projectNav = page.getByRole("navigation", { name: "Project" });
  await expect(projectNav.getByRole("link", { name: "Board", exact: true })).toBeVisible();
  await expect(projectNav.getByRole("link", { name: "Settings", exact: true })).toHaveCount(0);

  // A not-found page. Its status stays 200 because the response is already streaming when
  // the settings page refuses (the project layout comes first), so Next.js marks it
  // noindex instead (WS-036, "Deviations").
  await page.goto(`/projects/${key}/settings`);
  await expect(page.getByRole("heading", { level: 1, name: "Page not found" })).toBeVisible();
  await expect(page.locator('meta[name="robots"][content="noindex"]')).toHaveCount(1);
  await expect(page.getByRole("region", { name: "Details" })).toHaveCount(0);
});

test("at phone width the projects pages have no horizontal page scroll", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 800 });
  await signInAs(page, "manager");
  const key = uniqueKey();
  await createProjectThroughApi(
    page,
    key,
    `A project with a rather long name ${crypto.randomUUID()}`,
  );

  for (const path of ["/projects", `/projects/${key}`, `/projects/${key}/settings`]) {
    await page.goto(path);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow, path).toBeLessThanOrEqual(0);
  }
});

test("closing a settings dialog returns the focus to the button that opened it (WS-129)", async ({
  page,
}) => {
  await signInAs(page, "manager");
  const key = uniqueKey();
  await createProjectThroughApi(page, key);
  await page.goto(`/projects/${key}/settings`);
  const columns = page.getByRole("region", { name: "Columns" });
  await expect(columns.getByRole("row", { name: /Done/ })).toBeVisible();
  const addColumn = columns.getByRole("button", { name: "Add column" });

  await addColumn.focus();
  await page.keyboard.press("Enter");
  const add = page.getByRole("dialog", { name: "Add a column" });
  await expect(add).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(add).toBeHidden();
  await expect(addColumn).toBeFocused();

  await page.keyboard.press("Enter");
  await add.getByLabel("Name").fill("Review");
  await page.keyboard.press("Enter");
  await expect(columns.getByRole("row", { name: /Review/ })).toBeVisible();
  await expect(addColumn).toBeFocused();

  const editReview = page.getByRole("button", { name: "Edit Review" });
  await editReview.focus();
  await page.keyboard.press("Enter");
  const edit = page.getByRole("dialog", { name: "Edit column" });
  await edit.getByLabel("Name").fill("Code review");
  await page.keyboard.press("Enter");
  await expect(columns.getByRole("row", { name: /Code review/ })).toBeVisible();
  await expect(page.getByRole("button", { name: "Edit Code review" })).toBeFocused();

  await page.getByRole("button", { name: "Delete Code review" }).focus();
  await page.keyboard.press("Enter");
  const confirmation = page.getByRole("alertdialog");
  await confirmation.getByRole("button", { name: "Delete" }).focus();
  await page.keyboard.press("Enter");
  await expect(columns.getByRole("row", { name: /Code review/ })).toHaveCount(0);
  await expect(addColumn).toBeFocused();
});
