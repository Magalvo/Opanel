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

describe("the root layout's signed-out language (WS-180)", () => {
  beforeEach(() => {
    vi.mocked(headers).mockReset();
  });

  async function signedOutLang(request: Record<string, string>): Promise<unknown> {
    vi.mocked(headers).mockResolvedValue(new Headers(request));
    const html = (await RootLayout({ children: null })) as ReactElement<{ lang?: string }>;
    return html.props.lang;
  }

  it.each([
    ["pt", "pt-PT"],
    ["pt-PT", "pt-PT"],
    ["PT-pt", "pt-PT"],
    ["pt-PT,pt;q=0.9,en;q=0.8", "pt-PT"],
    ["pt-BR;q=0.5, pt-PT", "pt-PT"],
    ["en", "en"],
    ["en-US,en;q=0.9", "en"],
    ["pt-BR", "en"],
    ["pt-BR,pt;q=0.9", "en"],
    ["fr, pt;q=0.9", "en"],
    ["*", "en"],
    ["pt;q=0, en", "en"],
  ])("follows Accept-Language %j as %s", async (acceptLanguage, lang) => {
    expect(await signedOutLang({ "accept-language": acceptLanguage })).toBe(lang);
  });

  it("is English without Accept-Language", async () => {
    expect(await signedOutLang({})).toBe("en");
  });

  it("takes the stored choice over Accept-Language", async () => {
    expect(
      await signedOutLang({
        cookie: "other=1; opanel-interface-language=pt-PT",
        "accept-language": "en",
      }),
    ).toBe("pt-PT");
    expect(
      await signedOutLang({ cookie: "opanel-interface-language=en", "accept-language": "pt" }),
    ).toBe("en");
  });

  it("reads a stored choice other than the two languages as English", async () => {
    expect(
      await signedOutLang({ cookie: "opanel-interface-language=fr", "accept-language": "pt" }),
    ).toBe("en");
    expect(
      await signedOutLang({ cookie: "opanel-interface-language=pt-BR", "accept-language": "pt" }),
    ).toBe("en");
  });

  it("follows the account, not the stored choice nor the browser, once signed in", async () => {
    await createTestAccount();
    const session = await signInCookie();

    expect(
      await signedOutLang({
        cookie: `${session}; opanel-interface-language=pt-PT`,
        "accept-language": "pt-PT",
      }),
    ).toBe("en");
  });
});
