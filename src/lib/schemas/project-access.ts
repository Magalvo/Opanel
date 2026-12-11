import { z } from "zod";

import type { EndpointContract } from "@/lib/openapi/contract";

import { accountRefSchema } from "./account-ref";
import { pageSchema, paginationQuerySchema } from "./pagination";
import { projectParamsSchema, projectVisibilitySchema } from "./projects";
import { teamRefSchema } from "./tasks";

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

const teamGrantParams = projectParamsSchema.extend({ teamId: z.uuid() });

export const projectTeamGrantPageSchema = pageSchema(teamRefSchema).meta({
  id: "ProjectTeamGrantPage",
});
export type ProjectTeamGrantPage = z.infer<typeof projectTeamGrantPageSchema>;

export const listProjectTeamGrantsContract = {
  method: "get",
  path: "/api/v1/projects/{projectId}/access/teams",
  summary: "List the teams granted access to a project",
  access: MANAGE,
  request: { params: projectParamsSchema, query: paginationQuerySchema },
  responses: {
    200: { description: "A page of granted teams.", schema: projectTeamGrantPageSchema },
    404: NOT_FOUND,
  },
} satisfies EndpointContract;

export const grantProjectTeamAccessContract = {
  method: "post",
  path: "/api/v1/projects/{projectId}/access/teams/{teamId}",
  summary: "Grant a team access to a restricted project",
  access: MANAGE,
  request: { params: teamGrantParams },
  responses: {
    200: { description: "The team with a project grant.", schema: teamRefSchema },
    400: {
      description: "The team is unknown or the project is organization-visible.",
      problem: true,
    },
    404: NOT_FOUND,
  },
} satisfies EndpointContract;

export const revokeProjectTeamAccessContract = {
  method: "delete",
  path: "/api/v1/projects/{projectId}/access/teams/{teamId}",
  summary: "Revoke a team's access grant",
  access: MANAGE,
  request: { params: teamGrantParams },
  responses: {
    204: { description: "The team no longer has a project grant.", noContent: true },
    400: { description: "The project is organization-visible.", problem: true },
    404: NOT_FOUND,
  },
} satisfies EndpointContract;
