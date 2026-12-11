import { DrizzleQueryError } from "drizzle-orm/errors";
import { describe, expect, expectTypeOf, it, vi } from "vitest";
import { z } from "zod";

import type { EndpointContract } from "@/lib/openapi/contract";
import { problemSchema } from "@/lib/schemas/problem";

import { notFound, rateLimited, versionConflict } from "./errors";
import * as routeModule from "./route";
import {
  json,
  MAX_JSON_BODY_BYTES,
  noContent,
  route,
  type RouteInput,
  unknownPathRoute,
} from "./route";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const URL_BASE = "http://localhost/api/v1/things";
const APP_URL = "http://localhost";

/**
 * A public operation: the wrapper checks only the origin, never credentials. It declares the
 * problems the tests below throw through it (WS-232).
 */
const publicThing = {
  method: "get",
  path: "/api/v1/things",
  summary: "Things",
  access: { kind: "public" },
  responses: {
    200: { description: "Things.", noContent: true },
    404: { description: "No such thing.", problem: true },
    409: { problems: ["version_conflict"] },
    429: { description: "Too many requests.", problem: true },
  },
} satisfies EndpointContract;

function get(headers?: Record<string, string>): Request {
  return new Request(URL_BASE, headers ? { headers } : {});
}

function post(body: string, contentType: string | null = "application/json"): Request {
  return new Request(URL_BASE, {
    method: "POST",
    body,
    headers: {
      Origin: APP_URL,
      ...(contentType === null ? {} : { "Content-Type": contentType }),
    },
  });
}

async function problemOf(response: Response): Promise<z.infer<typeof problemSchema>> {
  return problemSchema.parse(await response.json());
}

const thingSchema = z.strictObject({
  title: z.string().min(1),
  evidence: z.strictObject({ http: z.strictObject({ status: z.int() }) }).optional(),
});

const quiet = { logError: () => undefined, appUrl: APP_URL };

/**
 * Sends `request` to a public operation whose contract takes `schema` as its body (WS-158),
 * and answers with the body route() handed the handler.
 */
async function bodyThrough(request: Request, schema: z.ZodType = thingSchema): Promise<Response> {
  const postThing = {
    ...publicThing,
    method: "post",
    request: { body: schema },
  } satisfies EndpointContract;
  return route(postThing, ({ body }) => json(body), quiet)(request, undefined);
}

