import { readFileSync } from "node:fs";
import path from "node:path";

import { Validator } from "@seriousme/openapi-schema-validator";
import { describe, expect, it } from "vitest";
import { z } from "zod";

import { healthResponseSchema } from "@/lib/schemas/health";
import { PROBLEM_CATALOGUE, type ProblemCode, problemSchema } from "@/lib/schemas/problem";
import { taskSchema } from "@/lib/schemas/tasks";
import { SESSION_COOKIE_NAMES } from "@/lib/session-cookie";

import packageJson from "../../../package.json";
import type { EndpointContract } from "./contract";
import { contracts } from "./contracts";
import { declaredProblemCodes } from "./declared-problems";
import { buildOpenApiDocument } from "./document";
import { versionConflictResponse } from "./responses";

const COMMITTED_FILE = path.join(process.cwd(), "docs/api/openapi.json");

// The document as a client receives it: plain JSON.
function documentAsJson(): Record<string, unknown> {
  return z
    .record(z.string(), z.unknown())
    .parse(JSON.parse(JSON.stringify(buildOpenApiDocument())));
}

const responseSchema = z.object({
  description: z.string().min(1),
  // Absent on a no-content response such as the 204 of sign-out.
  // JSON for successes, problem+json for errors.
  // A schema is a reference, or (a version conflict with other conflicts, WS-083) anyOf them.
  content: z
    .record(
      z.string(),
      z.object({
        schema: z.object({
          $ref: z.string().optional(),
          anyOf: z.array(z.object({ $ref: z.string() })).optional(),
        }),
      }),
    )
    .optional(),
});

const documentSchema = z.object({
  openapi: z.string(),
  info: z.object({
    title: z.string(),
    description: z.string(),
    version: z.string(),
    license: z.object({ name: z.string() }),
  }),
  paths: z.record(
    z.string(),
    z.record(
      z.string(),
      z.object({
        summary: z.string().min(1),
        description: z.string().optional(),
        security: z.array(z.unknown()).optional(),
        responses: z.record(z.string(), responseSchema),
      }),
    ),
  ),
  components: z.object({
    schemas: z.record(z.string(), z.unknown()),
    securitySchemes: z.record(z.string(), z.record(z.string(), z.unknown())).optional(),
  }),
});

function parsedDocument(): z.infer<typeof documentSchema> {
  return documentSchema.parse(documentAsJson());
}

