"use client";

import { MoreHorizontalIcon } from "lucide-react";

import { AccountAvatar } from "@/components/account-avatar";
import { FieldHelp } from "@/components/field-help/field-help";
import { useInterfaceLanguage } from "@/components/interface-language";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { formatTimestamp, type MessageKey } from "@/lib/i18n";
import type { ManagedAccount } from "@/lib/schemas/accounts";
import { humanRoleSchema } from "@/lib/schemas/permissions";

import { ROLE_KEY, ROLE_OPTIONS } from "./roles";

const STATUS: Record<
  ManagedAccount["status"],
  { label: MessageKey; variant: "default" | "secondary" | "outline" }
> = {
  active: { label: "people.status.active", variant: "secondary" },
  invited: { label: "people.status.invited", variant: "outline" },
  deactivated: { label: "people.status.deactivated", variant: "default" },
};

export interface PeopleTableProps {
  people: readonly ManagedAccount[];
  onRoleChange: (person: ManagedAccount, role: ManagedAccount["role"]) => void;
  onDeactivate: (person: ManagedAccount) => void;
  onReactivate: (person: ManagedAccount) => void;
  onCreateLink: (person: ManagedAccount) => void;
  onRevoke: (person: ManagedAccount) => void;
}

/** One row per person: who, role, status, last seen and the actions an Admin can take. */
export function PeopleTable({
  people,
  onRoleChange,
  onDeactivate,
  onReactivate,
  onCreateLink,
  onRevoke,
}: Readonly<PeopleTableProps>) {
  const { language, t } = useInterfaceLanguage();

  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>{t("people.column.person")}</TableHead>
          {/* Named by the word alone, not by the help button's name too (WS-151). */}
          <TableHead aria-label={t("people.column.role")}>
            <span className="inline-flex items-center gap-1">
              <span>{t("people.column.role")}</span>
              <FieldHelp field="personRole" />
            </span>
          </TableHead>
          <TableHead>{t("people.column.status")}</TableHead>
          <TableHead>{t("people.column.lastSeen")}</TableHead>
          <TableHead>
            <span className="sr-only">{t("people.column.actions")}</span>
          </TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {people.map((person) => (
          <TableRow key={person.id}>
            <TableCell>
              <div className="flex items-center gap-2">
                <AccountAvatar accountId={person.id} name={person.name} />
                <div className="grid">
                  <span className="font-medium">{person.name}</span>
                  <span className="text-xs text-muted-foreground">{person.email}</span>
                </div>
              </div>
            </TableCell>
            <TableCell>
              <Select
                value={person.role}
                disabled={person.status === "deactivated"}
                onValueChange={(value) => {
                  const role = humanRoleSchema.safeParse(value);
                  if (role.success && role.data !== person.role) onRoleChange(person, role.data);
                }}
              >
                <SelectTrigger aria-label={t("people.roleOf", { name: person.name })}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {ROLE_OPTIONS.map((option) => (
                    <SelectItem key={option} value={option}>
                      {t(ROLE_KEY[option])}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </TableCell>
            <TableCell>
              <Badge variant={STATUS[person.status].variant}>
                {t(STATUS[person.status].label)}
              </Badge>
            </TableCell>
            <TableCell className="text-muted-foreground">
              {person.lastSeenAt === null
                ? t("people.never")
                : formatTimestamp(language, person.lastSeenAt)}
            </TableCell>
            <TableCell className="text-right">
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    aria-label={t("people.actionsFor", { name: person.name })}
                  >
                    <MoreHorizontalIcon />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="min-w-56">
                  {person.status === "deactivated" ? (
                    <DropdownMenuItem
                      onSelect={() => {
                        onReactivate(person);
                      }}
                    >
                      {t("people.action.reactivate")}
                    </DropdownMenuItem>
                  ) : (
                    <>
                      <DropdownMenuItem
                        onSelect={() => {
                          onCreateLink(person);
                        }}
                      >
                        {person.status === "invited"
                          ? t("people.action.newInvitation")
                          : t("people.action.resetLink")}
                      </DropdownMenuItem>
                      {person.status === "invited" && (
                        <DropdownMenuItem
                          variant="destructive"
                          onSelect={() => {
                            onRevoke(person);
                          }}
                        >
                          {t("people.action.revoke")}
                        </DropdownMenuItem>
                      )}
                      <DropdownMenuItem
                        variant="destructive"
                        onSelect={() => {
                          onDeactivate(person);
                        }}
                      >
                        {t("people.action.deactivate")}
                      </DropdownMenuItem>
                    </>
                  )}
                </DropdownMenuContent>
              </DropdownMenu>
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
