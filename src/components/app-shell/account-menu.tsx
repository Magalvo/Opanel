"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect } from "react";

import { AccountAvatar, initials } from "@/components/account-avatar";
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
import { PRODUCT_NAME } from "@/lib/product-name";
import { type AccountSummary, meContract, signOutContract } from "@/lib/schemas/auth";

function roleLabel(role: string): string {
  return `${role.charAt(0).toUpperCase()}${role.slice(1)}`;
}

/**
 * Who is signed in, their profile, and how to sign out, with the version of Opanel that
 * runs (WS-153). Lives in the app shell's top bar.
 */
export function AccountMenu({
  account,
  version,
}: Readonly<{ account: AccountSummary; version: string }>) {
  const router = useRouter();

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
        <Button variant="ghost" size="icon" aria-label={`Account menu, ${initials(account.name)}`}>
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
          <span className="text-xs text-muted-foreground">{roleLabel(account.role)}</span>
          <span className="text-xs text-muted-foreground">
            {PRODUCT_NAME} {version}
          </span>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild>
          <Link href="/profile">Profile</Link>
        </DropdownMenuItem>
        <DropdownMenuItem
          onSelect={() => {
            void signOut();
          }}
        >
          Sign out
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
