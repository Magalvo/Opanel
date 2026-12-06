import { expect, test } from "./base";
import { E2E_BASE_URL } from "./environment";
import { seedAccount } from "./seed";

// WI-180: sign-in and the invitation page follow the browser, a choice there sticks for the
// next request, and signing in leaves the account English. Setup needs an empty install
// (the `first-run` project); its language is covered by the page's integration test.

const password = "an e2e password, long enough";

test.describe("a European Portuguese browser", () => {
  test.use({ locale: "pt-PT" });

  test("reads sign-in in Português at once, switches to English with the next request following, and signs in to an English account", async ({
    page,
  }) => {
    const email = `e2e-${crypto.randomUUID()}@example.com`;
    await seedAccount({ email, password, role: "member" });

    // The first response is already Portuguese.
    await page.goto("/sign-in");
    await expect(page.locator("html")).toHaveAttribute("lang", "pt-PT");
    await expect(
      page.getByRole("heading", { level: 1, name: "Iniciar sessão no Symdeck" }),
    ).toBeVisible();
    await expect(page).toHaveTitle(/Iniciar sessão/);
    await expect(page.getByRole("radio", { name: "Português" })).toBeChecked();

    // The switch changes the open page at once.
    await page.getByRole("radio", { name: "English" }).check();
    await expect(page.getByRole("heading", { level: 1, name: "Sign in to Symdeck" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Sign in" })).toBeVisible();
    await expect(page.locator("html")).toHaveAttribute("lang", "en");
    await expect(page).toHaveTitle(/Sign in/);

    // The next request is already English, over the browser's Portuguese.
    const english = await page.request.get("/sign-in");
    expect(await english.text()).toContain('lang="en"');
    await page.reload();
    await expect(page.getByRole("heading", { level: 1, name: "Sign in to Symdeck" })).toBeVisible();
    await expect(page.locator("html")).toHaveAttribute("lang", "en");

    // And back to Português, which sticks the same way.
    await page.getByRole("radio", { name: "Português" }).check();
    await expect(
      page.getByRole("heading", { level: 1, name: "Iniciar sessão no Symdeck" }),
    ).toBeVisible();
    await page.reload();
    await expect(
      page.getByRole("heading", { level: 1, name: "Iniciar sessão no Symdeck" }),
    ).toBeVisible();
    await expect(page.locator("html")).toHaveAttribute("lang", "pt-PT");

    // Signing in does not copy the choice onto the account: the app is English.
    await page.getByLabel("Email").fill(email);
    await page.getByLabel("Palavra-passe").fill(password);
    await page.getByRole("button", { name: "Iniciar sessão" }).click();
    await expect(page).toHaveURL("/");
    await expect(page.locator("html")).toHaveAttribute("lang", "en");
    await page.goto("/profile");
    await expect(page.getByRole("heading", { level: 1, name: "Profile" })).toBeVisible();
    await expect(page.getByRole("radio", { name: "English" })).toBeChecked();
  });
});

test("a Portuguese browser reads the invitation page in Português", async ({ browser }) => {
  const context = await browser.newContext({ baseURL: E2E_BASE_URL, locale: "pt" });
  try {
    const page = await context.newPage();
    await page.goto("/accept");

    await expect(page.locator("html")).toHaveAttribute("lang", "pt-PT");
    await expect(
      page.getByRole("heading", { level: 1, name: "Escolha a sua palavra-passe" }),
    ).toBeVisible();
    await expect(page.getByText("Esta ligação não é válida.")).toBeVisible();
    await expect(page).toHaveTitle(/Escolher uma palavra-passe/);
  } finally {
    await context.close();
  }
});

test("a Brazilian Portuguese browser reads sign-in in English", async ({ browser }) => {
  const context = await browser.newContext({ baseURL: E2E_BASE_URL, locale: "pt-BR" });
  try {
    const page = await context.newPage();
    await page.goto("/sign-in");

    await expect(page.locator("html")).toHaveAttribute("lang", "en");
    await expect(page.getByRole("heading", { level: 1, name: "Sign in to Symdeck" })).toBeVisible();
    await expect(page.getByRole("radio", { name: "English" })).toBeChecked();
  } finally {
    await context.close();
  }
});
