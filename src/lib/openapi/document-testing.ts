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

/**
 * For tests: the OpenAPI description of one response of one operation, which the document
 * builds from the **Problem catalogue** for a response that lists its codes (WS-165).
 */
export function documentedDescription(method: string, path: string, status: number): string {
  const item = z.record(z.string(), z.unknown()).parse(buildOpenApiDocument().paths?.[path]);
  const { responses } = z
    .object({ responses: z.record(z.string(), z.object({ description: z.string() })) })
    .parse(item[method]);
  const response = responses[String(status)];
  if (response === undefined) throw new Error(`${method} ${path} documents no ${String(status)}`);
  return response.description;
}
