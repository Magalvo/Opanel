import { expect, test } from "./base";
import { E2E_BASE_URL } from "./environment";
import { seedAccount } from "./seed";

// WI-202: the last English of a Portuguese interface. The sidebar's toggle, half a story
// point on a board card, and the not-found page, signed in and signed out (WS-202 tests 5
// and 6).

const password = "an e2e shell-language password, long enough";
const headers = { Origin: E2E_BASE_URL };

test("a Portuguese person reads the sidebar toggle, a 0,5 card and a not-found page in Português", async ({
  page,
}) => {
  const suffix = crypto.randomUUID().replace(/-/g, "").slice(0, 6).toUpperCase();
  const email = `shell-gaps-${suffix.toLowerCase()}@example.com`;
  await seedAccount({ email, password, role: "admin", name: `Lacunas ${suffix}` });
  expect(
    (
      await page.request.post("/api/v1/auth/sign-in", { headers, data: { email, password } })
    ).status(),
  ).toBe(200);
  const key = `G${suffix}`;
  expect(
    (
      await page.request.post("/api/v1/projects", {
        headers,
        data: { key, name: `Gaps ${suffix}` },
      })
    ).status(),
  ).toBe(201);
  const columns = (
    (await (await page.request.get(`/api/v1/projects/${key}/columns`)).json()) as {
      items: { id: string }[];
    }
  ).items;
  expect(
    (
      await page.request.post(`/api/v1/projects/${key}/tasks`, {
        headers,
        data: { title: "Half a point", columnId: columns[0]?.id, storyPoints: 0.5 },
      })
    ).status(),
  ).toBe(201);
  expect(
    (
      await page.request.patch("/api/v1/me", { headers, data: { interfaceLanguage: "pt-PT" } })
    ).status(),
  ).toBe(200);

  // The board: the sidebar's trigger, its hidden text included, and the card's half point.
  // The app renders no sidebar rail; its tooltip is the unit test's (WS-202 deviation 6).
  await page.goto(`/projects/${key}`);
  const trigger = page.locator('[data-sidebar="trigger"]');
  await expect(trigger).toHaveAccessibleName("Mostrar ou ocultar a barra lateral");
  await expect(trigger).toContainText("Mostrar ou ocultar a barra lateral");
  await expect(page.getByText("Toggle sidebar")).toHaveCount(0);
  const card = page.getByRole("listitem").filter({ hasText: "Half a point" });
  await expect(card.getByRole("img", { name: /pontos de história$/ })).toHaveText("0,5");

  // A wrong address, and one that is not a project key (`notFound()` in the project layout;
  // a valid key the API does not know is the project frame's to report).
  for (const address of [`/nowhere-${suffix}`, "/projects/not-a-key"]) {
    const response = await page.goto(address);
    expect(response?.status()).toBe(404);
    await expect(page.locator("html")).toHaveAttribute("lang", "pt-PT");
    await expect(page).toHaveTitle(/Página não encontrada/);
    await expect(
      page.getByRole("heading", { level: 1, name: "Página não encontrada" }),
    ).toBeVisible();
    await expect(page.getByRole("link", { name: "Ir para a página inicial" })).toHaveAttribute(
      "href",
      "/",
    );
  }
});

test.describe("a European Portuguese browser, signed out", () => {
  test.use({ locale: "pt-PT" });

  test("reads the not-found page in Português", async ({ page }) => {
    // A wrong address under a page anyone may open: elsewhere the proxy sends a person with
    // no session to sign in first.
    const response = await page.goto("/sign-in/nowhere");
    expect(response?.status()).toBe(404);
    await expect(page.locator("html")).toHaveAttribute("lang", "pt-PT");
    await expect(page).toHaveTitle(/Página não encontrada/);
    await expect(
      page.getByRole("heading", { level: 1, name: "Página não encontrada" }),
    ).toBeVisible();
  });
});