describe("route", () => {
  it("turns a thrown ApiError into its problem response", async () => {
    const handler = route(publicThing, () => {
      throw notFound("No such thing.");
    });

    const response = await handler(get(), undefined);

    expect(response.status).toBe(404);
    expect(response.headers.get("Content-Type")).toBe("application/problem+json");
    expect(await problemOf(response)).toMatchObject({
      type: "about:blank",
      title: "Not Found",
      status: 404,
      code: "not_found",
      detail: "No such thing.",
    });
  });

  it("sends Retry-After with a rate limit", async () => {
    const handler = route(publicThing, () => {
      throw rateLimited(30);
    });

    const response = await handler(get(), undefined);

    expect(response.status).toBe(429);
    expect(response.headers.get("Retry-After")).toBe("30");
  });

  it("turns an unexpected exception into internal_error without leaking it", async () => {
    const handler = route(
      publicThing,
      () => {
        throw new Error("secret detail at /srv/app/db.ts");
      },
      { logError: () => undefined },
    );

    const response = await handler(get(), undefined);
    const text = await response.clone().text();

    expect(response.status).toBe(500);
    expect(await problemOf(response)).toMatchObject({ code: "internal_error", status: 500 });
    expect(text).not.toContain("secret detail");
    expect(text).not.toContain("db.ts");
    expect(text).not.toContain("stack");
  });

  it("logs an unexpected exception with the request id of the response", async () => {
    const logError = vi.fn<(message: string) => void>();
    const handler = route(
      publicThing,
      () => {
        throw new TypeError("boom");
      },
      { logError },
    );

    const response = await handler(get(), undefined);
    const requestId = response.headers.get("X-Request-Id") ?? "missing";

    expect(logError).toHaveBeenCalledTimes(1);
    expect(logError.mock.calls[0]?.[0]).toBe(`Request ${requestId} failed: TypeError`);
  });

  it("logs a failed query by its class name only, never its query or parameters (WS-042)", async () => {
    const marker = "MARKER-hunter2-MARKER";
    const logError = vi.fn<(message: string) => void>();
    const handler = route(
      publicThing,
      () => {
        throw new DrizzleQueryError(`select * from accounts where email = '${marker}'`, [marker]);
      },
      { logError },
    );

    const response = await handler(get(), undefined);
    const requestId = response.headers.get("X-Request-Id") ?? "missing";

    expect(logError).toHaveBeenCalledTimes(1);
    expect(logError.mock.calls[0]?.[0]).toBe(`Request ${requestId} failed: DrizzleQueryError`);
    expect(response.status).toBe(500);
    const text = await response.text();
    expect(text).not.toContain(marker);
    expect(problemSchema.parse(JSON.parse(text)).requestId).toBe(requestId);
  });

  it("does not log expected API errors", async () => {
    const logError = vi.fn<(message: string) => void>();
    const handler = route(
      publicThing,
      () => {
        throw notFound();
      },
      { logError },
    );

    await handler(get(), undefined);

    expect(logError).not.toHaveBeenCalled();
  });

  it("adds no-store and a request id to a successful response, keeping the rest", async () => {
    const handler = route(publicThing, () => json({ ok: true }, 201));

    const response = await handler(get(), undefined);

    expect(response.status).toBe(201);
    expect(response.headers.get("Cache-Control")).toBe("no-store");
    expect(response.headers.get("X-Request-Id")).toMatch(UUID);
    expect(response.headers.get("Content-Type")).toContain("application/json");
    expect(await response.json()).toEqual({ ok: true });
  });

  it("keeps a handler's Cache-Control that already holds no-store, and only then (WS-047)", async () => {
    const stricter = route(
      publicThing,
      () => new Response("x", { headers: { "Cache-Control": "no-store, no-transform" } }),
    );
    const weaker = route(
      publicThing,
      () => new Response("x", { headers: { "Cache-Control": "public, max-age=60" } }),
    );

    expect((await stricter(get(), undefined)).headers.get("Cache-Control")).toBe(
      "no-store, no-transform",
    );
    expect((await weaker(get(), undefined)).headers.get("Cache-Control")).toBe("no-store");
  });

  it("handles a response with no body", async () => {
    const handler = route(publicThing, () => noContent());

    const response = await handler(get(), undefined);

    expect(response.status).toBe(204);
    expect(response.headers.get("Cache-Control")).toBe("no-store");
    expect(response.headers.get("X-Request-Id")).toMatch(UUID);
    expect(await response.text()).toBe("");
  });

  it("repeats the request id header in the error body", async () => {
    const handler = route(publicThing, () => {
      throw notFound();
    });

    const response = await handler(get(), undefined);

    expect(response.headers.get("Cache-Control")).toBe("no-store");
    expect((await problemOf(response)).requestId).toBe(response.headers.get("X-Request-Id"));
  });

  it("generates a new id per request and ignores an incoming X-Request-Id", async () => {
    const handler = route(publicThing, () => noContent());
    const supplied = "11111111-1111-4111-8111-111111111111";

    const first = await handler(get({ "X-Request-Id": supplied }), undefined);
    const second = await handler(get({ "X-Request-Id": supplied }), undefined);

    expect(first.headers.get("X-Request-Id")).toMatch(UUID);
    expect(first.headers.get("X-Request-Id")).not.toBe(supplied);
    expect(first.headers.get("X-Request-Id")).not.toBe(second.headers.get("X-Request-Id"));
  });

  it("passes the request to the handler", async () => {
    const handler = route(publicThing, ({ request }) => json({ method: request.method }));

    const response = await handler(get(), undefined);

    expect(await response.json()).toEqual({ method: "GET" });
  });
});

describe("route and version conflicts (WS-027)", () => {
  it("sends the current entity in the problem body, and no current on other problems", async () => {
    const current = { id: "x", name: "Board", version: 4 };
    const conflicting = route(publicThing, () => {
      throw versionConflict(current);
    });
    const missing = route(publicThing, () => {
      throw notFound();
    });

    const response = await conflicting(get(), undefined);
    const other = await missing(get(), undefined);

    expect(response.status).toBe(409);
    const body = problemSchema.parse(await response.json());
    expect(body).toMatchObject({ code: "version_conflict", current });
    expect(Object.keys(problemSchema.parse(await other.json()))).not.toContain("current");
  });
});

