import { afterEach, beforeEach, describe, expect, expectTypeOf, it, vi } from "vitest";
import { z } from "zod";

import { ApiFailure, callApi, conflictCurrent, everyPage } from "@/lib/api-client";
import type { EndpointContract } from "@/lib/openapi/contract";
import { versionConflictResponse } from "@/lib/openapi/responses";
import { pageSchema, paginationQuerySchema } from "@/lib/schemas/pagination";
import type { ProblemCode } from "@/lib/schemas/problem";

import type { ContractInput } from "./core";
import { type FakeCall, fakeFetch, jsonResponse, problemResponse } from "./fake-fetch";

// The browser adapter of the contract client, at `fetch` (WT-17, WS-159 tests 1, 2, 4, 7).

const thingSchema = z.strictObject({ id: z.string(), name: z.string(), version: z.int() });
type Thing = z.infer<typeof thingSchema>;
const THING: Thing = { id: "t1", name: "First", version: 2 };

const getPart = {
  method: "get",
  path: "/api/v1/things/{thingId}/parts/{partId}",
  summary: "Get a part",
  access: { kind: "authenticated" },
  request: {
    params: z.strictObject({ thingId: z.string(), partId: z.string() }),
    query: z.strictObject({
      tag: z.union([z.string(), z.array(z.string())]).optional(),
      limit: z.coerce.number().optional(),
    }),
  },
  responses: {
    200: { description: "The part.", schema: thingSchema },
    404: { description: "No such part.", problem: true },
  },
} satisfies EndpointContract;

const updateThing = {
  method: "patch",
  path: "/api/v1/things/{thingId}",
  summary: "Update a thing",
  access: { kind: "authenticated" },
  request: {
    params: z.strictObject({ thingId: z.string() }),
    body: z.strictObject({ name: z.string(), version: z.int() }),
  },
  responses: {
    200: { description: "The thing.", schema: thingSchema },
    409: versionConflictResponse(thingSchema, ["project_archived"]),
  },
} satisfies EndpointContract;

const deleteThing = {
  method: "delete",
  path: "/api/v1/things/{thingId}",
  summary: "Delete a thing",
  access: { kind: "authenticated" },
  request: { params: z.strictObject({ thingId: z.string() }) },
  responses: { 204: { description: "Deleted.", noContent: true } },
} satisfies EndpointContract;

const listThings = {
  method: "get",
  path: "/api/v1/things",
  summary: "List things",
  access: { kind: "authenticated" },
  request: { query: paginationQuerySchema.extend({ tag: z.string().optional() }) },
  responses: { 200: { description: "A page.", schema: pageSchema(thingSchema) } },
} satisfies EndpointContract;

const madeSchema = z.strictObject({ outcome: z.literal("created"), id: z.string() });
const countedSchema = z.strictObject({ outcome: z.literal("counted"), times: z.int() });

const reportThing = {
  method: "post",
  path: "/api/v1/things/reports",
  summary: "Report a thing",
  access: { kind: "authenticated" },
  request: { body: z.strictObject({ name: z.string() }) },
  responses: {
    200: { description: "Counted on an existing thing.", schema: countedSchema },
    201: { description: "A new thing.", schema: madeSchema },
  },
} satisfies EndpointContract;

let calls: FakeCall[] = [];

function answer(respond: (call: FakeCall) => Response): void {
  const fake = fakeFetch(respond);
  calls = fake.calls;
  vi.stubGlobal("fetch", fake.fetch);
}

beforeEach(() => {
  answer(() => jsonResponse(200, THING));
});

afterEach(() => {
  vi.unstubAllGlobals();
});

async function failureOf(promise: Promise<unknown>): Promise<ApiFailure> {
  const failure = await promise.then(
    () => null,
    (error: unknown) => error,
  );
  if (!(failure instanceof ApiFailure)) throw new Error("expected an ApiFailure");
  return failure;
}

