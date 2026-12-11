import type { Page } from "@playwright/test";

import { expect } from "./base";

/**
 * The end-to-end database keeps every account and project a run makes, and `/people` and
 * `/projects` list them 50 at a time, so the row a journey just made may be on a later page.
 * A journey that looks for a row of these lists, or checks that one is absent, loads every
 * page first: an absence on page one only proves the row is not on page one (WS-231).
 */

/** Loads every page of `/projects`. */
export async function showEveryProject(page: Page): Promise<void> {
  await loadEveryPage(page, "/api/v1/projects?");
}

/** Loads every page of `/people`. */
export async function showEveryone(page: Page): Promise<void> {
  await loadEveryPage(page, "/api/v1/accounts?");
}

/**
 * Waits for the list, because `isVisible` does not wait: called before the first page is
 * on screen, it would see no "Load more" and stop. Then each click waits for the page it
 * asks for and for the list to show it, so a second click never asks for the same page
 * again (WS-048, WS-049, WS-110, WS-206).
 */
async function loadEveryPage(page: Page, listPath: string): Promise<void> {
  await expect(page.getByRole("table")).toBeVisible();
  const more = page.getByRole("button", { name: "Load more" });
  const loading = page.getByRole("button", { name: "Load more", disabled: true });
  while (await more.isVisible()) {
    const next = page.waitForResponse(
      (response) => response.url().includes(listPath) && response.ok(),
    );
    await more.click();
    await next;
    await expect(loading).toHaveCount(0);
  }
}
