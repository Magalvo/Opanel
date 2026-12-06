"use client";

import {
  BotIcon,
  FolderKanbanIcon,
  ListTodoIcon,
  type LucideIcon,
  UsersIcon,
  UsersRoundIcon,
} from "lucide-react";
import type { Route } from "next";
import Link from "next/link";
import { usePathname } from "next/navigation";

import {
  Sidebar,
  SidebarContent,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from "@/components/ui/sidebar";
import { PRODUCT_NAME } from "@/lib/product-name";

/** A main link, marked as the current page on its own path and below it (WS-155). */
function NavLink({
  href,
  icon: Icon,
  label,
}: Readonly<{ href: Route; icon: LucideIcon; label: string }>) {
  const pathname = usePathname();
  const current = pathname === href || pathname.startsWith(`${href}/`);
  return (
    <SidebarMenuItem>
      <SidebarMenuButton asChild isActive={current}>
        <Link href={href} aria-current={current ? "page" : undefined}>
          <Icon aria-hidden="true" />
          {label}
        </Link>
      </SidebarMenuButton>
    </SidebarMenuItem>
  );
}

export function AppSidebar({
  canManageAccounts,
  canManageAgents,
}: Readonly<{ canManageAccounts: boolean; canManageAgents: boolean }>) {
  return (
    <Sidebar>
      <SidebarHeader>
        <Link
          href="/"
          className="flex h-8 items-center gap-2 rounded-md px-2 text-base font-semibold outline-none focus-visible:ring-2 focus-visible:ring-sidebar-ring"
        >
          <span
            aria-hidden="true"
            className="flex size-6 items-center justify-center rounded-md bg-sidebar-primary text-xs font-bold text-sidebar-primary-foreground"
          >
            {PRODUCT_NAME.slice(0, 1)}
          </span>
          {PRODUCT_NAME}
        </Link>
      </SidebarHeader>
      <SidebarContent>
        {/* More items arrive with the first screens of WT-03. */}
        <nav aria-label="Main" className="flex-1">
          <SidebarMenu>
            <NavLink href="/projects" icon={FolderKanbanIcon} label="Projects" />
            <NavLink href="/tasks" icon={ListTodoIcon} label="Tasks" />
            <NavLink href="/teams" icon={UsersRoundIcon} label="Teams" />
            {canManageAccounts && <NavLink href="/people" icon={UsersIcon} label="People" />}
            {canManageAgents && <NavLink href="/agents" icon={BotIcon} label="Agents" />}
          </SidebarMenu>
        </nav>
      </SidebarContent>
    </Sidebar>
  );
}
