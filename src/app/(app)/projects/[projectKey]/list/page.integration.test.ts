import { headers } from "next/headers";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { TaskList } from "@/components/task-list/task-list";
import { createTestAccount, signInCookie } from "@/server/auth/testing";

vi.mock("next/headers", () => ({ headers: vi.fn() }));

const { default: ProjectListRoute, generateMetadata } = await import("./page");

function withCookie(cookie: string): void {
  vi.mocked(headers).mockResolvedValue(new Headers({ cookie }));
}

const params = Promise.resolve({ projectKey: "OPA" });

describe("the /projects/KEY/list page (WS-201)", () => {
  beforeEach(() => {
    vi.mocked(headers).mockReset();
  });

  it.each(["admin", "manager", "member", "viewer"] as const)(
    "renders the project's list for a %s",
    async (role) => {
      await createTestAccount({ role });
      withCookie(await signInCookie());

      const page = await ProjectListRoute({ params });

      expect(page.type).toBe(TaskList);
      expect(page.props).toEqual({ projectKey: "OPA" });
    },
  );

  it("is titled List", async () => {
    await createTestAccount({ role: "member" });
    withCookie(await signInCookie());

    expect(await generateMetadata()).toEqual({ title: "List" });
  });

  it("is not found for a segment that is not a project key", async () => {
    await createTestAccount({ role: "member" });
    withCookie(await signInCookie());

    await expect(
      ProjectListRoute({ params: Promise.resolve({ projectKey: "not-a-key" }) }),
    ).rejects.toMatchObject({
      digest: expect.stringContaining("NEXT_HTTP_ERROR_FALLBACK;404") as unknown,
    });
  });

  it("redirects to /sign-in without a session", async () => {
    vi.mocked(headers).mockResolvedValue(new Headers());

    await expect(ProjectListRoute({ params })).rejects.toMatchObject({
      digest: expect.stringContaining("NEXT_REDIRECT;replace;/sign-in;") as unknown,
    });
  });
});