describe("callApi: the request", () => {
  it("sends the contract's method and path, each path parameter encoded", async () => {
    await callApi(getPart, { params: { thingId: "a b/c", partId: "x?y#z" } });

    expect(calls.map(({ method, url }) => `${method} ${url}`)).toEqual([
      "GET /api/v1/things/a%20b%2Fc/parts/x%3Fy%23z",
    ]);
    expect(calls[0]?.body).toBeNull();
  });

  it("sends a list query value as repeated parameters, in the input's order", async () => {
    await callApi(getPart, {
      params: { thingId: "t1", partId: "p1" },
      query: { tag: ["one", "two & three"], limit: 5 },
    });

    expect(calls[0]?.url).toBe("/api/v1/things/t1/parts/p1?tag=one&tag=two%20%26%20three&limit=5");
  });

  it("leaves out a query value that is undefined", async () => {
    await callApi(getPart, {
      params: { thingId: "t1", partId: "p1" },
      query: { tag: undefined, limit: 5 },
    });

    expect(calls[0]?.url).toBe("/api/v1/things/t1/parts/p1?limit=5");
  });

  it("sends the body as JSON when the contract has one", async () => {
    await callApi(updateThing, { params: { thingId: "t1" }, body: { name: "New", version: 2 } });

    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.url).toBe("/api/v1/things/t1");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "null")).toEqual({ name: "New", version: 2 });
  });

  it("types the input from the contract's request", () => {
    expectTypeOf<ContractInput<typeof updateThing>>().toEqualTypeOf<{
      params: { thingId: string };
      body: { name: string; version: number };
    }>();
    expectTypeOf<ContractInput<typeof listThings>>().toEqualTypeOf<{
      query?: { limit?: unknown; cursor?: string | undefined; tag?: string | undefined };
    }>();
  });

  it("lets a network error through, as fetch throws it", async () => {
    vi.stubGlobal("fetch", () => Promise.reject(new TypeError("Failed to fetch")));

    await expect(callApi(deleteThing, { params: { thingId: "t1" } })).rejects.toThrow(
      "Failed to fetch",
    );
  });
});

describe("callApi: the answer", () => {
  it("parses a success with the contract's 2xx schema", async () => {
    const thing = await callApi(updateThing, {
      params: { thingId: "t1" },
      body: { name: "First", version: 1 },
    });

    expect(thing).toEqual(THING);
    expectTypeOf(thing).toEqualTypeOf<Thing>();
  });

  it("answers null for a 204, reading no body", async () => {
    answer(() => new Response(null, { status: 204 }));

    const answered = await callApi(deleteThing, { params: { thingId: "t1" } });

    expect(answered).toBeNull();
    expectTypeOf(answered).toEqualTypeOf<null>();
  });

  it("parses each success with the schema of the status answered", async () => {
    answer(() => jsonResponse(201, { outcome: "created", id: "t9" }));
    const made = await callApi(reportThing, { body: { name: "New" } });
    answer(() => jsonResponse(200, { outcome: "counted", times: 3 }));
    const counted = await callApi(reportThing, { body: { name: "New" } });

    expect(made).toEqual({ outcome: "created", id: "t9" });
    expect(counted).toEqual({ outcome: "counted", times: 3 });
    expectTypeOf(made).toEqualTypeOf<z.infer<typeof madeSchema> | z.infer<typeof countedSchema>>();
  });

  it("throws an ApiFailure with no code for a success of the other status's shape", async () => {
    answer(() => jsonResponse(200, { outcome: "created", id: "t9" }));

    const failure = await failureOf(callApi(reportThing, { body: { name: "New" } }));

    expect(failure).toMatchObject({ status: 200, code: null });
  });

  it("throws an ApiFailure with no code for a 2xx the contract does not list", async () => {
    answer(() => new Response(null, { status: 204 }));

    const failure = await failureOf(callApi(reportThing, { body: { name: "New" } }));

    expect(failure).toMatchObject({ status: 204, code: null });
  });

  it("throws an ApiFailure with no code for a success that does not match", async () => {
    answer(() => jsonResponse(200, { unexpected: true }));

    const failure = await failureOf(callApi(getPart, { params: { thingId: "t", partId: "p" } }));

    expect(failure.status).toBe(200);
    expect(failure.code).toBeNull();
  });
});

