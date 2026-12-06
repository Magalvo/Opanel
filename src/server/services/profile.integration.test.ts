import { eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";

import {
  APP_ORIGIN,
  authenticateSession,
  createTestAccount,
  createTestAgent,
  failAuditFor,
  signInCookie,
  TEST_PASSWORD,
  testActor,
  waitForAdvisoryLockWaiter,
} from "@/server/auth/testing";
import { getDb } from "@/server/db/client";
import { accounts, accountTokens, auditLog, credentials, sessions } from "@/server/db/schema";
import { ApiError } from "@/server/http/errors";

import { issueResetLink } from "./account-management";
import { lockAccount } from "./account-tokens";
import { changeOwnPassword, updateSelf } from "./profile";
import { signIn } from "./sign-in";

const NEW_PASSWORD = "a brand new password 123";

async function failure(promise: Promise<unknown>): Promise<ApiError> {
  try {
    await promise;
  } catch (error) {
    if (error instanceof ApiError) return error;
    throw error;
  }
  throw new Error("expected a failure");
}

async function signedIn(role: "viewer" | "member" | "admin" = "member") {
  const account = await createTestAccount({ role });
  const cookie = await signInCookie();
  const { sessionId } = await authenticateSession(
    new Request(`${APP_ORIGIN}/api/v1/me`, { headers: { Cookie: cookie } }),
  );
  return { account, actor: testActor(account), sessionId, cookie };
}

function canSignIn(password: string, email = "ada@example.com") {
  return signIn({ email, password, clientIp: null, headers: new Headers() }).then(
    () => true,
    (error: unknown) => {
      if (error instanceof ApiError && error.status === 401) return false;
      throw error;
    },
  );
}

async function auditActions(): Promise<string[]> {
  const rows = await getDb().select().from(auditLog).orderBy(auditLog.id);
  return rows.map((row) => row.action);
}

describe("updateSelf: the name", () => {
  it("changes and trims the caller's name, and audits it with the caller as actor and no names", async () => {
    const { account, actor } = await signedIn("viewer");

    const row = await updateSelf(actor, { name: "  Ada King " });

    expect(row.name).toBe("Ada King");
    const [stored] = await getDb().select().from(accounts).where(eq(accounts.id, account.id));
    expect(stored?.name).toBe("Ada King");
    const [entry] = await getDb()
      .select()
      .from(auditLog)
      .where(eq(auditLog.action, "account.name_changed"));
    expect(entry).toMatchObject({ actorAccountId: account.id, entityId: account.id });
    expect(JSON.stringify(entry?.data ?? null)).not.toContain("Ada");
  });

  it("writes no audit row when the name does not change", async () => {
    const { actor } = await signedIn();

    await updateSelf(actor, { name: " Ada " });

    expect(await auditActions()).not.toContain("account.name_changed");
  });
});

async function languageRows() {
  return getDb()
    .select()
    .from(auditLog)
    .where(eq(auditLog.action, "account.interface_language_changed"));
}

describe("updateSelf: the interface language (WS-179)", () => {
  it("reads English on an account that never chose", async () => {
    const { account } = await signedIn();

    expect(account.interfaceLanguage).toBe("en");
  });

  it.each(["viewer", "member", "admin"] as const)(
    "lets a %s set European Portuguese and back, auditing each change with the old and new codes",
    async (role) => {
      const { account, actor } = await signedIn(role);

      const row = await updateSelf(actor, { interfaceLanguage: "pt-PT" });
      await updateSelf(actor, { interfaceLanguage: "en" });

      expect(row.interfaceLanguage).toBe("pt-PT");
      const entries = await languageRows();
      expect(entries.map((entry) => entry.data)).toEqual([
        { from: "en", to: "pt-PT" },
        { from: "pt-PT", to: "en" },
      ]);
      expect(entries.every((entry) => entry.actorAccountId === account.id)).toBe(true);
      expect(entries.every((entry) => entry.entityId === account.id)).toBe(true);
    },
  );

  it("writes no audit row when the language does not change", async () => {
    const { actor } = await signedIn();

    const row = await updateSelf(actor, { interfaceLanguage: "en" });

    expect(row.interfaceLanguage).toBe("en");
    expect(await languageRows()).toEqual([]);
  });

  it("changes the name and the language together, one audit row each", async () => {
    const { actor } = await signedIn();

    const row = await updateSelf(actor, { name: "Ada King", interfaceLanguage: "pt-PT" });

    expect(row).toMatchObject({ name: "Ada King", interfaceLanguage: "pt-PT" });
    expect((await auditActions()).sort()).toEqual([
      "account.interface_language_changed",
      "account.name_changed",
    ]);
  });

  it("is held by the database to a person's two languages, and to none for an agent", async () => {
    const { account } = await signedIn();
    const agent = await createTestAgent();

    expect(agent.interfaceLanguage).toBeNull();
    await expect(
      getDb().update(accounts).set({ interfaceLanguage: "fr" }).where(eq(accounts.id, account.id)),
    ).rejects.toThrow();
    await expect(
      getDb().update(accounts).set({ interfaceLanguage: null }).where(eq(accounts.id, account.id)),
    ).rejects.toThrow();
    await expect(
      getDb().update(accounts).set({ interfaceLanguage: "en" }).where(eq(accounts.id, agent.id)),
    ).rejects.toThrow();
  });
});

describe("changeOwnPassword", () => {
  it("replaces the password: the old one fails and the new one signs in", async () => {
    const { actor, sessionId } = await signedIn();

    await changeOwnPassword(actor, {
      sessionId,
      currentPassword: TEST_PASSWORD,
      newPassword: NEW_PASSWORD,
    });

    expect(await canSignIn(TEST_PASSWORD)).toBe(false);
    expect(await canSignIn(NEW_PASSWORD)).toBe(true);
    const [credential] = await getDb().select().from(credentials);
    expect(credential?.passwordHash).toMatch(/^\$argon2id\$/);
  });

  it("ends every other session of the account and keeps the caller's", async () => {
    const { account, actor, sessionId } = await signedIn();
    await signInCookie();
    await signInCookie();
    const other = await createTestAccount({ email: "grace@example.com" });
    await signInCookie("grace@example.com");

    await changeOwnPassword(actor, {
      sessionId,
      currentPassword: TEST_PASSWORD,
      newPassword: NEW_PASSWORD,
    });

    const mine = await getDb().select().from(sessions).where(eq(sessions.accountId, account.id));
    expect(mine.map((row) => row.id)).toEqual([sessionId]);
    const theirs = await getDb().select().from(sessions).where(eq(sessions.accountId, other.id));
    expect(theirs).toHaveLength(1);
  });

  it("deletes the account's unused reset links and audits the change with via: self", async () => {
    const { account, actor, sessionId } = await signedIn();
    const admin = await createTestAccount({ email: "admin@example.com", role: "admin" });
    await issueResetLink(testActor(admin), account.id);

    await changeOwnPassword(actor, {
      sessionId,
      currentPassword: TEST_PASSWORD,
      newPassword: NEW_PASSWORD,
    });

    expect(
      await getDb().select().from(accountTokens).where(eq(accountTokens.accountId, account.id)),
    ).toEqual([]);
    const [entry] = await getDb()
      .select()
      .from(auditLog)
      .where(eq(auditLog.action, "account.password_changed"));
    expect(entry).toMatchObject({
      actorAccountId: account.id,
      entityId: account.id,
      data: { via: "self" },
    });
  });

  it("refuses a wrong current password with a 400 on currentPassword, changing and auditing nothing", async () => {
    const { actor, sessionId } = await signedIn();
    await signInCookie();
    const before = await auditActions();

    const error = await failure(
      changeOwnPassword(actor, {
        sessionId,
        currentPassword: "not my password at all",
        newPassword: NEW_PASSWORD,
      }),
    );

    expect(error.status).toBe(400);
    expect(error.code).toBe("invalid_request");
    expect(error.errors).toEqual([
      { path: "currentPassword", message: "Is not your current password." },
    ]);
    expect(await canSignIn(TEST_PASSWORD)).toBe(true);
    expect(await getDb().select().from(sessions)).toHaveLength(3);
    expect((await auditActions()).filter((action) => !action.startsWith("auth."))).toEqual(
      before.filter((action) => !action.startsWith("auth.")),
    );
  });

  it("refuses the 11th attempt in 15 minutes with 429 and a retry delay, without auditing it", async () => {
    const { actor, sessionId } = await signedIn();
    const attempt = () =>
      changeOwnPassword(actor, { sessionId, currentPassword: "wrong", newPassword: NEW_PASSWORD });
    for (let i = 0; i < 10; i++) {
      expect((await failure(attempt())).status).toBe(400);
    }

    const refused = await failure(attempt());

    expect(refused.status).toBe(429);
    expect(refused.retryAfterSeconds).toBeGreaterThan(0);
    expect(await auditActions()).not.toContain("account.password_changed");
  });

  it("keeps the old password and every session when the audit write fails", async () => {
    const { actor, sessionId } = await signedIn();
    await signInCookie();
    const restore = await failAuditFor("account.password_changed");

    try {
      await expect(
        changeOwnPassword(actor, {
          sessionId,
          currentPassword: TEST_PASSWORD,
          newPassword: NEW_PASSWORD,
        }),
      ).rejects.toThrow();
    } finally {
      await restore();
    }

    expect(await getDb().select().from(sessions)).toHaveLength(2);
    expect(await canSignIn(TEST_PASSWORD)).toBe(true);
  });
});

describe("changeOwnPassword and the account lock (WS-058)", () => {
  it("waits for the per-account lock, then finishes once it is released", async () => {
    const { account, actor, sessionId } = await signedIn();
    let release = (): void => undefined;
    const held = new Promise<void>((resolve) => {
      release = resolve;
    });
    let locked = (): void => undefined;
    const isLocked = new Promise<void>((resolve) => {
      locked = resolve;
    });
    const holder = getDb().transaction(async (tx) => {
      await lockAccount(tx, account.id);
      locked();
      await held;
    });
    await isLocked;

    const change = changeOwnPassword(actor, {
      sessionId,
      currentPassword: TEST_PASSWORD,
      newPassword: NEW_PASSWORD,
    });
    try {
      await waitForAdvisoryLockWaiter();
    } finally {
      release();
      await holder;
    }
    await change;

    expect(await canSignIn(NEW_PASSWORD)).toBe(true);
  });
});