describe("buildOpenApiDocument", () => {
  it("is an OpenAPI 3.1 document with the project's metadata", () => {
    const document = parsedDocument();

    expect(document.openapi).toMatch(/^3\.1\.\d+$/);
    expect(document.info.title).toBe("Symdeck API");
    expect(document.info.version).toBe(packageJson.version);
    expect(document.info.license.name).toBe("MIT");
  });

  it("names Symdeck, and keeps only the identifiers that stay (WS-192 test 3)", () => {
    const document = parsedDocument();
    expect(document.info.description).toMatch(/^Symdeck /);

    // Doc 0011 decision 6: the vendor field and the cookie's name stay spelled opanel.
    const json = documentAsJson();
    const text = JSON.stringify(json)
      .replaceAll('"x-opanel-permission"', "")
      .replaceAll(SESSION_COOKIE_NAMES[1], "")
      .replaceAll(SESSION_COOKIE_NAMES[0], "");
    expect(text).not.toMatch(/opanel/i);
    expect(JSON.stringify(json)).toContain('"x-opanel-permission"');

    const cookie = json as {
      components: { securitySchemes: { sessionCookie: { description: string } } };
    };
    expect(cookie.components.securitySchemes.sessionCookie.description).toMatch(
      /When Symdeck is served over https the cookie is named `__Secure-opanel\.session_token`/,
    );
  });

  it("describes GET /api/v1/health with both responses", () => {
    const operation = parsedDocument().paths["/api/v1/health"]?.get;

    expect(operation).toBeDefined();
    // And the 400 of a query string, which it does not take (WS-083).
    expect(Object.keys(operation?.responses ?? {}).sort()).toEqual(["200", "400", "500", "503"]);
    for (const response of [operation?.responses["200"], operation?.responses["503"]]) {
      expect(response?.content?.["application/json"]?.schema.$ref).toBe(
        "#/components/schemas/HealthResponse",
      );
    }
  });

  it("marks public endpoints as requiring no credentials", () => {
    expect(parsedDocument().paths["/api/v1/health"]?.get?.security).toEqual([]);
  });

  it("documents recovery as requiring an Admin session", () => {
    const { paths } = parsedDocument();
    const operations = [
      paths["/api/v1/projects/access-recovery"]?.get,
      paths["/api/v1/projects/{projectId}/access-recovery"]?.post,
    ];
    for (const operation of operations) {
      expect(operation?.security).toEqual([{ sessionCookie: [] }]);
      expect(operation?.description).toContain("human Admin");
    }
  });

  it("declares the session cookie and the agents' bearer token (WS-075)", () => {
    const scheme = parsedDocument().components.securitySchemes?.sessionCookie;

    expect(scheme).toMatchObject({ type: "apiKey", in: "cookie", name: SESSION_COOKIE_NAMES[0] });
    // Over https the cookie has another name; OpenAPI can declare only one.
    expect(scheme?.description).toContain(SESSION_COOKIE_NAMES[1]);
    expect(Object.keys(parsedDocument().components.securitySchemes ?? {}).sort()).toEqual([
      "bearerAuth",
      "sessionCookie",
    ]);
    expect(parsedDocument().components.securitySchemes?.bearerAuth).toMatchObject({
      type: "http",
      scheme: "bearer",
    });
  });

  it("requires credentials on every operation that is not public: a token too, unless session-only", () => {
    const { paths } = parsedDocument();

    for (const contract of contracts) {
      const security = paths[contract.path]?.[contract.method]?.security;
      const expected =
        contract.access.kind === "public"
          ? []
          : contract.access.kind === "session" ||
              (contract.access.kind === "permission" && contract.access.sessionOnly)
            ? [{ sessionCookie: [] }]
            : [{ sessionCookie: [] }, { bearerAuth: [] }];
      expect(security, `${contract.method} ${contract.path}`).toEqual(expected);
    }
    expect(contracts.some((contract) => contract.access.kind !== "public")).toBe(true);
  });

  it("names the permission of every permission-checked operation, and only there", () => {
    const { paths } = z
      .object({
        paths: z.record(z.string(), z.record(z.string(), z.record(z.string(), z.unknown()))),
      })
      .parse(documentAsJson());

    for (const contract of contracts) {
      const operation = paths[contract.path]?.[contract.method];
      const where = `${contract.method} ${contract.path}`;
      if (contract.access.kind === "permission") {
        expect(operation?.["x-opanel-permission"], where).toBe(contract.access.permission);
        expect(operation?.description, where).toContain(
          `Requires the \`${contract.access.permission}\` permission.`,
        );
      } else {
        expect(operation?.["x-opanel-permission"], where).toBeUndefined();
      }
    }
  });

  it("documents the version conflict of PATCH /api/v1/projects/{projectId} (WS-028)", () => {
    const conflict =
      parsedDocument().paths["/api/v1/projects/{projectId}"]?.patch?.responses["409"];

    expect(conflict?.content?.["application/problem+json"]?.schema.anyOf?.[0]?.$ref).toBe(
      "#/components/schemas/ProjectVersionConflict",
    );
  });

  it("documents the version conflicts of the column writes (WS-029)", () => {
    const { paths } = parsedDocument();

    for (const conflict of [
      paths["/api/v1/columns/{columnId}"]?.patch?.responses["409"],
      paths["/api/v1/columns/{columnId}/move"]?.post?.responses["409"],
    ]) {
      expect(conflict?.content?.["application/problem+json"]?.schema.anyOf?.[0]?.$ref).toBe(
        "#/components/schemas/ColumnVersionConflict",
      );
    }
  });

  it("documents the version conflict of PATCH /api/v1/tasks/{taskId} (WS-030)", () => {
    const conflict = parsedDocument().paths["/api/v1/tasks/{taskId}"]?.patch?.responses["409"];

    expect(conflict?.content?.["application/problem+json"]?.schema.anyOf?.[0]?.$ref).toBe(
      "#/components/schemas/TaskVersionConflict",
    );
  });

  it("documents the version conflict of POST /api/v1/tasks/{taskId}/move (WS-031)", () => {
    const conflict = parsedDocument().paths["/api/v1/tasks/{taskId}/move"]?.post?.responses["409"];

    expect(conflict?.content?.["application/problem+json"]?.schema.anyOf?.[0]?.$ref).toBe(
      "#/components/schemas/TaskVersionConflict",
    );
  });

  it("documents the version conflict of PATCH /api/v1/epics/{epicId} (WS-033)", () => {
    const conflict = parsedDocument().paths["/api/v1/epics/{epicId}"]?.patch?.responses["409"];

    expect(conflict?.content?.["application/problem+json"]?.schema.anyOf?.[0]?.$ref).toBe(
      "#/components/schemas/EpicVersionConflict",
    );
  });

  it("describes the events of a project as a text/event-stream of ProjectEvent (WS-047)", () => {
    const operation = parsedDocument().paths["/api/v1/projects/{projectId}/events"]?.get;

    expect(operation?.responses["200"]?.content?.["text/event-stream"]?.schema.$ref).toBe(
      "#/components/schemas/ProjectEvent",
    );
    expect(operation?.responses["200"]?.description).toContain("event:");
    expect(Object.keys(operation?.responses["429"]?.content ?? {})).toEqual([
      "application/problem+json",
    ]);
    // And the 400 of a path that names no project (WS-083).
    expect(Object.keys(operation?.responses ?? {}).sort()).toEqual([
      "200",
      "400",
      "401",
      "403",
      "404",
      "429",
      "500",
    ]);
  });

  it("describes Me as one of HumanMe and AgentMe; PATCH /me answers HumanMe (WS-076)", () => {
    const { paths, components } = parsedDocument();
    const json = (status: string, method: "get" | "patch") =>
      paths["/api/v1/me"]?.[method]?.responses[status]?.content?.["application/json"]?.schema.$ref;

    expect(json("200", "get")).toBe("#/components/schemas/Me");
    expect(json("200", "patch")).toBe("#/components/schemas/HumanMe");
    expect(components.schemas.Me).toMatchObject({
      oneOf: [{ $ref: "#/components/schemas/HumanMe" }, { $ref: "#/components/schemas/AgentMe" }],
      discriminator: {
        propertyName: "kind",
        mapping: {
          human: "#/components/schemas/HumanMe",
          agent: "#/components/schemas/AgentMe",
        },
      },
    });
    expect(components.schemas.AgentMe).toMatchObject({
      properties: { kind: { const: "agent" } },
      required: expect.not.arrayContaining(["email"]) as unknown,
    });
    expect(JSON.stringify(components.schemas.AgentMe)).not.toContain('"email"');
    expect(components.schemas.HumanMe).toMatchObject({
      properties: { kind: { const: "human" }, projectIds: { type: "null" } },
    });
  });

  it("describes POST /api/v1/projects/{projectId}/bug-reports with both answers (WS-089)", () => {
    const { paths } = parsedDocument();
    const operation = paths["/api/v1/projects/{projectId}/bug-reports"]?.post;
    const json = (status: string) =>
      operation?.responses[status]?.content?.["application/json"]?.schema.$ref;

    expect(json("201")).toBe("#/components/schemas/BugReportCreated");
    expect(json("200")).toBe("#/components/schemas/BugReportDeduplicated");
    expect(Object.keys(operation?.responses ?? {})).toEqual(
      expect.arrayContaining(["400", "401", "403", "404", "409", "413", "415", "429"]),
    );
  });

  it("describes the reports of a task, paged 25 at most, and the links of a Task (WS-090)", () => {
    const document = documentAsJson();
    const { paths, components } = parsedDocument();
    const operation = paths["/api/v1/tasks/{taskId}/bug-reports"]?.get;

    expect(operation?.responses["200"]?.content?.["application/json"]?.schema.$ref).toBe(
      "#/components/schemas/BugReportPage",
    );
    expect(JSON.stringify(document.paths)).toContain('"maximum":25');
    expect(components.schemas.Task).toMatchObject({
      properties: { links: { type: "array", items: { $ref: "#/components/schemas/TaskLink" } } },
      required: expect.arrayContaining(["links"]) as unknown,
    });
    expect(JSON.stringify(components.schemas.TaskSummary)).not.toContain('"links"');
  });

  it("gives tasks their bug fields, and takes severity on create and edit (WS-088)", () => {
    const { schemas } = parsedDocument().components;
    const severity = { anyOf: [{ $ref: "#/components/schemas/Severity" }, { type: "null" }] };

    expect(schemas.Severity).toMatchObject({ enum: ["low", "medium", "high", "critical"] });
    for (const name of ["Task", "TaskSummary"]) {
      expect(schemas[name], name).toMatchObject({
        properties: {
          severity,
          fingerprint: { type: ["string", "null"] },
          occurrences: { type: "integer", minimum: 0 },
          lastReportedAt: { anyOf: [{ format: "date-time" }, { type: "null" }] },
        },
        required: expect.arrayContaining([
          "severity",
          "fingerprint",
          "occurrences",
          "lastReportedAt",
        ]) as unknown,
      });
    }
    expect(schemas.CreateTaskRequest).toMatchObject({
      properties: { severity: { $ref: "#/components/schemas/Severity" } },
    });
    expect(schemas.UpdateTaskRequest).toMatchObject({ properties: { severity } });
    for (const name of ["CreateTaskRequest", "UpdateTaskRequest"]) {
      const { properties } = z
        .object({ properties: z.record(z.string(), z.unknown()) })
        .parse(schemas[name]);
      expect(Object.keys(properties), name).not.toContain("fingerprint");
      expect(Object.keys(properties), name).not.toContain("occurrences");
    }
  });

  it("gives tasks a priority and a due date, on answers and on create and edit (WS-102)", () => {
    const { schemas } = parsedDocument().components;
    const priority = { $ref: "#/components/schemas/Priority" };

    expect(schemas.Priority).toMatchObject({
      type: "string",
      enum: ["none", "low", "medium", "high", "urgent"],
    });
    for (const name of ["Task", "TaskSummary"]) {
      expect(schemas[name], name).toMatchObject({
        properties: {
          priority,
          dueDate: { anyOf: [{ type: "string", format: "date" }, { type: "null" }] },
        },
        required: expect.arrayContaining(["priority", "dueDate"]) as unknown,
      });
    }
    expect(schemas.CreateTaskRequest).toMatchObject({
      properties: { priority, dueDate: { type: "string", format: "date" } },
    });
    expect(schemas.UpdateTaskRequest).toMatchObject({
      properties: {
        priority,
        dueDate: { anyOf: [{ type: "string", format: "date" }, { type: "null" }] },
      },
    });
  });

  it("describes labels, their operations, and labels on tasks (WS-107)", () => {
    const { schemas } = parsedDocument().components;
    const { paths } = parsedDocument();
    const ref = (name: string) => ({ $ref: `#/components/schemas/${name}` });

    expect(schemas.LabelColour).toMatchObject({
      type: "string",
      enum: ["gray", "red", "orange", "amber", "green", "teal", "blue", "indigo", "purple", "pink"],
    });
    expect(schemas.Label).toMatchObject({
      properties: { colour: ref("LabelColour") },
      required: expect.arrayContaining(["id", "projectId", "name", "colour", "version"]) as unknown,
    });
    expect(schemas.LabelRef).toMatchObject({ required: ["id", "name", "colour"] });
    for (const name of ["Task", "TaskSummary"]) {
      expect(schemas[name], name).toMatchObject({
        properties: { labels: { type: "array", items: ref("LabelRef") } },
        required: expect.arrayContaining(["labels"]) as unknown,
      });
    }
    for (const name of ["CreateTaskRequest", "UpdateTaskRequest"]) {
      expect(schemas[name], name).toMatchObject({
        properties: { labelIds: { type: "array", maxItems: 20 } },
      });
    }
    expect(Object.keys(paths["/api/v1/projects/{projectId}/labels"] ?? {}).sort()).toEqual([
      "get",
      "post",
    ]);
    expect(Object.keys(paths["/api/v1/labels/{labelId}"] ?? {}).sort()).toEqual([
      "delete",
      "patch",
    ]);
    expect(paths["/api/v1/labels/{labelId}"]?.patch?.responses["409"]?.content).toBeDefined();
  });

  it("describes a task's activity and both kinds of item (WS-117)", () => {
    const { schemas } = parsedDocument().components;
    const { paths } = parsedDocument();
    const operation = paths["/api/v1/tasks/{taskId}/activity"]?.get;

    expect(Object.keys(operation?.responses ?? {}).sort()).toEqual(
      expect.arrayContaining(["200", "400", "403", "404"]) as unknown,
    );
    expect(schemas.TaskActivityComment).toMatchObject({
      required: expect.arrayContaining(["kind", "comment"]) as unknown,
    });
    expect(schemas.TaskActivityEvent).toMatchObject({
      required: expect.arrayContaining([
        "kind",
        "id",
        "type",
        "field",
        "oldValue",
        "newValue",
        "actor",
        "createdAt",
      ]) as unknown,
    });
  });

  it("describes the task lists' filters, repeatable ones as arrays (WS-116)", () => {
    const parameterSchema = z.object({
      name: z.string(),
      in: z.string(),
      schema: z
        .object({
          type: z.string().optional(),
          anyOf: z.array(z.object({ type: z.string().optional() })).optional(),
        })
        .optional(),
    });
    const { paths } = z
      .object({
        paths: z.record(
          z.string(),
          z.record(z.string(), z.object({ parameters: z.array(parameterSchema).optional() })),
        ),
      })
      .parse(documentAsJson());
    for (const path of [
      "/api/v1/projects/{projectId}/tasks",
      "/api/v1/projects/{projectId}/backlog",
    ]) {
      const parameters = paths[path]?.get?.parameters ?? [];
      const names = parameters.filter((p) => p.in === "query").map((p) => p.name);
      expect(names, path).toEqual(
        expect.arrayContaining([
          "q",
          "type",
          "priority",
          "labelId",
          "dueFrom",
          "dueTo",
          "done",
        ]) as unknown,
      );
      for (const name of ["priority", "labelId"]) {
        const schema = parameters.find((p) => p.name === name)?.schema;
        const types = [schema?.type, ...(schema?.anyOf ?? []).map((s) => s.type)];
        expect(types, `${path} ${name}`).toContain("array");
      }
    }
  });

  it("describes story points: on tasks, on create and edit, the sort and epic progress (WS-139)", () => {
    const document = documentAsJson();
    const { schemas } = parsedDocument().components;
    const points = { type: "number", minimum: 0, maximum: 999.5, multipleOf: 0.5 };
    const nullablePoints = { anyOf: [points, { type: "null" }] };

    for (const name of ["Task", "TaskSummary", "TaskListItem"]) {
      expect(schemas[name], name).toMatchObject({
        properties: { storyPoints: nullablePoints },
        required: expect.arrayContaining(["storyPoints"]) as unknown,
      });
    }
    expect(schemas.CreateTaskRequest).toMatchObject({ properties: { storyPoints: points } });
    expect(schemas.UpdateTaskRequest).toMatchObject({
      properties: { storyPoints: nullablePoints },
    });
    expect(JSON.stringify(schemas.CreateTaskRequest)).toContain("999.5");

    const sort = z
      .object({
        paths: z.record(
          z.string(),
          z.record(
            z.string(),
            z.object({
              parameters: z
                .array(z.object({ name: z.string(), schema: z.unknown().optional() }))
                .optional(),
            }),
          ),
        ),
      })
      .parse(document)
      .paths["/api/v1/tasks"]?.get?.parameters?.find((parameter) => parameter.name === "sort");
    expect(sort?.schema).toMatchObject({
      enum: expect.arrayContaining(["storyPoints", "-storyPoints"]) as unknown,
    });

    expect(JSON.stringify(schemas.Epic)).toContain("donePoints");
    expect(schemas.Epic).toMatchObject({
      properties: {
        progress: {
          properties: {
            donePoints: { type: "number" },
            totalPoints: { type: "number" },
            unestimated: { type: "integer" },
          },
          required: expect.arrayContaining([
            "doneTasks",
            "totalTasks",
            "donePoints",
            "totalPoints",
            "unestimated",
          ]) as unknown,
        },
      },
    });
  });

  it("describes the list of tasks across projects and TaskListItem (WS-118)", () => {
    const { schemas } = parsedDocument().components;
    const { paths } = z
      .object({
        paths: z.record(
          z.string(),
          z.record(
            z.string(),
            z.object({
              parameters: z
                .array(z.object({ name: z.string(), schema: z.unknown().optional() }))
                .optional(),
            }),
          ),
        ),
      })
      .parse(documentAsJson());
    const names = (paths["/api/v1/tasks"]?.get?.parameters ?? []).map((p) => p.name);

    expect(names).toEqual(
      expect.arrayContaining(["sort", "projectId", "q", "priority", "limit", "cursor"]) as unknown,
    );
    expect(names).not.toContain("columnId");
    expect(schemas.TaskListItem).toMatchObject({
      required: expect.arrayContaining(["key", "project", "column"]) as unknown,
    });
  });

  it("describes sub-tasks: parentId, TaskParent, SubtaskProgress, the codes, the filter (WS-133)", () => {
    const { schemas } = parsedDocument().components;
    const json = JSON.stringify(documentAsJson());
    const { paths } = z
      .object({
        paths: z.record(
          z.string(),
          z.record(
            z.string(),
            z.object({ parameters: z.array(z.object({ name: z.string() })).optional() }),
          ),
        ),
      })
      .parse(documentAsJson());
    const filterOf = (path: string) =>
      (paths[path]?.get?.parameters ?? []).map((parameter) => parameter.name);

    expect(schemas.TaskParent).toMatchObject({ required: ["id", "key", "title"] });
    expect(schemas.SubtaskProgress).toMatchObject({ required: ["done", "total"] });
    expect(schemas.TaskSummary).toMatchObject({
      required: expect.arrayContaining(["parent", "subtasks"]) as unknown,
    });
    expect(schemas.Task).toMatchObject({
      required: expect.arrayContaining(["parent", "subtasks", "subtaskList"]) as unknown,
    });
    expect(schemas.CreateTaskRequest).toMatchObject({
      properties: { parentId: expect.anything() as unknown },
    });
    expect(schemas.UpdateTaskRequest).toMatchObject({
      properties: { parentId: expect.anything() as unknown },
    });
    for (const path of [
      "/api/v1/tasks",
      "/api/v1/projects/{projectId}/tasks",
      "/api/v1/projects/{projectId}/backlog",
    ]) {
      expect(filterOf(path), path).toContain("parentId");
    }
    expect(json).toContain("has_subtasks");
    expect(json).toContain("too_many_subtasks");
  });

  it("describes adding and removing a link, each needing tasks:write (WS-138)", () => {
    const operationSchema = z.object({
      "x-opanel-permission": z.string(),
      parameters: z.array(z.object({ name: z.string(), in: z.string() })).optional(),
      responses: z.record(z.string(), z.unknown()),
    });
    const links = z
      .object({
        paths: z.object({
          "/api/v1/tasks/{taskId}/links": z.object({
            post: operationSchema,
            delete: operationSchema,
          }),
        }),
      })
      .parse(documentAsJson()).paths["/api/v1/tasks/{taskId}/links"];

    expect(links.post["x-opanel-permission"]).toBe("tasks:write");
    expect(Object.keys(links.post.responses)).toEqual(expect.arrayContaining(["200", "409"]));
    expect(links.delete["x-opanel-permission"]).toBe("tasks:write");
    expect(
      (links.delete.parameters ?? [])
        .filter((parameter) => parameter.in === "query")
        .map((parameter) => parameter.name),
    ).toEqual(["type", "direction", "taskId"]);
    expect(Object.keys(links.delete.responses)).toEqual(expect.arrayContaining(["204", "404"]));
    expect(links.delete.responses).not.toHaveProperty("200");
  });

  it("describes sprints: the five operations, Sprint, sprintsEnabled, the codes, the event (WS-140)", () => {
    const { schemas } = parsedDocument().components;
    const json = JSON.stringify(documentAsJson());
    const operationSchema = z.object({
      "x-opanel-permission": z.string(),
      parameters: z.array(z.object({ name: z.string(), in: z.string() })).optional(),
      responses: z.record(z.string(), z.unknown()),
    });
    const { paths } = z
      .object({
        paths: z.object({
          "/api/v1/projects/{projectId}/sprints": z.object({
            get: operationSchema,
            post: operationSchema,
          }),
          "/api/v1/sprints/{sprintId}": z.object({
            get: operationSchema,
            patch: operationSchema,
            delete: operationSchema,
          }),
        }),
      })
      .parse(documentAsJson());
    const list = paths["/api/v1/projects/{projectId}/sprints"];
    const one = paths["/api/v1/sprints/{sprintId}"];

    expect(list.get["x-opanel-permission"]).toBe("tasks:read");
    expect(
      (list.get.parameters ?? [])
        .filter((parameter) => parameter.in === "query")
        .map((parameter) => parameter.name)
        .sort(),
    ).toEqual(["cursor", "limit", "state"]);
    expect(list.post["x-opanel-permission"]).toBe("sprints:manage");
    expect(Object.keys(list.post.responses)).toEqual(
      expect.arrayContaining(["201", "400", "404", "409"]),
    );
    expect(one.get["x-opanel-permission"]).toBe("tasks:read");
    expect(one.patch["x-opanel-permission"]).toBe("sprints:manage");
    expect(one.delete["x-opanel-permission"]).toBe("sprints:manage");
    expect(Object.keys(one.delete.responses)).toEqual(expect.arrayContaining(["204", "409"]));
    expect(one.delete.responses).not.toHaveProperty("200");

    expect(schemas.SprintState).toMatchObject({
      type: "string",
      enum: ["planned", "active", "completed"],
    });
    expect(schemas.Sprint).toMatchObject({
      required: expect.arrayContaining([
        "id",
        "projectId",
        "name",
        "goal",
        "startDate",
        "endDate",
        "state",
        "startedAt",
        "completedAt",
        "version",
      ]) as unknown,
    });
    expect(schemas.SprintPage).toBeDefined();
    expect(schemas.CreateSprintRequest).toMatchObject({
      required: expect.arrayContaining(["name", "startDate", "endDate"]) as unknown,
    });
    expect(schemas.UpdateSprintRequest).toMatchObject({ required: ["version"] });
    expect(schemas.Project).toMatchObject({
      properties: { sprintsEnabled: { type: "boolean" } },
      required: expect.arrayContaining(["sprintsEnabled"]) as unknown,
    });
    expect(schemas.UpdateProjectRequest).toMatchObject({
      properties: { sprintsEnabled: { type: "boolean" } },
    });
    for (const code of [
      "sprints_disabled",
      "sprint_active",
      "sprint_not_planned",
      "sprint_completed",
    ]) {
      expect(json, code).toContain(code);
    }
    expect(json).toContain('"sprint.changed"');
  });

  it("describes tasks in sprints: sprintId, SprintRef, the move's field, the filter, the codes (WS-141)", () => {
    const { schemas } = parsedDocument().components;
    const json = JSON.stringify(documentAsJson());

    expect(schemas.SprintRef).toMatchObject({
      type: "object",
      properties: { state: { $ref: "#/components/schemas/SprintState" } },
      required: ["id", "name", "state"],
      additionalProperties: false,
    });
    for (const name of ["Task", "TaskSummary", "TaskListItem"]) {
      expect(schemas[name], name).toMatchObject({
        properties: {
          sprint: { anyOf: [{ $ref: "#/components/schemas/SprintRef" }, { type: "null" }] },
        },
        required: expect.arrayContaining(["sprint"]) as unknown,
      });
    }
    expect(schemas.CreateTaskRequest).toMatchObject({
      properties: { sprintId: { type: "string", format: "uuid" } },
    });
    for (const name of ["UpdateTaskRequest", "MoveTaskRequest"]) {
      expect(schemas[name], name).toMatchObject({
        properties: {
          sprintId: { anyOf: [{ type: "string", format: "uuid" }, { type: "null" }] },
        },
      });
    }

    const { paths } = z
      .object({
        paths: z.record(
          z.string(),
          z.record(
            z.string(),
            z.object({
              parameters: z
                .array(z.object({ name: z.string(), description: z.string().optional() }))
                .optional(),
            }),
          ),
        ),
      })
      .parse(documentAsJson());
    for (const path of [
      "/api/v1/projects/{projectId}/tasks",
      "/api/v1/projects/{projectId}/backlog",
      "/api/v1/tasks",
    ]) {
      const sprintId = paths[path]?.get?.parameters?.find((p) => p.name === "sprintId");
      expect(sprintId, path).toBeDefined();
      expect(sprintId?.description, path).toContain("`active`");
    }
    for (const code of ["no_active_sprint", "subtask_follows_parent"]) {
      expect(json, code).toContain(code);
    }
  });

  it("says what a restore does to a sub-task (WS-147)", () => {
    const { paths } = z
      .object({
        paths: z.record(
          z.string(),
          z.record(z.string(), z.object({ description: z.string().optional() })),
        ),
      })
      .parse(documentAsJson());
    const description = paths["/api/v1/tasks/{taskId}/restore"]?.post?.description ?? "";
    expect(description).toContain("takes its parent's epic");
    expect(description).toContain(
      "comes back as a normal task when its parent was deleted, became a sub-task, already " +
        "has 100 sub-tasks, or is in a completed sprint without it",
    );
  });

  it("describes starting and completing sprints: both operations, SprintProgress, CompletedSprint, the code (WS-142)", () => {
    const { schemas } = parsedDocument().components;
    const json = JSON.stringify(documentAsJson());
    const operationSchema = z.object({
      "x-opanel-permission": z.string(),
      requestBody: z.unknown(),
      responses: z.record(z.string(), z.unknown()),
    });
    const { paths } = z
      .object({
        paths: z.object({
          "/api/v1/sprints/{sprintId}/start": z.object({ post: operationSchema }),
          "/api/v1/sprints/{sprintId}/complete": z.object({ post: operationSchema }),
        }),
      })
      .parse(documentAsJson());
    const start = paths["/api/v1/sprints/{sprintId}/start"].post;
    const complete = paths["/api/v1/sprints/{sprintId}/complete"].post;

    expect(start["x-opanel-permission"]).toBe("sprints:manage");
    expect(complete["x-opanel-permission"]).toBe("sprints:manage");
    expect(Object.keys(start.responses)).toEqual(
      expect.arrayContaining(["200", "400", "403", "404", "409"]),
    );
    expect(Object.keys(complete.responses)).toEqual(
      expect.arrayContaining(["200", "400", "403", "404", "409"]),
    );
    expect(JSON.stringify(complete.responses["200"])).toContain(
      '"#/components/schemas/CompletedSprint"',
    );
    expect(schemas.StartSprintRequest).toMatchObject({ required: ["version"] });
    expect(schemas.CompleteSprintRequest).toMatchObject({
      properties: {
        moveUnfinishedTo: { anyOf: [{ type: "string", format: "uuid" }, { type: "null" }] },
      },
      required: expect.arrayContaining(["moveUnfinishedTo", "version"]) as unknown,
    });
    expect(schemas.SprintProgress).toMatchObject({
      required: expect.arrayContaining([
        "doneTasks",
        "totalTasks",
        "donePoints",
        "totalPoints",
        "unestimated",
      ]) as unknown,
    });
    expect(schemas.Sprint).toMatchObject({
      properties: { progress: { $ref: "#/components/schemas/SprintProgress" } },
      required: expect.arrayContaining(["progress"]) as unknown,
    });
    expect(schemas.CompletedSprint).toMatchObject({
      required: expect.arrayContaining(["progress", "unfinishedSubtasksKept"]) as unknown,
    });
    expect(json).toContain("sprint_not_active");
  });

  it("names the reporter and the comment author as AccountRef, with its kind (WS-074)", () => {
    const { schemas } = parsedDocument().components;

    expect(schemas.AccountRef).toMatchObject({
      type: "object",
      properties: { kind: { $ref: "#/components/schemas/AccountKind" } },
      required: ["id", "name", "kind"],
      additionalProperties: false,
    });
    expect(schemas.AccountKind).toMatchObject({ type: "string", enum: ["human", "agent"] });
    expect(schemas.CommentAuthor).toBeUndefined();
    for (const name of ["Task", "TaskSummary"]) {
      expect(schemas[name], name).toMatchObject({
        properties: { reporter: { $ref: "#/components/schemas/AccountRef" } },
      });
    }
    expect(JSON.stringify(schemas.Comment)).toContain('"#/components/schemas/AccountRef"');
  });

  it("derives the health schema from the Zod schema", () => {
    const component = parsedDocument().components.schemas.HealthResponse;
    const { shape } = healthResponseSchema;

    // The expected values are read from the Zod schema itself, so changing the schema
    // changes the expectation, and the document has to follow.
    expect(component).toMatchObject({
      type: "object",
      properties: {
        status: { type: "string", enum: shape.status.options },
        database: { type: "string", enum: shape.database.options },
      },
      required: Object.keys(shape),
      additionalProperties: false,
    });
  });

  it("documents the token's 429 on every operation a token may call, and nowhere else (WS-083)", () => {
    const { paths } = parsedDocument();
    let counted = 0;

    for (const [path, item] of Object.entries(paths)) {
      for (const [method, operation] of Object.entries(item)) {
        const where = `${method} ${path}`;
        const byToken = JSON.stringify(operation.security ?? []).includes("bearerAuth");
        // Sign-in and the other public operations have their own `rate_limited`, by email or
        // address; the token's is its own sentence.
        const limited = operation.responses["429"]?.description ?? "";
        // The token's limit is its own sentence, or `rate_limited` added to the operation's
        // own list of codes (WS-165).
        if (byToken) expect(limited, where).toContain("`rate_limited`");
        else expect(limited, where).not.toContain("The API token made too many requests");
        if (byToken) counted += 1;
      }
    }
    expect(counted).toBeGreaterThan(40);
  });

  it("declares Retry-After, whole seconds of at least 1, on every 429 (WS-083)", () => {
    const { paths } = z
      .object({
        paths: z.record(
          z.string(),
          z.record(
            z.string(),
            z.object({ responses: z.record(z.string(), z.record(z.string(), z.unknown())) }),
          ),
        ),
      })
      .parse(documentAsJson());
    let counted = 0;

    for (const [path, item] of Object.entries(paths)) {
      for (const [method, operation] of Object.entries(item)) {
        const limited = operation.responses["429"];
        if (limited === undefined) continue;
        counted += 1;
        expect(limited.headers, `${method} ${path}`).toMatchObject({
          "Retry-After": { schema: { type: "integer", minimum: 1 } },
        });
      }
    }
    expect(paths["/api/v1/auth/sign-in"]?.post?.responses["429"]).toBeDefined();
    expect(counted).toBeGreaterThan(40);
  });

  it("documents the 400 of an invalid project on the event stream (WS-083)", () => {
    const invalid =
      parsedDocument().paths["/api/v1/projects/{projectId}/events"]?.get?.responses["400"];

    expect(invalid?.content?.["application/problem+json"]?.schema.$ref).toBe(
      "#/components/schemas/Problem",
    );
  });

  it.each([
    ["/api/v1/projects/{projectId}", "patch", "Project", ["project_archived", "sprint_active"]],
    ["/api/v1/columns/{columnId}", "patch", "Column", ["project_archived", "last_done_column"]],
    ["/api/v1/columns/{columnId}/move", "post", "Column", ["project_archived"]],
    [
      "/api/v1/tasks/{taskId}",
      "patch",
      "Task",
      [
        "project_archived",
        "account_inactive",
        "no_active_sprint",
        "subtask_follows_parent",
        "sprint_completed",
        "sprints_disabled",
      ],
    ],
    [
      "/api/v1/tasks/{taskId}/move",
      "post",
      "Task",
      ["project_archived", "no_active_sprint", "subtask_follows_parent", "sprints_disabled"],
    ],
    ["/api/v1/epics/{epicId}", "patch", "Epic", ["project_archived"]],
    [
      "/api/v1/sprints/{sprintId}",
      "patch",
      "Sprint",
      ["project_archived", "sprint_completed", "sprints_disabled"],
    ],
  ])("documents every 409 of %s %s (WS-083)", (path, method, entity, codes) => {
    const conflict = z
      .object({
        description: z.string(),
        content: z.object({
          "application/problem+json": z.object({
            schema: z.object({ anyOf: z.array(z.unknown()) }),
          }),
        }),
      })
      .parse(
        z
          .object({
            paths: z.record(
              z.string(),
              z.record(z.string(), z.object({ responses: z.record(z.string(), z.unknown()) })),
            ),
          })
          .parse(documentAsJson()).paths[path]?.[method]?.responses["409"],
      );

    expect(conflict.content["application/problem+json"].schema.anyOf).toEqual([
      { $ref: `#/components/schemas/${entity}VersionConflict` },
      { $ref: "#/components/schemas/Problem" },
    ]);
    for (const code of ["version_conflict", ...codes]) {
      expect(conflict.description).toContain(`\`${code}\``);
    }
  });

  it("describes the triage settings of a project (WS-087)", () => {
    const { paths } = parsedDocument();
    const triage = paths["/api/v1/projects/{projectId}/triage"];

    expect(triage?.get?.responses["200"]?.content?.["application/json"]?.schema.$ref).toBe(
      "#/components/schemas/TriageSettings",
    );
    expect(
      triage?.patch?.responses["409"]?.content?.["application/problem+json"]?.schema.anyOf,
    ).toEqual([
      { $ref: "#/components/schemas/TriageSettingsVersionConflict" },
      { $ref: "#/components/schemas/Problem" },
    ]);
    expect(triage?.patch?.responses["400"]).toBeDefined();
  });

  it("accepts both a version conflict and a project_archived body as the task PATCH's 409 (WS-083)", () => {
    const base = {
      type: "about:blank",
      title: "Conflict",
      status: 409,
      detail: "A conflict.",
      requestId: "0f8b6c1e-3a52-4d7b-9a51-0c1f1c2d3e4f",
    };
    const archived = { ...base, code: "project_archived" };
    // The two schemas the anyOf of the 409 names: the version conflict and Problem.
    const versionConflict = problemSchema.extend({
      code: z.literal("version_conflict"),
      current: taskSchema,
    });

    expect(problemSchema.safeParse(archived).success).toBe(true);
    expect(versionConflict.safeParse(archived).success).toBe(false);
    expect(problemSchema.safeParse({ ...base, code: "version_conflict" }).success).toBe(true);
  });

  it("is valid according to the official OpenAPI 3.1 schema", async () => {
    const result = await new Validator().validate(documentAsJson());

    expect(result.errors ?? []).toEqual([]);
    expect(result.valid).toBe(true);
  });

  describe("with contracts that have requests and errors", () => {
    const thingSchema = z
      .strictObject({ id: z.uuid(), title: z.string() })
      .meta({ id: "TestThing" });

    const createThing = {
      method: "post",
      path: "/api/v1/projects/{projectId}/things",
      summary: "Create a thing",
      access: { kind: "permission", permission: "tasks:write" },
      request: {
        params: z.strictObject({ projectId: z.uuid() }),
        query: z.strictObject({ dryRun: z.enum(["true", "false"]).optional() }),
        body: z.strictObject({ title: z.string().min(1) }).meta({ id: "TestThingInput" }),
      },
      responses: {
        201: { description: "Created.", schema: thingSchema },
        400: { description: "The body is not valid.", problem: true },
        403: { description: "The actor may not create things here.", problem: true },
      },
    } satisfies EndpointContract;

    const publicThing = {
      method: "get",
      path: "/api/v1/public-thing",
      summary: "A public thing",
      access: { kind: "public" },
      responses: { 200: { description: "The thing.", schema: thingSchema } },
    } satisfies EndpointContract;

    const endSession = {
      method: "post",
      path: "/api/v1/things/end",
      summary: "End a thing",
      access: { kind: "authenticated" },
      responses: { 204: { description: "Ended.", noContent: true } },
    } satisfies EndpointContract;

    const anyOperationSchema = z.object({
      security: z.array(z.record(z.string(), z.array(z.string()))).optional(),
      parameters: z
        .array(z.object({ name: z.string(), in: z.string(), required: z.boolean().optional() }))
        .optional(),
      requestBody: z
        .object({
          required: z.boolean().optional(),
          content: z.record(z.string(), z.object({ schema: z.object({ $ref: z.string() }) })),
        })
        .optional(),
      responses: z.record(
        z.string(),
        z.object({
          description: z.string().min(1),
          content: z
            .record(z.string(), z.object({ schema: z.object({ $ref: z.string() }) }))
            .optional(),
        }),
      ),
    });

    function testDocument(): Record<string, unknown> {
      return z
        .record(z.string(), z.unknown())
        .parse(
          JSON.parse(JSON.stringify(buildOpenApiDocument([createThing, publicThing, endSession]))),
        );
    }

    function operation(path: string, method: string): z.infer<typeof anyOperationSchema> {
      const paths = z
        .object({ paths: z.record(z.string(), z.record(z.string(), anyOperationSchema)) })
        .parse(testDocument()).paths;
      const found = paths[path]?.[method];
      if (found === undefined) {
        throw new Error(`no operation ${method} ${path}`);
      }
      return found;
    }

    it("describes error responses as problem details", () => {
      const { responses } = operation(createThing.path, "post");

      expect(Object.keys(responses["400"]?.content ?? {})).toEqual(["application/problem+json"]);
      expect(responses["400"]?.content?.["application/problem+json"]?.schema.$ref).toBe(
        "#/components/schemas/Problem",
      );
      expect(Object.keys(responses["201"]?.content ?? {})).toEqual(["application/json"]);
    });

    it("adds 401 and 403 to operations that need credentials", () => {
      const { responses } = operation(createThing.path, "post");

      expect(Object.keys(responses).sort()).toEqual([
        "201",
        "400",
        "401",
        "403",
        "413",
        "415",
        "429",
        "500",
      ]);
      expect(Object.keys(responses["401"]?.content ?? {})).toEqual(["application/problem+json"]);
      // A description written in the contract wins over the generic one.
      expect(responses["403"]?.description).toBe("The actor may not create things here.");
    });

    it("describes a no-content response without a body", () => {
      const { responses } = operation(endSession.path, "post");

      expect(responses["204"]?.description).toBe("Ended.");
      expect(responses["204"]?.content).toBeUndefined();
      expect(Object.keys(responses).sort()).toEqual(["204", "400", "401", "403", "429", "500"]);
    });

    it("accepts a session or a token on the protected one and nothing on the public one", () => {
      expect(operation(createThing.path, "post").security).toEqual([
        { sessionCookie: [] },
        { bearerAuth: [] },
      ]);
      expect(operation(publicThing.path, "get").security).toEqual([]);
    });

    it("describes a version conflict with the entity as current, under its own name", () => {
      const updateThing = {
        method: "patch",
        path: "/api/v1/things/{thingId}",
        summary: "Update a thing",
        access: { kind: "permission", permission: "tasks:write" },
        request: { params: z.strictObject({ thingId: z.uuid() }) },
        responses: {
          200: { description: "Updated.", schema: thingSchema },
          409: versionConflictResponse(thingSchema, []),
        },
      } satisfies EndpointContract;
      const document = z
        .object({
          paths: z.record(z.string(), z.record(z.string(), anyOperationSchema)),
          components: z.object({ schemas: z.record(z.string(), z.unknown()) }),
        })
        .parse(JSON.parse(JSON.stringify(buildOpenApiDocument([updateThing]))));
      const conflict = document.paths["/api/v1/things/{thingId}"]?.patch?.responses["409"];

      expect(Object.keys(conflict?.content ?? {})).toEqual(["application/problem+json"]);
      expect(conflict?.content?.["application/problem+json"]?.schema.$ref).toBe(
        "#/components/schemas/TestThingVersionConflict",
      );
      expect(document.components.schemas.TestThingVersionConflict).toMatchObject({
        properties: {
          code: { const: "version_conflict" },
          current: { $ref: "#/components/schemas/TestThing" },
        },
      });
    });

    it("refuses a version conflict for an entity schema without an id", () => {
      const anonymous = z.strictObject({ id: z.uuid() });
      const contract = {
        method: "patch",
        path: "/api/v1/anonymous",
        summary: "Update",
        access: { kind: "authenticated" },
        responses: { 409: versionConflictResponse(anonymous, []) },
      } satisfies EndpointContract;

      expect(() => buildOpenApiDocument([contract])).toThrow(/id/);
    });

    it("names the permission on a permission-checked operation only", () => {
      const document = testDocument();
      const paths = z
        .object({
          paths: z.record(z.string(), z.record(z.string(), z.record(z.string(), z.unknown()))),
        })
        .parse(document).paths;

      expect(paths[createThing.path]?.post?.["x-opanel-permission"]).toBe("tasks:write");
      expect(paths[createThing.path]?.post?.description).toBe(
        "Requires the `tasks:write` permission.",
      );
      expect(paths[endSession.path]?.post?.["x-opanel-permission"]).toBeUndefined();
      expect(paths[endSession.path]?.post?.description).toBeUndefined();
      expect(paths[publicThing.path]?.get?.["x-opanel-permission"]).toBeUndefined();
    });

    it("adds 429 rate_limited where a token is accepted, not on public or session-only operations (WS-083)", () => {
      const sessionThing = {
        method: "post",
        path: "/api/v1/things/mine",
        summary: "My thing",
        access: { kind: "session" },
        responses: { 204: { description: "Done.", noContent: true } },
      } satisfies EndpointContract;
      const paths = z
        .object({ paths: z.record(z.string(), z.record(z.string(), anyOperationSchema)) })
        .parse(
          JSON.parse(
            JSON.stringify(
              buildOpenApiDocument([createThing, publicThing, endSession, sessionThing]),
            ),
          ),
        ).paths;

      for (const [path, method] of [
        [createThing.path, "post"],
        [endSession.path, "post"],
      ] as const) {
        const limited = paths[path]?.[method]?.responses["429"];
        expect(limited?.description, `${method} ${path}`).toContain("`rate_limited`");
        expect(limited?.content?.["application/problem+json"]?.schema.$ref).toBe(
          "#/components/schemas/Problem",
        );
      }
      expect(paths[publicThing.path]?.get?.responses["429"]).toBeUndefined();
      expect(paths[sessionThing.path]?.post?.responses["429"]).toBeUndefined();
    });

    it("keeps an operation's own 429 and adds the token's to it (WS-083, WS-165)", () => {
      const streamThing = {
        method: "get",
        path: "/api/v1/things/stream",
        summary: "A stream",
        access: { kind: "authenticated" },
        responses: {
          200: { description: "Things.", noContent: true },
          429: { problems: ["too_many_streams"] },
        },
      } satisfies EndpointContract;
      const paths = z
        .object({ paths: z.record(z.string(), z.record(z.string(), anyOperationSchema)) })
        .parse(JSON.parse(JSON.stringify(buildOpenApiDocument([streamThing])))).paths;
      const limited = paths[streamThing.path]?.get?.responses["429"];

      expect(limited?.description).toContain("`too_many_streams`");
      expect(limited?.description).toContain("`rate_limited`");
    });

    it("documents a version conflict and the other conflicts as anyOf, naming each code (WS-083)", () => {
      function conflictOf(codes: readonly ("project_archived" | "last_done_column")[]) {
        const updateThing = {
          method: "patch",
          path: "/api/v1/things/{thingId}",
          summary: "Update a thing",
          access: { kind: "permission", permission: "tasks:write" },
          responses: { 409: versionConflictResponse(thingSchema, codes) },
        } satisfies EndpointContract;
        const document = z
          .object({ paths: z.record(z.string(), z.record(z.string(), z.unknown())) })
          .parse(JSON.parse(JSON.stringify(buildOpenApiDocument([updateThing]))));
        return z
          .object({
            responses: z.object({
              "409": z.object({
                description: z.string(),
                content: z.object({
                  "application/problem+json": z.object({ schema: z.unknown() }),
                }),
              }),
            }),
          })
          .parse(document.paths["/api/v1/things/{thingId}"]?.patch).responses["409"];
      }

      const both = conflictOf(["project_archived", "last_done_column"]);
      expect(both.content["application/problem+json"].schema).toEqual({
        anyOf: [
          { $ref: "#/components/schemas/TestThingVersionConflict" },
          { $ref: "#/components/schemas/Problem" },
        ],
      });
      expect(both.description).toContain("`project_archived`");
      expect(both.description).toContain("`last_done_column`");

      const alone = conflictOf([]);
      expect(alone.content["application/problem+json"].schema).toEqual({
        $ref: "#/components/schemas/TestThingVersionConflict",
      });
    });

    it("adds neither to public operations", () => {
      const { responses } = operation(publicThing.path, "get");

      // Only the 400 of a query it does not take (WS-158).
      expect(Object.keys(responses).sort()).toEqual(["200", "400", "500"]);
    });

    it("describes path and query parameters and the request body", () => {
      const { parameters, requestBody } = operation(createThing.path, "post");

      expect(parameters).toEqual(
        expect.arrayContaining([
          expect.objectContaining({ name: "projectId", in: "path", required: true }),
          expect.objectContaining({ name: "dryRun", in: "query" }),
        ]),
      );
      expect(parameters).toHaveLength(2);
      expect(requestBody?.required).toBe(true);
      expect(requestBody?.content["application/json"]?.schema.$ref).toBe(
        "#/components/schemas/TestThingInput",
      );
    });

    it("is still a valid OpenAPI 3.1 document", async () => {
      const result = await new Validator().validate(testDocument());

      expect(result.errors ?? []).toEqual([]);
      expect(result.valid).toBe(true);
    });
  });

  describe("derives the responses of the request's shape (WS-158)", () => {
    const projectParams = z.strictObject({ projectId: z.uuid() });
    const pageQuery = z.strictObject({ limit: z.string().optional() });
    const titleBody = z.strictObject({ title: z.string() });

    function contractWith(
      request: EndpointContract["request"],
      responses: EndpointContract["responses"] = {},
    ): EndpointContract {
      return {
        method: "post",
        path: request?.params === undefined ? "/api/v1/things" : "/api/v1/things/{projectId}",
        summary: "A thing",
        access: { kind: "public" },
        ...(request === undefined ? {} : { request }),
        responses: { 204: { description: "Done.", noContent: true }, ...responses },
      };
    }

    function responsesOf(contract: EndpointContract) {
      const document = documentSchema.parse(
        JSON.parse(JSON.stringify(buildOpenApiDocument([contract]))),
      );
      const responses = document.paths[contract.path]?.[contract.method]?.responses;
      if (responses === undefined) throw new Error("no operation");
      return responses;
    }

    it("adds 413 and 415 to an operation with a body, and to no other", () => {
      const withBody = responsesOf(contractWith({ body: titleBody }));
      const without = responsesOf(contractWith({ params: projectParams }));

      expect(withBody["413"]).toEqual({
        description: "The request body is larger than 512 KiB (code `payload_too_large`).",
        content: {
          "application/problem+json": { schema: { $ref: "#/components/schemas/Problem" } },
        },
      });
      expect(withBody["415"]?.description).toBe("The body is not JSON.");
      expect(withBody["415"]?.content?.["application/problem+json"]?.schema.$ref).toBe(
        "#/components/schemas/Problem",
      );
      expect(Object.keys(without)).not.toContain("413");
      expect(Object.keys(without)).not.toContain("415");
    });

    it.each([
      [undefined, "The query string names a parameter this operation does not take."],
      [
        { params: projectParams },
        "The path is not valid, or the query string names a parameter this operation does not take.",
      ],
      [
        { body: titleBody },
        "The body is not valid, or the query string names a parameter this operation does not take.",
      ],
      [
        { params: projectParams, body: titleBody },
        "The path or the body is not valid, or the query string names a parameter this " +
          "operation does not take.",
      ],
      [{ query: pageQuery }, "The query string is not valid."],
      [{ params: projectParams, query: pageQuery }, "The path or the query string is not valid."],
      [
        { params: projectParams, query: pageQuery, body: titleBody },
        "The path, the query string or the body is not valid.",
      ],
    ])("adds a 400 built from the parts of %o", (request, description) => {
      const responses = responsesOf(contractWith(request));

      expect(responses["400"]?.description).toBe(description);
      expect(responses["400"]?.content?.["application/problem+json"]?.schema.$ref).toBe(
        "#/components/schemas/Problem",
      );
    });

    it("keeps the description of a 400 the contract lists, as services answer 400 too", () => {
      const own = "The body is not valid, or names an unknown project.";
      const responses = responsesOf(
        contractWith({ body: titleBody }, { 400: { description: own, problem: true } }),
      );

      expect(responses["400"]?.description).toBe(own);
    });

    it("refuses a contract that lists 413 or 415, which are derived", () => {
      for (const status of [413, 415]) {
        const listed = contractWith(
          { body: titleBody },
          { [status]: { description: "Listed.", problem: true } },
        );

        expect(() => buildOpenApiDocument([listed]), String(status)).toThrow(
          `${String(status)} is derived`,
        );
      }
    });
  });

  describe("lists Problem codes from the Problem catalogue (WS-165)", () => {
    const thingSchema = z
      .strictObject({ id: z.uuid(), title: z.string() })
      .meta({ id: "CatalogueThing" });

    function thingWith(
      responses: EndpointContract["responses"],
      access: EndpointContract["access"] = { kind: "permission", permission: "tasks:write" },
    ): EndpointContract {
      return {
        method: "delete",
        path: "/api/v1/catalogue-things/{thingId}",
        summary: "Delete a thing",
        access,
        request: { params: z.strictObject({ thingId: z.uuid() }) },
        responses: { 204: { description: "Deleted.", noContent: true }, ...responses },
      };
    }

    const listedSchema = z.object({
      description: z.string(),
      content: z.record(z.string(), z.object({ schema: z.unknown() })),
    });

    function responseOf(contract: EndpointContract, status: string) {
      const document = z
        .object({ paths: z.record(z.string(), z.record(z.string(), z.unknown())) })
        .parse(JSON.parse(JSON.stringify(buildOpenApiDocument([contract]))));
      return listedSchema.parse(
        z
          .object({ responses: z.record(z.string(), z.unknown()) })
          .parse(document.paths[contract.path]?.[contract.method]).responses[status],
      );
    }

    /** What the builder writes for a code: one line, the catalogue's documentation. */
    function lineOf(code: ProblemCode): string {
      return `- \`${code}\`: ${PROBLEM_CATALOGUE[code].documentation}`;
    }

    it("describes a listed response from each code's catalogue entry, in order, as a Problem", () => {
      const listed = responseOf(
        thingWith({ 409: { problems: ["project_archived", "has_subtasks"] } }),
        "409",
      );

      expect(listed.description).toBe(
        [lineOf("project_archived"), lineOf("has_subtasks")].join("\n"),
      );
      expect(listed.content).toEqual({
        "application/problem+json": { schema: { $ref: "#/components/schemas/Problem" } },
      });
    });

    it("refuses a code missing from the catalogue", () => {
      const missing = thingWith({
        409: { problems: ["project_archived", "no_such_code" as ProblemCode] },
      });

      expect(() => buildOpenApiDocument([missing])).toThrow(
        "`no_such_code`, which is not in the Problem catalogue",
      );
    });

    it("refuses a code listed under another status than its entry's", () => {
      const misplaced = thingWith({ 409: { problems: ["project_archived", "not_found"] } });

      expect(() => buildOpenApiDocument([misplaced])).toThrow(
        "`not_found` under 409, but its catalogue status is 404",
      );
    });

    it("refuses a code listed twice", () => {
      const twice = thingWith({ 409: { problems: ["project_archived", "project_archived"] } });

      expect(() => buildOpenApiDocument([twice])).toThrow("lists `project_archived` twice");
    });

    it("refuses a prose response that names more than one code", () => {
      const prose = thingWith({
        409: {
          description: "The project is archived (code `project_archived`), or `has_subtasks`.",
          problem: true,
        },
      });

      expect(() => buildOpenApiDocument([prose])).toThrow(
        "names `project_archived`, `has_subtasks` in prose",
      );
    });

    it("keeps a prose response that names one code", () => {
      const prose = thingWith({
        409: { description: "The project is archived (code `project_archived`).", problem: true },
      });

      expect(responseOf(prose, "409").description).toBe(
        "The project is archived (code `project_archived`).",
      );
    });

    it("describes a version conflict from the catalogue, version_conflict first, keeping anyOf", () => {
      const versioned = {
        ...thingWith({}),
        method: "patch",
        responses: {
          409: versionConflictResponse(thingSchema, ["project_archived", "last_done_column"]),
        },
      } satisfies EndpointContract;
      const conflict = responseOf(versioned, "409");

      expect(conflict.description).toBe(
        [lineOf("version_conflict"), lineOf("project_archived"), lineOf("last_done_column")].join(
          "\n",
        ),
      );
      expect(conflict.content["application/problem+json"]?.schema).toEqual({
        anyOf: [
          { $ref: "#/components/schemas/CatalogueThingVersionConflict" },
          { $ref: "#/components/schemas/Problem" },
        ],
      });
      // The entity that fills `current` stays on the contract (WT-19 decision 4).
      expect(versioned.responses[409].conflictOf).toBe(thingSchema);
      expect(versioned.responses[409]).not.toHaveProperty("description");
    });

    it("refuses version_conflict among a versioned write's other codes", () => {
      const versioned = thingWith({
        409: versionConflictResponse(thingSchema, ["version_conflict"]),
      });

      expect(() => buildOpenApiDocument([versioned])).toThrow(
        "lists `version_conflict` among its other codes",
      );
    });

    it("adds the token's rate_limited to an own 429 that lists codes", () => {
      const limited = responseOf(thingWith({ 429: { problems: ["too_many_streams"] } }), "429");

      expect(limited.description).toBe(
        [lineOf("too_many_streams"), lineOf("rate_limited")].join("\n"),
      );
    });

    it("keeps an own 429 that lists codes as it is where no token may call", () => {
      const limited = responseOf(
        thingWith({ 429: { problems: ["rate_limited", "server_busy"] } }, { kind: "public" }),
        "429",
      );

      expect(limited.description).toBe([lineOf("rate_limited"), lineOf("server_busy")].join("\n"));
    });

    it("refuses a prose own 429 where a token may call, which would name two codes", () => {
      const prose = thingWith({
        429: { description: "Too many streams (code `too_many_streams`).", problem: true },
      });

      expect(() => buildOpenApiDocument([prose])).toThrow("429 in prose");
    });

    describe("on every endpoint contract", () => {
      interface Listed {
        where: string;
        status: string;
        codes: readonly ProblemCode[];
      }

      function listedResponses(): Listed[] {
        const listed: Listed[] = [];
        for (const contract of contracts) {
          for (const [status, response] of Object.entries(contract.responses)) {
            const where = `${contract.method.toUpperCase()} ${contract.path}`;
            if ("problems" in response) listed.push({ where, status, codes: response.problems });
            if ("conflictOf" in response) {
              listed.push({ where, status, codes: ["version_conflict", ...response.otherCodes] });
            }
          }
        }
        return listed;
      }

      it("describes each listed response from its codes' catalogue entries", () => {
        const { paths } = z
          .object({
            paths: z.record(
              z.string(),
              z.record(
                z.string(),
                z.object({
                  responses: z.record(z.string(), z.object({ description: z.string() })),
                }),
              ),
            ),
          })
          .parse(documentAsJson());
        const listed = listedResponses();

        for (const { where, status, codes } of listed) {
          const [method = "", path = ""] = where.split(" ");
          const description = paths[path]?.[method.toLowerCase()]?.responses[status]?.description;
          for (const code of codes) {
            expect(PROBLEM_CATALOGUE[code].status, `${where} ${status} ${code}`).toBe(
              Number(status),
            );
            expect(description, `${where} ${status}`).toContain(lineOf(code));
          }
        }
        expect(listed.length).toBeGreaterThan(20);
      });

      it.each([
        ["POST /api/v1/auth/sign-in", "429", ["rate_limited", "server_busy"]],
        ["POST /api/v1/me/password", "429", ["rate_limited", "server_busy"]],
        [
          "POST /api/v1/setup",
          "403",
          ["forbidden", "invalid_setup_token", "setup_token_not_configured"],
        ],
        ["POST /api/v1/account-links/accept", "429", ["rate_limited", "server_busy"]],
        [
          "DELETE /api/v1/columns/{columnId}",
          "409",
          ["last_done_column", "column_not_empty", "project_archived"],
        ],
        [
          "POST /api/v1/projects/{projectId}/labels",
          "409",
          ["label_name_taken", "too_many_labels", "project_archived"],
        ],
        [
          "POST /api/v1/projects/{projectId}/tasks",
          "409",
          [
            "project_archived",
            "account_inactive",
            "too_many_subtasks",
            "no_active_sprint",
            "subtask_follows_parent",
            "sprint_completed",
            "sprints_disabled",
          ],
        ],
        ["DELETE /api/v1/tasks/{taskId}", "409", ["project_archived", "has_subtasks"]],
        [
          "POST /api/v1/tasks/{taskId}/links",
          "409",
          ["link_exists", "too_many_links", "project_archived"],
        ],
        [
          "POST /api/v1/projects/{projectId}/sprints",
          "409",
          ["sprints_disabled", "project_archived"],
        ],
        ["DELETE /api/v1/sprints/{sprintId}", "409", ["sprint_not_planned", "project_archived"]],
        ["POST /api/v1/agents/{agentId}/tokens", "409", ["too_many_tokens", "agent_disabled"]],
        ["GET /api/v1/projects/{projectId}/events", "429", ["too_many_streams"]],
        // The versioned writes: `version_conflict`, then their other codes, as before.
        [
          "PATCH /api/v1/projects/{projectId}",
          "409",
          ["version_conflict", "project_archived", "sprint_active"],
        ],
        [
          "PATCH /api/v1/projects/{projectId}/triage",
          "409",
          ["version_conflict", "project_archived"],
        ],
        [
          "PATCH /api/v1/columns/{columnId}",
          "409",
          ["version_conflict", "project_archived", "last_done_column"],
        ],
        ["POST /api/v1/columns/{columnId}/move", "409", ["version_conflict", "project_archived"]],
        [
          "PATCH /api/v1/labels/{labelId}",
          "409",
          ["version_conflict", "label_name_taken", "project_archived"],
        ],
        [
          "PATCH /api/v1/tasks/{taskId}",
          "409",
          [
            "version_conflict",
            "project_archived",
            "account_inactive",
            "too_many_subtasks",
            "no_active_sprint",
            "subtask_follows_parent",
            "sprint_completed",
            "sprints_disabled",
          ],
        ],
        [
          "POST /api/v1/tasks/{taskId}/move",
          "409",
          [
            "version_conflict",
            "project_archived",
            "no_active_sprint",
            "subtask_follows_parent",
            "sprints_disabled",
          ],
        ],
        ["PATCH /api/v1/epics/{epicId}", "409", ["version_conflict", "project_archived"]],
        [
          "PATCH /api/v1/sprints/{sprintId}",
          "409",
          ["version_conflict", "project_archived", "sprint_completed", "sprints_disabled"],
        ],
        [
          "POST /api/v1/sprints/{sprintId}/start",
          "409",
          [
            "version_conflict",
            "project_archived",
            "sprints_disabled",
            "sprint_not_planned",
            "sprint_active",
          ],
        ],
        [
          "POST /api/v1/sprints/{sprintId}/complete",
          "409",
          ["version_conflict", "project_archived", "sprints_disabled", "sprint_not_active"],
        ],
      ])("%s lists its %s codes", (where, status, codes) => {
        const found = listedResponses().find(
          (listed) => listed.where === where && listed.status === status,
        );

        expect(found?.codes).toEqual(codes);
      });
    });
  });

  describe("and the problem codes each operation declares (WS-232)", () => {
    /** Doc 0004 section 4: what a problem response's prose means when it names no code. */
    const BASE: Readonly<Record<string, string>> = {
      "400": "invalid_request",
      "401": "unauthenticated",
      "403": "forbidden",
      "404": "not_found",
      "409": "conflict",
      "413": "payload_too_large",
      "415": "unsupported_media_type",
      "429": "rate_limited",
      "500": "internal_error",
    };
    const LISTED = /^- `([a-z_]+)`: /gm;
    const NAMED = /`([a-z_]+)`/g;

    /** The codes the document gives one operation, read from its problem responses alone. */
    function documentedCodes(responses: Record<string, z.infer<typeof responseSchema>>): string[] {
      const codes = new Set<string>();
      for (const [status, response] of Object.entries(responses)) {
        if (response.content?.["application/problem+json"] === undefined) continue;
        const listed = [...response.description.matchAll(LISTED)].map(([, code = ""]) => code);
        const named = [...response.description.matchAll(NAMED)]
          .map(([, code = ""]) => code)
          .filter((code) => Object.hasOwn(PROBLEM_CATALOGUE, code));
        const base = BASE[status];
        for (const code of listed.length > 0 ? listed : named.slice(0, 1)) codes.add(code);
        if (listed.length === 0 && named.length === 0 && base !== undefined) codes.add(base);
      }
      return [...codes].sort();
    }

    const { paths } = parsedDocument();

    it.each(contracts.map((contract) => [`${contract.method} ${contract.path}`, contract]))(
      "%s: the document's codes are the declared codes",
      (_, contract) => {
        const responses = paths[contract.path]?.[contract.method]?.responses ?? {};

        expect(documentedCodes(responses)).toEqual([...declaredProblemCodes(contract)].sort());
      },
    );
  });

  it("matches the committed docs/api/openapi.json", () => {
    const committed: unknown = JSON.parse(readFileSync(COMMITTED_FILE, "utf8"));

    expect(
      committed,
      "docs/api/openapi.json is out of date. Run `pnpm openapi:generate` and commit the result.",
    ).toEqual(documentAsJson());
  });
});
