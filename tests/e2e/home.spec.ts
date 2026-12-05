// The home dashboard (WS-173 tests 7 and 8).
import type { Page } from "@playwright/test";

import { dayBefore, localDate } from "@/components/task/due-date";

import { expect, test } from "./base";
import { E2E_BASE_URL } from "./environment";
import { seedAccount } from "./seed";

const headers = { Origin: E2E_BASE_URL };
const password = "an e2e home dashboard password";

async function signIn(page: Page, name: string): Promise<string> {
  const email = `${name.toLowerCase().replace(/ /g, "-")}@example.com`;
  await seedAccount({ email, password, role: "admin", name });
  expect(
    (
      await page.request.post("/api/v1/auth/sign-in", { headers, data: { email, password } })
    ).status(),
  ).toBe(200);
  return email;
}

async function expectCreated(page: Page, path: string, data: unknown): Promise<void> {
  expect((await page.request.post(path, { headers, data })).status(), `POST ${path}`).toBe(201);
}

test("shows your open work, what is overdue, bugs no one has taken, and recent projects (WS-173 test 7)", async ({
  page,
  playwright,
}) => {
  const suffix = crypto.randomUUID().replace(/-/g, "").slice(0, 6).toUpperCase();
  const admin = `Home Ada ${suffix}`;
  const other = `Home Other ${suffix}`;
  const botName = `Home bot ${suffix}`;
  const older = `A${suffix}`;
  const newer = `B${suffix}`;
  await signIn(page, admin);
  await seedAccount({
    email: `${other.toLowerCase().replace(/ /g, "-")}@example.com`,
    password,
    role: "member",
    name: other,
  });

  await expectCreated(page, "/api/v1/projects", { key: older, name: `Older ${suffix}` });
  const me = (await (await page.request.get("/api/v1/me")).json()) as { id: string };
  const people = (await (
    await page.request.get(`/api/v1/people?q=${encodeURIComponent(other)}`)
  ).json()) as { items: { id: string; name: string }[] };
  const someone = people.items.find((person) => person.name === other);
  if (someone === undefined) throw new Error("the other person is missing");
  const columns = (await (await page.request.get(`/api/v1/projects/${older}/columns`)).json()) as {
    items: { id: string; category: string }[];
  };
  const done = columns.items.find((column) => column.category === "done");
  if (done === undefined) throw new Error("no done column");

  await expectCreated(page, `/api/v1/projects/${older}/tasks`, {
    title: "Write the guide",
    assigneeAccountId: me.id,
    dueDate: "2099-01-01",
  });
  await expectCreated(page, `/api/v1/projects/${older}/tasks`, {
    title: "Fix the leak",
    assigneeAccountId: me.id,
    dueDate: "2020-01-01",
  });
  await expectCreated(page, `/api/v1/projects/${older}/tasks`, {
    title: "Shipped already",
    assigneeAccountId: me.id,
    dueDate: "2020-01-01",
    columnId: done.id,
  });
  await expectCreated(page, `/api/v1/projects/${older}/tasks`, {
    title: "Held by someone else",
    assigneeAccountId: someone.id,
    dueDate: "2099-01-01",
  });

  const madeAgent = await page.request.post("/api/v1/agents", {
    headers,
    data: { name: botName, role: "worker_agent", projectIds: null },
  });
  expect(madeAgent.status()).toBe(201);
  const agentId = ((await madeAgent.json()) as { id: string }).id;
  const madeToken = await page.request.post(`/api/v1/agents/${agentId}/tokens`, {
    headers,
    data: { name: "Home" },
  });
  expect(madeToken.status()).toBe(201);
  const { token } = (await madeToken.json()) as { token: string };
  const agent = await playwright.request.newContext({
    baseURL: E2E_BASE_URL,
    extraHTTPHeaders: { Authorization: `Bearer ${token}` },
  });
  // Created last, so it is among the newest projects even while other tests create theirs.
  await expectCreated(page, "/api/v1/projects", { key: newer, name: `Newer ${suffix}` });
  const bugTitle = `Checkout ${suffix}`;
  try {
    expect(
      (
        await agent.post(`/api/v1/projects/${older}/tasks`, {
          data: { title: bugTitle, type: "bug" },
        })
      ).status(),
    ).toBe(201);
  } finally {
    await agent.dispose();
  }
  await page.goto("/");
  await expect(page).toHaveTitle("Home");

  const open = page.getByRole("region", { name: "Open tasks" });
  await expect(open.getByText("Write the guide")).toBeVisible();
  await expect(open.getByText("Fix the leak")).toBeVisible();
  await expect(open.getByText("Shipped already")).toHaveCount(0);
  await expect(open.getByText("Held by someone else")).toHaveCount(0);
  await expect(open.getByText("2 open tasks", { exact: true })).toBeVisible();
  await expect(open.getByText(admin).first()).toBeVisible();
  await expect(open.locator("[data-avatar]").first()).toBeVisible();
  await expect(open.getByRole("link", { name: "Open tasks" })).toHaveAttribute(
    "href",
    "/tasks?done=false&assigneeAccountId=me",
  );

  const dueTo = dayBefore(localDate(new Date()));
  const overdue = page.getByRole("region", { name: "Overdue" });
  await expect(overdue.getByText("Fix the leak")).toBeVisible();
  await expect(overdue.getByText("Write the guide")).toHaveCount(0);
  await expect(overdue.getByText("1 overdue task", { exact: true })).toBeVisible();
  await expect(overdue.getByRole("link", { name: "Overdue" })).toHaveAttribute(
    "href",
    `/tasks?done=false&assigneeAccountId=me&dueTo=${dueTo}&sort=dueDate`,
  );

  const bugs = page.getByRole("region", { name: "Unpicked bugs" });
  // Other tests file bugs too, so the count is at least this one and the avatar is this row's.
  const mine = bugs.getByRole("listitem").filter({ hasText: bugTitle });
  await expect(mine.getByText(botName)).toBeVisible();
  await expect(mine.locator("[data-avatar]")).toHaveCount(1);
  await expect(bugs.locator("p").first()).toHaveText(/^[1-9]\d* unpicked bugs?$/);
  await expect(bugs.getByRole("link", { name: "Unpicked bugs" })).toHaveAttribute(
    "href",
    "/tasks?type=bug&done=false&assigneeAccountId=none&reporterKind=agent&sort=-created",
  );

  const recent = page.getByRole("region", { name: "Recent projects" });
  await expect(recent.getByRole("link", { name: "Recent projects" })).toHaveAttribute(
    "href",
    "/projects",
  );
  await expect(recent.getByRole("link", { name: `Newer ${suffix}` })).toHaveAttribute(
    "href",
    `/projects/${newer}`,
  );
  const olderLink = recent.getByRole("link", { name: `Older ${suffix}` });
  if ((await olderLink.count()) > 0) {
    const hrefs = await recent
      .getByRole("link")
      .evaluateAll((links) => links.map((link) => link.getAttribute("href")));
    expect(hrefs.indexOf(`/projects/${newer}`)).toBeLessThan(hrefs.indexOf(`/projects/${older}`));
  }
});

