import { describe, expect, it } from "vitest";
import { z } from "zod";

import type { EndpointContract } from "./contract";
import { declaredProblemCodes, operationResponses } from "./declared-problems";
import { versionConflictResponse } from "./responses";

const thingSchema = z.object({ id: z.string() }).meta({ id: "DeclaredThing" });

/** A public `GET` with no request parts: only `400` and `500` are derived. */
const publicGet = {
  method: "get",
  path: "/api/v1/things",
  summary: "Things",
  access: { kind: "public" },
  responses: { 200: { description: "Things.", noContent: true } },
} satisfies EndpointContract;

function sorted(codes: ReadonlySet<string>): string[] {
  return [...codes].sort();
}

describe("declaredProblemCodes (WS-232)", () => {
  it("declares a listed response's codes", () => {
    const contract = {
      ...publicGet,
      responses: {
        ...publicGet.responses,
        409: { problems: ["too_many_tokens", "agent_disabled"] },
      },
    } satisfies EndpointContract;

    expect(sorted(declaredProblemCodes(contract))).toEqual([
      "agent_disabled",
      "internal_error",
      "invalid_request",
      "too_many_tokens",
    ]);
  });

  it("declares a version conflict's version_conflict and its other codes", () => {
    const contract = {
      ...publicGet,
      responses: {
        ...publicGet.responses,
        409: versionConflictResponse(thingSchema, ["project_archived", "last_done_column"]),
      },
    } satisfies EndpointContract;

    expect(declaredProblemCodes(contract)).toEqual(
      new Set([
        "version_conflict",
        "project_archived",
        "last_done_column",
        "invalid_request",
        "internal_error",
      ]),
    );
  });

  it("declares the one code a prose response names", () => {
    const contract = {
      ...publicGet,
      responses: {
        ...publicGet.responses,
        404: { description: "The link cannot be used (code `invalid_link`).", problem: true },
        409: { description: "The project is archived (`project_archived`).", problem: true },
      },
    } satisfies EndpointContract;

    const declared = declaredProblemCodes(contract);

    expect(declared).toContain("invalid_link");
    expect(declared).toContain("project_archived");
    expect(declared).not.toContain("not_found");
    expect(declared).not.toContain("conflict");
  });

  it("ignores a backticked word that is not a code, in prose", () => {
    const contract = {
      ...publicGet,
      responses: {
        ...publicGet.responses,
        404: { description: "No task has that `taskId`.", problem: true },
      },
    } satisfies EndpointContract;

    expect(declaredProblemCodes(contract)).toContain("not_found");
  });

  it.each([
    [400, "invalid_request"],
    [401, "unauthenticated"],
    [403, "forbidden"],
    [404, "not_found"],
    [409, "conflict"],
    [429, "rate_limited"],
  ] as const)("declares status %i's base code for prose that names none", (status, code) => {
    const contract = {
      ...publicGet,
      responses: { ...publicGet.responses, [status]: { description: "No.", problem: true } },
    } satisfies EndpointContract;

    expect(declaredProblemCodes(contract)).toContain(code);
  });

  it("refuses prose naming no code under a status that has no base code", () => {
    const contract = {
      ...publicGet,
      responses: { ...publicGet.responses, 422: { description: "No.", problem: true } },
    } satisfies EndpointContract;

    expect(() => declaredProblemCodes(contract)).toThrow(/GET \/api\/v1\/things 422/);
  });

  it("declares nothing for a JSON, empty or event-stream response, even an error status", () => {
    const contract = {
      ...publicGet,
      responses: {
        200: { description: "Things.", schema: thingSchema },
        204: { description: "Nothing.", noContent: true },
        503: { description: "Down.", schema: thingSchema },
      },
    } satisfies EndpointContract;

    expect(sorted(declaredProblemCodes(contract))).toEqual(["internal_error", "invalid_request"]);
  });

  it("declares, on a public operation with no body, only the derived 400 and internal_error", () => {
    expect(sorted(declaredProblemCodes(publicGet))).toEqual(["internal_error", "invalid_request"]);
  });

  it("gives every operation a 500 in prose, whose base code is internal_error", () => {
    expect(operationResponses(publicGet)[500]).toEqual({
      description: expect.stringMatching(/^An unexpected error on the server/) as string,
      problem: true,
    });
  });

  it("declares 413 and 415 on an operation with a body", () => {
    const contract = {
      ...publicGet,
      method: "post",
      request: { body: thingSchema },
    } satisfies EndpointContract;

    expect(sorted(declaredProblemCodes(contract))).toEqual([
      "forbidden",
      "internal_error",
      "invalid_request",
      "payload_too_large",
      "unsupported_media_type",
    ]);
  });

  it.each(["post", "put", "patch", "delete"] as const)(
    "declares the same-origin check's 403 on a public %s",
    (method) => {
      const contract = { ...publicGet, method } satisfies EndpointContract;

      expect(declaredProblemCodes(contract)).toContain("forbidden");
    },
  );

  it("lets a public operation's own 403 replace the same-origin one", () => {
    const contract = {
      ...publicGet,
      method: "post",
      responses: { ...publicGet.responses, 403: { problems: ["invalid_setup_token"] } },
    } satisfies EndpointContract;

    expect(declaredProblemCodes(contract)).not.toContain("forbidden");
  });

  it("declares 401, 403 and the token's 429 on an operation a token may call", () => {
    const contract = {
      ...publicGet,
      access: { kind: "permission", permission: "tasks:read" },
    } satisfies EndpointContract;

    expect(sorted(declaredProblemCodes(contract))).toEqual([
      "forbidden",
      "internal_error",
      "invalid_request",
      "rate_limited",
      "unauthenticated",
    ]);
  });

  it("declares 401 and 403 but no 429 on a session-only operation", () => {
    const contract = { ...publicGet, access: { kind: "session" } } satisfies EndpointContract;

    expect(sorted(declaredProblemCodes(contract))).toEqual([
      "forbidden",
      "internal_error",
      "invalid_request",
      "unauthenticated",
    ]);
  });

  it("declares no token 429 on a session-only permission operation (WS-208)", () => {
    const contract = {
      ...publicGet,
      access: { kind: "permission", permission: "tasks:read", sessionOnly: true },
    } satisfies EndpointContract;

    expect(declaredProblemCodes(contract)).not.toContain("rate_limited");
  });

  it("keeps an own 429's codes beside the token's rate_limited", () => {
    const contract = {
      ...publicGet,
      access: { kind: "authenticated" },
      responses: { ...publicGet.responses, 429: { problems: ["too_many_streams"] } },
    } satisfies EndpointContract;

    const declared = declaredProblemCodes(contract);

    expect(declared).toContain("too_many_streams");
    expect(declared).toContain("rate_limited");
  });

  it("lets an own 403 replace the derived one's base code", () => {
    const contract = {
      ...publicGet,
      access: { kind: "authenticated" },
      responses: {
        ...publicGet.responses,
        403: { problems: ["invalid_setup_token", "setup_token_not_configured"] },
      },
    } satisfies EndpointContract;

    const declared = declaredProblemCodes(contract);

    expect(declared).toContain("invalid_setup_token");
    expect(declared).not.toContain("forbidden");
  });
});
