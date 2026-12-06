import { headers } from "next/headers";
import type { ReactElement, ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { createTestAccount, signInCookie } from "@/server/auth/testing";

vi.mock("next/headers", () => ({ headers: vi.fn() }));

const { default: SignInPage, generateMetadata } = await import("./page");

function withCookie(cookie: string | undefined): void {
  vi.mocked(headers).mockResolvedValue(new Headers(cookie === undefined ? {} : { cookie }));
}

function props(next?: string | string[], notice?: string) {
  return {
    searchParams: Promise.resolve({
      ...(next === undefined ? {} : { next }),
      ...(notice === undefined ? {} : { notice }),
    }),
  };
}

async function redirectTarget(promise: Promise<unknown>): Promise<string | null> {
  try {
    await promise;
  } catch (error) {
    const digest = (error as { digest?: string }).digest ?? "";
    return digest.startsWith("NEXT_REDIRECT;") ? (digest.split(";")[2] ?? null) : null;
  }
  return null;
}

/** The `name` prop of the first element in the tree that has one. */
function findProp(node: ReactNode, name: string): unknown {
  if (typeof node !== "object" || node === null || !("props" in node)) return undefined;
  const element = node as ReactElement<Record<string, unknown> & { children?: ReactNode }>;
  if (element.props[name] !== undefined) return element.props[name];
  const children = Array.isArray(element.props.children)
    ? (element.props.children as ReactNode[])
    : [element.props.children];
  for (const child of children) {
    const found = findProp(child, name);
    if (found !== undefined) return found;
  }
  return undefined;
}

function findNext(node: ReactNode): unknown {
  return findProp(node, "next");
}

describe("the /sign-in page", () => {
  beforeEach(() => {
    vi.mocked(headers).mockReset();
    withCookie(undefined);
  });

  it("sends a visitor of an empty install to /setup", async () => {
    expect(await redirectTarget(SignInPage(props()))).toBe("/setup");
  });

  it("sends a person who is already signed in to /", async () => {
    await createTestAccount();
    withCookie(await signInCookie());

    expect(await redirectTarget(SignInPage(props()))).toBe("/");
  });

  it("renders for a visitor who is not signed in, with a sanitised return path", async () => {
    await createTestAccount();

    expect(findNext(await SignInPage(props("/projects/1")))).toBe("/projects/1");
    expect(findNext(await SignInPage(props("//evil.com")))).toBe("/");
    expect(findNext(await SignInPage(props(["/a", "/b"])))).toBe("/");
    expect(findNext(await SignInPage(props()))).toBe("/");
  });

  it("shows the notice of a known value and nothing for another (WS-057, WS-180)", async () => {
    await createTestAccount();

    expect(findProp(await SignInPage(props(undefined, "password-set")), "notice")).toBe(
      "signedOut.signIn.passwordSet",
    );
    expect(findProp(await SignInPage(props(undefined, "admin-created")), "notice")).toBe(
      "signedOut.signIn.adminCreated",
    );
    expect(
      findProp(await SignInPage(props(undefined, "Injected-Text-77")), "notice"),
    ).toBeUndefined();
  });

  it("is titled in the browser's language (WS-180)", async () => {
    expect((await generateMetadata()).title).toBe("Sign in");

    vi.mocked(headers).mockResolvedValue(new Headers({ "accept-language": "pt-PT" }));
    expect((await generateMetadata()).title).toBe("Iniciar sessão");
  });
});
