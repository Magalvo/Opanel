import { z } from "zod";

import type { EndpointContract } from "@/lib/openapi/contract";

import { pageSchema, paginationQuerySchema } from "./pagination";
import { projectParamsSchema, projectSchema } from "./projects";

export const recoverableProjectSchema = projectSchema
  .pick({ id: true, key: true, name: true })
  .meta({ id: "RecoverableProject" });
export type RecoverableProject = z.infer<typeof recoverableProjectSchema>;

const recoveryPageSchema = pageSchema(recoverableProjectSchema).meta({
  id: "RecoverableProjectPage",
});
export type RecoverableProjectPage = z.infer<typeof recoveryPageSchema>;

const ADMIN = { kind: "permission", permission: "accounts:manage", sessionOnly: true } as const;

export const listRecoverableProjectsContract = {
  method: "get",
  path: "/api/v1/projects/access-recovery",
  summary: "List restricted projects whose grant management can be recovered",
  description: "For a human Admin. Ordered by case-insensitive project name, then by ID.",
  access: ADMIN,
  request: { query: paginationQuerySchema },
  responses: {
    200: {
      description: "Identifiers and names of restricted projects without an authorized Manager.",
      schema: recoveryPageSchema,
    },
  },
} satisfies EndpointContract;

export const recoverProjectAccessContract = {
  method: "post",
  path: "/api/v1/projects/{projectId}/access-recovery",
  summary: "Restore project grant management to an active Manager",
  description:
    "For a human Admin. Gives the selected Manager a direct grant to the restricted project.",
  access: ADMIN,
  request: {
    params: projectParamsSchema,
    body: z.strictObject({ accountId: z.uuid() }).meta({ id: "RecoverProjectAccessRequest" }),
  },
  responses: {
    204: { description: "The Manager has received a direct grant.", noContent: true },
    400: { description: "Select an active Manager who can sign in.", problem: true },
    404: { description: "There is no such restricted project.", problem: true },
    409: { description: "The project already has an authorized Manager.", problem: true },
  },
} satisfies EndpointContract;