describe("route with a public contract", () => {
  const options = { appUrl: APP_URL, logError: () => undefined };

  function postFrom(origin: string | null): Request {
    return new Request(URL_BASE, {
      method: "POST",
      headers: origin === null ? {} : { Origin: origin },
    });
  }

  it("rejects a state-changing request from another origin, or with none, before the handler", async () => {
    for (const method of ["POST", "PUT", "PATCH", "DELETE"]) {
      for (const origin of ["https://evil.example", null]) {
        const handler = vi.fn(() => noContent());
        const request = new Request(URL_BASE, {
          method,
          headers: origin === null ? {} : { Origin: origin },
        });

        const contract = {
          ...publicThing,
          method: method.toLowerCase() as "post" | "put" | "patch" | "delete",
        } satisfies EndpointContract;

        const response = await route(contract, handler, options)(request, undefined);

        expect(response.status, `${method} from ${String(origin)}`).toBe(403);
        expect((await problemOf(response)).code).toBe("forbidden");
        expect(handler).not.toHaveBeenCalled();
      }
    }
  });

  it("lets a same-origin state-changing request reach the handler", async () => {
    const handler = vi.fn(() => noContent());

    const response = await route(publicThing, handler, options)(postFrom(APP_URL), undefined);

    expect(response.status).toBe(204);
    expect(handler).toHaveBeenCalledOnce();
  });

  it("needs no Origin on GET, and hands the handler no authentication", async () => {
    const received: unknown[] = [];
    const handler = vi.fn((_input: unknown, auth: undefined) => {
      received.push(auth);
      return json({ ok: true });
    });

    const response = await route(publicThing, handler, options)(get(), undefined);

    expect(response.status).toBe(200);
    expect(received).toEqual([undefined]);
  });

  it("exposes the contract it was built from", () => {
    const handler = route(publicThing, () => noContent(), options);

    expect(handler.contract).toBe(publicThing);
  });
});

describe("route and the query string (WS-083)", () => {
  const options = { appUrl: APP_URL, logError: () => undefined };

  it("answers 400 naming each parameter of a query the contract does not declare", async () => {
    const handler = vi.fn(() => noContent());

    const response = await route(
      publicThing,
      handler,
      options,
    )(new Request(`${URL_BASE}?x=1&y=2&x=3`), undefined);

    expect(response.status).toBe(400);
    const problem = await problemOf(response);
    expect(problem.code).toBe("invalid_request");
    expect(problem.detail).toBe("The query string is not valid.");
    expect(problem.errors).toEqual([
      { path: "x", message: "Unknown field" },
      { path: "y", message: "Unknown field" },
    ]);
    expect(handler).not.toHaveBeenCalled();
  });

  it("lets a request with no query, or an empty one, reach the handler", async () => {
    for (const url of [URL_BASE, `${URL_BASE}?`]) {
      const handler = vi.fn(() => noContent());

      const response = await route(publicThing, handler, options)(new Request(url), undefined);

      expect(response.status, url).toBe(204);
      expect(handler).toHaveBeenCalledOnce();
    }
  });

  it("leaves a contract's declared query to its own schema", async () => {
    const listThings = {
      ...publicThing,
      request: { query: z.strictObject({ limit: z.string().optional() }) },
    } satisfies EndpointContract;
    const handler = vi.fn(() => noContent());

    const wrapped = route(listThings, handler, options);

    const declared = await wrapped(new Request(`${URL_BASE}?limit=5`), undefined);
    const unknown = await wrapped(new Request(`${URL_BASE}?limit=5&other=1`), undefined);

    expect(declared.status).toBe(204);
    expect(unknown.status).toBe(400);
    expect((await problemOf(unknown)).errors).toEqual([
      { path: "other", message: "Unknown field" },
    ]);
    expect(handler).toHaveBeenCalledOnce();
  });
});

