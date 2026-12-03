import { z } from "zod";

import { buildOpenApiDocument } from "./document";

/**
 * For tests: the status codes the OpenAPI document gives one operation, the derived ones
 * (`400`, `401`, `403`, `413`, `415`, `429`) included (WS-158).
 */
export function documentedStatuses(method: string, path: string): string[] {
  const item = z.record(z.string(), z.unknown()).parse(buildOpenApiDocument().paths?.[path]);
  return Object.keys(z.object({ responses: z.object({}).loose() }).parse(item[method]).responses);
}
