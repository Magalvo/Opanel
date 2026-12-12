import { z } from "zod";

import type { EndpointContract } from "@/lib/openapi/contract";

import { projectParamsSchema } from "./projects";

/**
 * The columns a person hides on one project's board (WT-30, WS-227): a personal preference,
 * in shared board order. It never changes the board anyone else sees.
 */
export const hiddenColumnsSchema = z
  .strictObject({
    columnIds: z.array(z.uuid()).meta({
      description:
        "The caller's hidden columns of this board, in board order. A column created later " +
        "is not in it, so it shows.",
    }),
  })
  .meta({ id: "HiddenColumns" });

export type HiddenColumns = z.infer<typeof hiddenColumnsSchema>;

export const replaceHiddenColumnsRequestSchema = z
  .strictObject({
    columnIds: z.array(z.uuid()).meta({
      description:
        "Every column of this board to hide; the rest show. A repeated id counts once. At " +
        "least one column must stay shown.",
    }),
  })
  .meta({ id: "ReplaceHiddenColumnsRequest" });

export type ReplaceHiddenColumnsRequest = z.infer<typeof replaceHiddenColumnsRequestSchema>;

/** A person's own board view: never an agent, which has no board (WT-30 decision 3). */
const OWN_BOARD = { kind: "permission", permission: "projects:read", sessionOnly: true } as const;
const NO_PROJECT = { description: "There is no such project.", problem: true } as const;

export const getHiddenColumnsContract = {
  method: "get",
  path: "/api/v1/projects/{projectId}/hidden-columns",
  summary: "Read your hidden columns of a board",
  description:
    "The columns the signed-in person hides on this project's board. Only a person's own " +
    "session may call it.",
  access: OWN_BOARD,
  request: { params: projectParamsSchema },
  responses: {
    200: { description: "The hidden columns.", schema: hiddenColumnsSchema },
    404: NO_PROJECT,
  },
} satisfies EndpointContract;

export const replaceHiddenColumnsContract = {
  method: "put",
  path: "/api/v1/projects/{projectId}/hidden-columns",
  summary: "Replace your hidden columns of a board",
  description:
    "Hides exactly these columns of this project's board for the signed-in person; nobody " +
    "else's board changes. Every id must be a column of the project, and at least one " +
    "column must stay shown. An archived project accepts it too.",
  access: OWN_BOARD,
  request: { params: projectParamsSchema, body: replaceHiddenColumnsRequestSchema },
  responses: {
    200: { description: "The hidden columns as saved.", schema: hiddenColumnsSchema },
    404: NO_PROJECT,
  },
} satisfies EndpointContract;