describe("route and the problem codes its contract declares (WS-232)", () => {
  const withNotFound = {
    ...publicThing,
    responses: {
      200: { description: "Things.", noContent: true },
      404: { description: "No such thing.", problem: true },
    },
  } satisfies EndpointContract;

  function throwing(mode: "fail" | "warn") {
    const logError = vi.fn<(message: string) => void>();
    const logWarning = vi.fn<(message: string) => void>();
    const handler = route(
      withNotFound,
      () => {
        throw versionConflict({ secret: "of the entity" });
      },
      { ...quiet, logError, logWarning, undeclaredProblems: mode },
    );
    return { handler, logError, logWarning };
  }

  it("answers a declared code as before, in either mode, and logs nothing", async () => {
    for (const mode of ["fail", "warn"] as const) {
      const logError = vi.fn<(message: string) => void>();
      const logWarning = vi.fn<(message: string) => void>();
      const handler = route(
        withNotFound,
        () => {
          throw notFound("No such thing.");
        },
        { ...quiet, logError, logWarning, undeclaredProblems: mode },
      );

      const response = await handler(get(), undefined);

      expect(response.status).toBe(404);
      expect((await problemOf(response)).code).toBe("not_found");
      expect(logError).not.toHaveBeenCalled();
      expect(logWarning).not.toHaveBeenCalled();
    }
  });

  it("outside production, fails an undeclared code: internal_error, logged with the operation, status and code", async () => {
    const { handler, logError, logWarning } = throwing("fail");

    const response = await handler(get(), undefined);

    expect(response.status).toBe(500);
    const body = await problemOf(response);
    expect(body.code).toBe("internal_error");
    expect(JSON.stringify(body)).not.toContain("version_conflict");
    expect(logError).toHaveBeenCalledOnce();
    const [message] = logError.mock.calls[0] ?? [];
    expect(message).toContain(body.requestId);
    expect(message).toContain("GET /api/v1/things");
    expect(message).toContain("409 version_conflict");
    expect(message).not.toContain("of the entity");
    expect(logWarning).not.toHaveBeenCalled();
  });

  it("in production, answers an undeclared code as before, with one warning and nothing of the request", async () => {
    const { handler, logError, logWarning } = throwing("warn");
    const request = new Request(URL_BASE, {
      headers: {
        Authorization: "Bearer opk_secret",
        Cookie: "note=private-cookie",
        "User-Agent": "private-agent",
      },
    });

    const response = await handler(request, undefined);

    expect(response.status).toBe(409);
    expect(await problemOf(response)).toMatchObject({
      code: "version_conflict",
      current: { secret: "of the entity" },
    });
    expect(logError).not.toHaveBeenCalled();
    expect(logWarning).toHaveBeenCalledOnce();
    const [message = ""] = logWarning.mock.calls[0] ?? [];
    expect(message).toContain("GET /api/v1/things");
    expect(message).toContain("409 version_conflict");
    for (const leak of ["private-cookie", "opk_secret", "private-agent", "of the entity"]) {
      expect(message).not.toContain(leak);
    }
  });

  it("checks nothing on the catch-all of unknown paths, which has no contract", async () => {
    const handler = unknownPathRoute(
      () => {
        throw versionConflict({});
      },
      { ...quiet, undeclaredProblems: "fail" },
    );

    expect((await handler(get(), undefined)).status).toBe(409);
  });
});

describe("unknownPathRoute", () => {
  it("converts errors and adds the shared headers, and carries no contract", async () => {
    const handler = unknownPathRoute(() => {
      throw notFound("Nothing here.");
    });

    const response = await handler(postFrom404(), undefined);

    expect(response.status).toBe(404);
    expect(response.headers.get("Cache-Control")).toBe("no-store");
    expect(response.headers.get("X-Request-Id")).toMatch(UUID);
    expect("contract" in handler).toBe(false);
  });

  function postFrom404(): Request {
    // No Origin: the catch-all changes nothing, so it is not checked.
    return new Request(URL_BASE, { method: "POST" });
  }
});

