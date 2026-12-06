import { eq } from "drizzle-orm";
import { headers } from "next/headers";
import type { ReactElement } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { createTestAccount, signInCookie } from "@/server/auth/testing";
import { getDb } from "@/server/db/client";
import { accounts } from "@/server/db/schema";

vi.mock("next/headers", () => ({ headers: vi.fn() }));

const { default: RootLayout, metadata } = await import("./layout");

async function langOf(cookie: string | undefined): Promise<unknown> {
  vi.mocked(headers).mockResolvedValue(new Headers(cookie === undefined ? {} : { cookie }));
  const html = (await RootLayout({ children: null })) as ReactElement<{ lang?: string }>;
  return html.props.lang;
}

describe("the root layout's document language (WS-179)", () => {
  beforeEach(() => {
    vi.mocked(headers).mockReset();
  });

  it("is the signed-in person's interface language", async () => {
    const account = await createTestAccount();
    const cookie = await signInCookie();
    expect(await langOf(cookie)).toBe("en");

    await getDb()
      .update(accounts)
      .set({ interfaceLanguage: "pt-PT" })
      .where(eq(accounts.id, account.id));

    expect(await langOf(cookie)).toBe("pt-PT");
  });

  it("names the document Symdeck (WI-191)", () => {
    expect(metadata.title).toBe("Symdeck");
  });

  it("is English without a session", async () => {
    expect(await langOf(undefined)).toBe("en");
  });
});
