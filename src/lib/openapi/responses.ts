import type { z } from "zod";

import type { ProblemCode } from "@/lib/schemas/problem";

import type { VersionConflictResponseContract } from "./contract";

/**
 * The `409` of an update that sends `version` (canonical doc 0004 section 6, WS-027), and
 * the other `409` codes the operation can answer (WS-083): required, so that each versioned
 * write states them, even when there are none. The OpenAPI document describes them from the
 * **Problem catalogue** (WS-165). The entity's type is kept, so the contract client types a
 * conflict's `current` (WS-159).
 */
export function versionConflictResponse<Entity extends z.ZodType>(
  entity: Entity,
  otherCodes: readonly ProblemCode[],
): VersionConflictResponseContract & { conflictOf: Entity } {
  return { conflictOf: entity, otherCodes };
}