describe("route and the body (WS-158)", () => {
  it("returns the typed, validated body", async () => {
    const response = await bodyThrough(post('{"title":"A"}'));

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ title: "A" });
  });

  it("accepts a JSON content type with a charset", async () => {
    const response = await bodyThrough(post('{"title":"A"}', "application/json; charset=utf-8"));

    expect(response.status).toBe(200);
  });

  it("rejects malformed JSON with invalid_request", async () => {
    const response = await bodyThrough(post('{"title":'));

    expect(response.status).toBe(400);
    const problem = await problemOf(response);
    expect(problem.code).toBe("invalid_request");
    expect(problem.errors).toBeUndefined();
  });

  it("reports one entry per failing field, with dotted paths", async () => {
    const response = await bodyThrough(
      post(JSON.stringify({ title: "", evidence: { http: { status: "500" } } })),
    );

    expect(response.status).toBe(400);
    const problem = await problemOf(response);
    expect(problem.code).toBe("invalid_request");
    expect(problem.errors?.map((error) => error.path).sort()).toEqual([
      "evidence.http.status",
      "title",
    ]);
    for (const error of problem.errors ?? []) {
      expect(error.message.length).toBeGreaterThan(0);
    }
  });

  it("reports each unknown field by name", async () => {
    const response = await bodyThrough(
      post(JSON.stringify({ title: "A", titel: "B", evidence: { http: { status: 1, x: 2 } } })),
    );

    const problem = await problemOf(response);
    expect(problem.errors?.map((error) => error.path).sort()).toEqual(["evidence.http.x", "titel"]);
  });

  it("reports a body of the wrong shape at the root", async () => {
    const response = await bodyThrough(post("[1,2]"));

    const problem = await problemOf(response);
    expect(problem.errors).toHaveLength(1);
    expect(problem.errors?.[0]?.path).toBe("");
  });

  // Field names are reported (see above); the values sent for them never are.
  it("never echoes a rejected value", async () => {
    const marker = "MARKER-hunter2-MARKER";
    const response = await bodyThrough(
      post(
        JSON.stringify({
          title: 12345678,
          extra: marker,
          kind: marker,
          evidence: { http: { status: marker } },
        }),
      ),
      z.strictObject({ ...thingSchema.shape, kind: z.enum(["a"]) }),
    );
    const text = await response.text();

    expect(response.status).toBe(400);
    expect(text).not.toContain("hunter2");
    expect(text).not.toContain("12345678");
  });

  it.each([["text/plain"], ["application/x-www-form-urlencoded"], [null]])(
    "rejects content type %s with 415",
    async (contentType) => {
      const response = await bodyThrough(post('{"title":"A"}', contentType));

      expect(response.status).toBe(415);
      expect((await problemOf(response)).code).toBe("unsupported_media_type");
    },
  );
});