describe("callApi: failures", () => {
  it("throws an ApiFailure with its status, typed code and field errors", async () => {
    const errors = [{ path: "name", message: "Required" }];
    answer(() => problemResponse(400, "invalid_request", "Not valid.", { errors }));

    const failure = await failureOf(
      callApi(updateThing, { params: { thingId: "t1" }, body: { name: "", version: 1 } }),
    );

    expect(failure).toMatchObject({ status: 400, code: "invalid_request", errors });
    expect(failure.contract).toBe(updateThing);
    expectTypeOf(failure.code).toEqualTypeOf<ProblemCode | null>();
  });

  it("keeps a code it does not know as no code, with the body", async () => {
    answer(() => problemResponse(409, "brand_new_rule", "A newer server."));

    const failure = await failureOf(callApi(deleteThing, { params: { thingId: "t1" } }));

    expect(failure.status).toBe(409);
    expect(failure.code).toBeNull();
    expect(failure.body).toMatchObject({ code: "brand_new_rule" });
  });

  it("parses a version conflict's current with the contract's entity schema", async () => {
    const current = { ...THING, version: 5 };
    answer(() => problemResponse(409, "version_conflict", "Changed.", { current }));

    const failure = await failureOf(
      callApi(updateThing, { params: { thingId: "t1" }, body: { name: "N", version: 2 } }),
    );
    const latest = conflictCurrent(updateThing, failure);

    expect(latest).toEqual(current);
    expectTypeOf(latest).toEqualTypeOf<Thing | null>();
    expect(conflictCurrent(getPart, failure)).toBeNull();
    expect(conflictCurrent(updateThing, new Error("not a failure"))).toBeNull();
  });

  it("answers no current when the conflict's current does not match the entity", async () => {
    answer(() => problemResponse(409, "version_conflict", "Changed.", { current: { id: 1 } }));

    const failure = await failureOf(
      callApi(updateThing, { params: { thingId: "t1" }, body: { name: "N", version: 2 } }),
    );

    expect(failure.code).toBe("version_conflict");
    expect(conflictCurrent(updateThing, failure)).toBeNull();
  });

  it("keeps a failure's Retry-After as retryAfter, and null without one", async () => {
    answer(() => {
      const response = problemResponse(429, "rate_limited", "Too many.");
      response.headers.set("Retry-After", "30");
      return response;
    });
    const limited = await failureOf(callApi(deleteThing, { params: { thingId: "t1" } }));
    answer(() => problemResponse(404, "not_found", "Gone."));
    const missing = await failureOf(callApi(deleteThing, { params: { thingId: "t1" } }));

    expect(limited).toMatchObject({ status: 429, code: "rate_limited", retryAfter: "30" });
    expect(missing.retryAfter).toBeNull();
  });

  it("builds an ApiFailure from one object, its other fields defaulted", () => {
    const failure = new ApiFailure({ status: 409, code: "project_archived" });

    expect(failure).toMatchObject({
      status: 409,
      code: "project_archived",
      errors: [],
      body: null,
      current: undefined,
      contract: null,
      retryAfter: null,
    });
    expect(failure.message).toBe("The API answered 409.");
  });

  it("throws an ApiFailure with no code for an answer that is not a problem", async () => {
    answer(() => new Response("Bad gateway", { status: 502 }));

    const failure = await failureOf(callApi(deleteThing, { params: { thingId: "t1" } }));

    expect(failure).toMatchObject({ status: 502, code: null, errors: [] });
  });
});

describe("everyPage", () => {
  it("asks the largest page, follows the cursor and answers every item", async () => {
    const second = { ...THING, id: "t2" };
    answer(({ url }) =>
      url.includes("cursor=")
        ? jsonResponse(200, { items: [second], nextCursor: null })
        : jsonResponse(200, { items: [THING], nextCursor: "next page/1" }),
    );

    const things = await everyPage(listThings, { query: { tag: "red" } });

    expect(things).toEqual([THING, second]);
    expectTypeOf(things).toEqualTypeOf<Thing[]>();
    expect(calls.map(({ url }) => url)).toEqual([
      "/api/v1/things?limit=100&tag=red",
      "/api/v1/things?limit=100&tag=red&cursor=next%20page%2F1",
    ]);
  });

  it("asks the largest page even when the caller's query names a limit", async () => {
    answer(() => jsonResponse(200, { items: [THING], nextCursor: null }));

    await everyPage(listThings, { query: { limit: 5, tag: "red" } });

    expect(calls.map(({ url }) => url)).toEqual(["/api/v1/things?limit=100&tag=red"]);
  });

  it("throws the first page's failure", async () => {
    answer(() => problemResponse(404, "not_found", "Gone."));

    const failure = await failureOf(everyPage(listThings));

    expect(failure.code).toBe("not_found");
    expect(calls).toHaveLength(1);
  });
});
