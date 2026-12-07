"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect } from "react";

import { AccountAvatar, initials } from "@/components/account-avatar";
import { useInterfaceLanguage } from "@/components/interface-language";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { callApi } from "@/lib/api-client";
import type { MessageKey, T } from "@/lib/i18n";
import { PRODUCT_NAME } from "@/lib/product-name";
import { type AccountSummary, meContract, signOutContract } from "@/lib/schemas/auth";
import { type HumanRole, humanRoleSchema } from "@/lib/schemas/permissions";

// Every human role has its name: a role added to the schema does not compile without one.
const ROLE_NAMES: Readonly<Record<HumanRole, MessageKey>> = {
  viewer: "role.viewer",
  member: "role.member",
  manager: "role.manager",
  admin: "role.admin",
};

/** A human role's name in the interface language; any other role as its capitalised code. */
function roleLabel(t: T, role: string): string {
  const human = humanRoleSchema.safeParse(role);
  return human.success
    ? t(ROLE_NAMES[human.data])
    : `${role.charAt(0).toUpperCase()}${role.slice(1)}`;
}

/**
 * Who is signed in, their profile, and how to sign out, with the version of Symdeck that
 * runs (WS-153). Lives in the app shell's top bar.
 */
export function AccountMenu({
  account,
  version,
}: Readonly<{ account: AccountSummary; version: string }>) {
  const router = useRouter();
  const { t } = useInterfaceLanguage();

  // A page render cannot set cookies, so Better Auth's cookie refresh is lost when only
  // server components read the session. One request to the API per full page load lets it
  // extend the session (WS-017). The response is not used.
  useEffect(() => {
    void callApi(meContract).catch(() => undefined);
  }, []);

  async function signOut() {
    await callApi(signOutContract).catch(() => undefined);
    // `replace`, so that the back button does not return to a page of the app.
    router.replace("/sign-in");
    router.refresh();
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          aria-label={t("shell.account.menu", { initials: initials(account.name) })}
        >
          <AccountAvatar accountId={account.id} name={account.name} />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="min-w-56">
        <DropdownMenuLabel className="grid gap-0.5 font-normal">
          <span className="flex items-center gap-2">
            <AccountAvatar accountId={account.id} name={account.name} />
            <span className="text-sm font-medium text-foreground">{account.name}</span>
          </span>
          {account.email !== null && (
            <span className="text-xs text-muted-foreground">{account.email}</span>
          )}
          <span className="text-xs text-muted-foreground">{roleLabel(t, account.role)}</span>
          <span className="text-xs text-muted-foreground">
            {PRODUCT_NAME} {version}
          </span>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild>
          <Link href="/profile">{t("shell.account.profile")}</Link>
        </DropdownMenuItem>
        <DropdownMenuItem
          onSelect={() => {
            void signOut();
          }}
        >
          {t("shell.account.signOut")}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