describe("route and the body budget (WS-044)", () => {
  const anything = z.unknown();
  const encoder = new TextEncoder();

  /** A JSON string literal whose encoded size is exactly `bytes` (ASCII only). */
  function jsonOfSize(bytes: number): string {
    return `"${"a".repeat(bytes - 2)}"`;
  }

  /** A body sent as a stream of chunks, counting how many were pulled. */
  function streamed(
    chunks: Uint8Array[],
    headers: Record<string, string> = {},
  ): { request: Request; pulled: () => number; cancelled: () => boolean } {
    let index = 0;
    let wasCancelled = false;
    const body = new ReadableStream<Uint8Array>({
      pull(controller) {
        const chunk = chunks[index];
        index += 1;
        if (chunk === undefined) controller.close();
        else controller.enqueue(chunk);
      },
      cancel() {
        wasCancelled = true;
      },
    });
    const request = new Request(URL_BASE, {
      method: "POST",
      body,
      headers: { Origin: APP_URL, "Content-Type": "application/json", ...headers },
      duplex: "half",
    } as RequestInit);
    return { request, pulled: () => index, cancelled: () => wasCancelled };
  }

  async function codeOf(response: Response): Promise<string> {
    return (await problemOf(response)).code;
  }

  it("is 512 KiB", () => {
    expect(MAX_JSON_BODY_BYTES).toBe(524_288);
  });

  it("reads a body exactly at the budget, and one byte under, as before", async () => {
    for (const size of [MAX_JSON_BODY_BYTES, MAX_JSON_BODY_BYTES - 1]) {
      const body = jsonOfSize(size);
      expect(encoder.encode(body).byteLength).toBe(size);
      const response = await bodyThrough(post(body), anything);
      expect(response.status, String(size)).toBe(200);
      expect(await response.json()).toBe(JSON.parse(body));
    }
  });

  it("refuses one byte over with 413 from Content-Length, without reading the body", async () => {
    const chunk = encoder.encode(jsonOfSize(MAX_JSON_BODY_BYTES + 1));
    const sent = streamed([chunk], { "Content-Length": String(chunk.byteLength) });

    const response = await bodyThrough(sent.request, anything);

    expect(response.status).toBe(413);
    expect(await codeOf(response)).toBe("payload_too_large");
    // A ReadableStream may queue one chunk as soon as it is made; nothing is read after.
    expect(sent.pulled()).toBeLessThanOrEqual(1);
  });

  it("counts a body without Content-Length, and stops after the budget plus one chunk", async () => {
    const chunkSize = 64 * 1024;
    const chunks = Array.from({ length: 40 }, () => encoder.encode("a".repeat(chunkSize)));
    const sent = streamed(chunks);

    const response = await bodyThrough(sent.request, anything);

    expect(response.status).toBe(413);
    expect(await codeOf(response)).toBe("payload_too_large");
    expect(sent.pulled() * chunkSize).toBeLessThanOrEqual(MAX_JSON_BODY_BYTES + 2 * chunkSize);
    expect(sent.cancelled()).toBe(true);
  });

  it("refuses a body larger than its Content-Length claims", async () => {
    const chunks = Array.from({ length: 12 }, () => encoder.encode("a".repeat(64 * 1024)));
    const sent = streamed(chunks, { "Content-Length": "10" });

    const response = await bodyThrough(sent.request, anything);

    expect(response.status).toBe(413);
  });

  it.each(["abc", "-1", "1e9", ""])("ignores a Content-Length of %j", async (length) => {
    const small = streamed([encoder.encode('{"title":"A"}')], { "Content-Length": length });
    expect((await bodyThrough(small.request, anything)).status).toBe(200);

    const large = streamed(
      Array.from({ length: 12 }, () => encoder.encode("a".repeat(64 * 1024))),
      { "Content-Length": length },
    );
    expect((await bodyThrough(large.request, anything)).status).toBe(413);
  });

  it("counts bytes, not characters: 200 000 three-byte characters are 600 000 bytes", async () => {
    const body = JSON.stringify("€".repeat(200_000));
    expect(body.length).toBeLessThan(MAX_JSON_BODY_BYTES);
    expect(encoder.encode(body).byteLength).toBe(600_002);

    const response = await bodyThrough(post(body), anything);

    expect(response.status).toBe(413);
  });

  it("keeps 400 for malformed JSON, and makes a body that breaks off 400, not 500", async () => {
    const malformed = await bodyThrough(post('{"title":'), anything);
    expect(malformed.status).toBe(400);
    expect((await problemOf(malformed)).detail).toBe("The request body is not valid JSON.");

    let sentOnce = false;
    const broken = new Request(URL_BASE, {
      method: "POST",
      body: new ReadableStream<Uint8Array>({
        pull(controller) {
          if (sentOnce) {
            controller.error(new Error("connection reset"));
            return;
          }
          sentOnce = true;
          controller.enqueue(encoder.encode('{"title":'));
        },
      }),
      headers: { Origin: APP_URL, "Content-Type": "application/json" },
      duplex: "half",
    } as RequestInit);
    const response = await bodyThrough(broken, anything);
    expect(response.status).toBe(400);
    expect((await problemOf(response)).code).toBe("invalid_request");
  });

  it("checks the content type first: an oversized text/plain body is still 415", async () => {
    const response = await bodyThrough(
      post(jsonOfSize(MAX_JSON_BODY_BYTES + 10), "text/plain"),
      anything,
    );

    expect(response.status).toBe(415);
  });

  it("parses a byte order mark and multibyte text as request.json() does", async () => {
    for (const body of ['\uFEFF{"title":"Ação ✓ 東京"}', '{"title":"emoji 😀"}']) {
      const expected: unknown = await new Request(URL_BASE, { method: "POST", body }).json();
      const response = await bodyThrough(post(body), anything);
      expect(response.status).toBe(200);
      expect(await response.json()).toEqual(expected);
    }
  });
});