test("says when there is nothing to show (WS-173 test 8)", async ({ page }) => {
  const suffix = crypto.randomUUID().replace(/-/g, "").slice(0, 6).toUpperCase();
  await signIn(page, `Home Empty ${suffix}`);
  await page.goto("/");

  // Open and overdue are this person's. Unpicked bugs and projects are the whole install,
  // and other tests add to them, so their empty sentences are the unit tests.
  await expect(page.getByText("No open tasks are assigned to you.")).toBeVisible();
  await expect(page.getByText("Nothing assigned to you is overdue.")).toBeVisible();
  await expect(page.getByText("0 open tasks", { exact: true })).toBeVisible();
  await expect(page.getByText("0 overdue tasks", { exact: true })).toBeVisible();
  await expect(page.getByRole("region", { name: "Unpicked bugs" })).toBeVisible();
  await expect(page.getByRole("region", { name: "Recent projects" })).toBeVisible();
});

test("the three counts are plain numbers with reduced motion (WS-170 test 5)", async ({ page }) => {
  const suffix = crypto.randomUUID().replace(/-/g, "").slice(0, 6).toUpperCase();
  const key = `C${suffix}`;
  await signIn(page, `Home Count ${suffix}`);
  await expectCreated(page, "/api/v1/projects", { key, name: `Counts ${suffix}` });
  const me = (await (await page.request.get("/api/v1/me")).json()) as { id: string };
  await expectCreated(page, `/api/v1/projects/${key}/tasks`, {
    title: "Due later",
    assigneeAccountId: me.id,
    dueDate: "2099-01-01",
  });
  await expectCreated(page, `/api/v1/projects/${key}/tasks`, {
    title: "Due long ago",
    assigneeAccountId: me.id,
    dueDate: "2020-01-01",
  });

  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");

  const counts = page.locator("[data-home-count]");
  await expect(counts).toHaveCount(3);
  await expect(
    page.getByRole("region", { name: "Open tasks" }).locator("[data-home-count]"),
  ).toHaveText("2");
  await expect(
    page.getByRole("region", { name: "Overdue" }).locator("[data-home-count]"),
  ).toHaveText("1");
  // Other tests file bugs, so this count is only a whole number.
  await expect(
    page.getByRole("region", { name: "Unpicked bugs" }).locator("[data-home-count]"),
  ).toHaveText(/^\d+$/);
  // Count Up runs on motion's JavaScript clock, not CSS or Web Animations, so the running
  // animation is the hidden Count Up element: none is mounted.
  for (const count of await counts.all()) {
    await expect(count.locator("[data-home-count-animation]")).toHaveCount(0);
    await expect(count.locator('[aria-hidden="true"]')).toHaveCount(0);
  }
});
