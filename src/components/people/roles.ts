import type { MessageKey } from "@/lib/i18n";
import { HUMAN_ROLES, type HumanRole } from "@/lib/schemas/permissions";

/** The catalog key for each human role (`role.*`, WI-181). */
export const ROLE_KEY: Record<HumanRole, MessageKey> = {
  admin: "role.admin",
  manager: "role.manager",
  member: "role.member",
  viewer: "role.viewer",
};

/** The roles in the order a person would expect: most to least powerful. */
export const ROLE_OPTIONS: readonly HumanRole[] = [...HUMAN_ROLES].reverse();