describe("route and a declared query (WS-158)", () => {
  const querySchema = z.strictObject({
    limit: z.coerce.number().int().min(1).max(100).default(50),
    cursor: z.string().min(1).optional(),
    label: z.array(z.string()).optional(),
  });

  // An operation that declares its query, so route() validates it with that schema.
  const listThings = {
    ...publicThing,
    request: { query: querySchema },
  } satisfies EndpointContract;

  function queryThrough(query: string): Promise<Response> {
    return route(
      listThings,
      ({ query: parsed }) => json(parsed),
      quiet,
    )(new Request(`${URL_BASE}${query}`), undefined);
  }

  it("hands the handler typed values with defaults applied", async () => {
    const response = await queryThrough("?cursor=abc");

    expect(await response.json()).toEqual({ limit: 50, cursor: "abc" });
  });

  it("gives a repeated parameter as a list", async () => {
    const response = await queryThrough("?label=a&label=b&limit=10");

    expect(await response.json()).toEqual({ limit: 10, label: ["a", "b"] });
  });

  it("rejects invalid and unknown parameters with their names", async () => {
    const response = await queryThrough("?limit=500&page=2");

    expect(response.status).toBe(400);
    const problem = await problemOf(response);
    expect(problem.code).toBe("invalid_request");
    expect(problem.detail).toBe("The query string is not valid.");
    expect(problem.errors?.map((error) => error.path).sort()).toEqual(["limit", "page"]);
  });
});

describe("route and the path (WS-158)", () => {
  const projectId = "0193a1c2-7b6a-7c3e-8f10-2a4b6c8d0e1f";
  const projectThing = {
    ...publicThing,
    path: "/api/v1/things/{projectId}",
    request: { params: z.strictObject({ projectId: z.uuid() }) },
  } satisfies EndpointContract;

  function paramsThrough(params: unknown): Promise<Response> {
    return route(
      projectThing,
      ({ params: parsed }) => json(parsed),
      quiet,
    )(get(), {
      params: Promise.resolve(params),
    });
  }

  it("awaits the path parameters Next.js passes and hands them over typed", async () => {
    const response = await paramsThrough({ projectId });

    expect(await response.json()).toEqual({ projectId });
  });

  it("rejects an invalid path parameter with its name", async () => {
    const response = await paramsThrough({ projectId: "42" });

    expect(response.status).toBe(400);
    const problem = await problemOf(response);
    expect(problem.detail).toBe("The request path is not valid.");
    expect(problem.errors?.map((error) => error.path)).toEqual(["projectId"]);
  });
});

