import { eq } from "drizzle-orm";
import { headers } from "next/headers";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { createTestAccount, signInCookie } from "@/server/auth/testing";
import { getDb } from "@/server/db/client";
import { accounts } from "@/server/db/schema";

vi.mock("next/headers", () => ({ headers: vi.fn() }));

const { default: TeamsRoute, generateMetadata } = await import("./page");

function withCookie(cookie: string): void {
  vi.mocked(headers).mockResolvedValue(new Headers({ cookie }));
}

describe("the /teams page", () => {
  beforeEach(() => {
    vi.mocked(headers).mockReset();
  });

  it.each([
    ["admin", true],
    ["manager", true],
    ["member", false],
    ["viewer", false],
  ] as const)("renders for a %s, with canManageTeams %s", async (role, canManage) => {
    await createTestAccount({ role });
    withCookie(await signInCookie());

    const page = await TeamsRoute();

    expect(page.props).toEqual({ canManageTeams: canManage });
  });

  it("redirects to /sign-in without a session", async () => {
    vi.mocked(headers).mockResolvedValue(new Headers());
    let digest = "";
    try {
      await TeamsRoute();
    } catch (error) {
      digest = (error as { digest?: string }).digest ?? "";
    }

    expect(digest).toContain("NEXT_REDIRECT;replace;/sign-in;");
  });

  it("titles the page in the reader's interface language", async () => {
    const account = await createTestAccount({ role: "member" });
    withCookie(await signInCookie());
    expect((await generateMetadata()).title).toBe("Teams");

    await getDb()
      .update(accounts)
      .set({ interfaceLanguage: "pt-PT" })
      .where(eq(accounts.id, account.id));
    expect((await generateMetadata()).title).toBe("Equipas");
  });
});
