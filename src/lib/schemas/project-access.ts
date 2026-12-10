import { z } from "zod";

import type { EndpointContract } from "@/lib/openapi/contract";

import { accountRefSchema } from "./account-ref";
import { projectParamsSchema, projectVisibilitySchema } from "./projects";

export const projectAccessSchema = z
  .strictObject({
    visibility: projectVisibilitySchema,
    directGrants: z.array(accountRefSchema),
  })
  .meta({ id: "ProjectAccess" });

export type ProjectAccess = z.infer<typeof projectAccessSchema>;

const MANAGE = { kind: "permission", permission: "projects:manage" } as const;
const NOT_FOUND = { description: "There is no such project.", problem: true } as const;
const grantParams = projectParamsSchema.extend({ accountId: z.uuid() });
const grantResponse = {
  description: "The current direct access matches the request.",
  noContent: true,
} as const;

export const getProjectAccessContract = {
  method: "get",
  path: "/api/v1/projects/{projectId}/access",
  summary: "Read a project's visibility and direct grants",
  access: MANAGE,
  request: { params: projectParamsSchema },
  responses: {
    200: {
      description: "The project's visibility and directly granted accounts.",
      schema: projectAccessSchema,
    },
    404: NOT_FOUND,
  },
} satisfies EndpointContract;

export const grantProjectAccessContract = {
  method: "post",
  path: "/api/v1/projects/{projectId}/access/{accountId}",
  summary: "Grant direct access to an active account",
  access: MANAGE,
  request: { params: grantParams },
  responses: {
    200: { description: "The account with a direct grant.", schema: accountRefSchema },
    400: {
      description: "The account is inactive or unknown, or the project is organization-visible.",
      problem: true,
    },
    404: NOT_FOUND,
  },
} satisfies EndpointContract;

export const revokeProjectAccessContract = {
  method: "delete",
  path: "/api/v1/projects/{projectId}/access/{accountId}",
  summary: "Revoke direct access from an account",
  access: MANAGE,
  request: { params: grantParams },
  responses: {
    204: grantResponse,
    400: { description: "The project is organization-visible.", problem: true },
    404: NOT_FOUND,
  },
} satisfies EndpointContract;