describe("route hands the handler its input from the contract (WS-158)", () => {
  const projectId = "0193a1c2-7b6a-7c3e-8f10-2a4b6c8d0e1f";
  // No real operation takes both a query and a body; route() reads whatever is declared.
  const everything = {
    ...publicThing,
    method: "post",
    path: "/api/v1/things/{projectId}",
    request: {
      params: z.strictObject({ projectId: z.uuid() }),
      query: z.strictObject({ dryRun: z.enum(["yes", "no"]).default("no") }),
      body: thingSchema,
    },
  } satisfies EndpointContract;

  function send(query: string, body: string | ReadableStream<Uint8Array>): Request {
    return new Request(`${URL_BASE}/${projectId}${query}`, {
      method: "POST",
      body,
      headers: { Origin: APP_URL, "Content-Type": "application/json" },
      duplex: "half",
    } as RequestInit);
  }

  function context(params: unknown = { projectId }) {
    return { params: Promise.resolve(params) };
  }

  it("parses params, query and body with the contract's schemas", async () => {
    const received: unknown[] = [];
    const handler = route(
      everything,
      ({ params, query, body, request }) => {
        received.push({ params, query, body, method: request.method });
        return noContent();
      },
      quiet,
    );

    const response = await handler(send("", '{"title":"A"}'), context());

    expect(response.status).toBe(204);
    expect(received).toEqual([
      { params: { projectId }, query: { dryRun: "no" }, body: { title: "A" }, method: "POST" },
    ]);
  });

  it("types each part from its schema, and leaves out the parts a contract lacks", () => {
    expectTypeOf<RouteInput<typeof everything>>().toEqualTypeOf<{
      request: Request;
      params: { projectId: string };
      query: { dryRun: "yes" | "no" };
      body: z.output<typeof thingSchema>;
    }>();
    expectTypeOf<RouteInput<typeof publicThing>>().toEqualTypeOf<{ request: Request }>();
  });

  it("answers 400 for a bad path before it reads the query or the body", async () => {
    const body = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(new TextEncoder().encode("not json"));
        controller.close();
      },
    });
    const request = send("?dryRun=maybe", body);

    const response = await route(
      everything,
      () => noContent(),
      quiet,
    )(request, context({ projectId: "42" }));

    expect(response.status).toBe(400);
    const problem = await problemOf(response);
    expect(problem.detail).toBe("The request path is not valid.");
    expect(problem.errors?.map((error) => error.path)).toEqual(["projectId"]);
    expect(request.bodyUsed).toBe(false);
  });

  it("answers for the query before it reads the body", async () => {
    const request = send("?dryRun=maybe", "not json");

    const response = await route(everything, () => noContent(), quiet)(request, context());

    const problem = await problemOf(response);
    expect(problem.detail).toBe("The query string is not valid.");
    expect(problem.errors?.map((error) => error.path)).toEqual(["dryRun"]);
    expect(request.bodyUsed).toBe(false);
  });

  it("refuses an undeclared query before it reads the path (WS-083)", async () => {
    const pathThing = {
      ...publicThing,
      path: "/api/v1/things/{projectId}",
      request: { params: z.strictObject({ projectId: z.uuid() }) },
    } satisfies EndpointContract;

    const response = await route(
      pathThing,
      () => noContent(),
      quiet,
    )(new Request(`${URL_BASE}/42?x=1`), context({ projectId: "42" }));

    const problem = await problemOf(response);
    expect(problem.detail).toBe("The query string is not valid.");
    expect(problem.errors).toEqual([{ path: "x", message: "Unknown field" }]);
  });

  it("does not run the handler when any part fails", async () => {
    const failing: [string, Request, unknown][] = [
      ["path", send("", '{"title":"A"}'), { projectId: "42" }],
      ["missing path", send("", '{"title":"A"}'), undefined],
      ["query", send("?dryRun=maybe", '{"title":"A"}'), { projectId }],
      ["body", send("", '{"title":""}'), { projectId }],
      ["JSON", send("", "{"), { projectId }],
    ];
    for (const [part, request, params] of failing) {
      const handler = vi.fn(() => noContent());

      const response = await route(
        everything,
        handler,
        quiet,
      )(request, params === undefined ? undefined : context(params));

      expect(response.status, part).toBe(400);
      expect(handler, part).not.toHaveBeenCalled();
    }
  });
});

describe("the route module (WS-158)", () => {
  it("exports no reader: handlers take their input from route()", () => {
    expectTypeOf(routeModule).not.toHaveProperty("readJson");
    expectTypeOf(routeModule).not.toHaveProperty("readQuery");
    expectTypeOf(routeModule).not.toHaveProperty("readParams");
    expect(Object.keys(routeModule)).not.toEqual(
      expect.arrayContaining([expect.stringMatching(/^read(Json|Query|Params)$/)]),
    );
  });
});

describe("route: Strict-Transport-Security (WS-067)", () => {
  function wrapped(appUrl: string, respond: () => Response | Promise<Response>) {
    return route(publicThing, respond, { logError: () => undefined, appUrl });
  }

  it("is on a success, a problem and a streamed response when APP_URL is https:", async () => {
    const https = "https://opanel.example.com";
    const success = await wrapped(https, () => json({ ok: true }))(get(), undefined);
    const problem = await wrapped(https, () => {
      throw notFound();
    })(get(), undefined);
    const stream = await wrapped(
      https,
      () =>
        new Response(new ReadableStream(), {
          headers: {
            "Content-Type": "text/event-stream",
            "Cache-Control": "no-store, no-transform",
          },
        }),
    )(get(), undefined);

    for (const response of [success, problem, stream]) {
      expect(response.headers.get("Strict-Transport-Security")).toBe("max-age=31536000");
    }
  });

  it("is not there when APP_URL is http:", async () => {
    const response = await wrapped(APP_URL, () => json({ ok: true }))(get(), undefined);
    expect(response.headers.get("Strict-Transport-Security")).toBeNull();
  });
});
