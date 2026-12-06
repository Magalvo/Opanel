import { describe, expect, expectTypeOf, it } from "vitest";

import { meContract } from "@/lib/schemas/auth";
import { removeTaskLinkContract } from "@/lib/schemas/task-links";
import {
  createTaskContract,
  deleteTaskContract,
  listTasksContract,
  moveTaskContract,
  type Task,
  taskSchema,
  type TaskSummary,
} from "@/lib/schemas/tasks";

import { type ApiResult, createApiClient } from "./api";
import {
  DOING_ID,
  fakeFetch,
  jsonResponse,
  page,
  problemResponse,
  QA_AGENT,
  REQUEST_ID,
  task,
  taskSummary,
  TODO_ID,
  TOKEN,
  URL_BASE,
} from "./testing";

// The MCP server's client of /api/v1: the MCP adapter of the contract client, at `fetch`
// (WS-099 tests 3 to 5, WS-104 tests 1 and 2, WS-137 test 7, WS-159 tests 5 to 7, WS-161).

function client(fetch: typeof globalThis.fetch) {
  return createApiClient({ baseUrl: URL_BASE, token: TOKEN, fetch, version: "1.2.3" });
}

const MOVE = { params: { taskId: "OPA-12" }, body: { columnId: DOING_ID, version: 1 } };

const LINK = {
  params: { taskId: "OPA-12" },
  query: { type: "blocks", direction: "outgoing", taskId: "OPA-13" },
} as const;

describe("createApiClient (WS-161 test 2)", () => {
  it("answers a client of contracts only: no method takes a path", () => {
    const fake = fakeFetch(() => jsonResponse(200, QA_AGENT));

    expect(Object.keys(client(fake.fetch)).sort()).toEqual(["call", "everyPage"]);
  });
});

describe("ApiClient.call", () => {
  it("sends the contract's path with the token, Accept, User-Agent and a timeout", async () => {
    const fake = fakeFetch(() => jsonResponse(200, QA_AGENT));

    const result = await client(fake.fetch).call(meContract);

    expect(result).toEqual({ ok: true, value: QA_AGENT });
    const call = fake.calls[0];
    expect(fake.calls).toHaveLength(1);
    expect(call?.url).toBe(`${URL_BASE}/api/v1/me`);
    expect(call?.method).toBe("GET");
    expect(call?.headers.get("Authorization")).toBe(`Bearer ${TOKEN}`);
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("User-Agent")).toBe("symdeck-mcp/1.2.3");
    expect(call?.signal).toBeInstanceOf(AbortSignal);
  });

  it("sends a write's body as JSON to its encoded path, and parses the answer", async () => {
    const moved = task();
    const fake = fakeFetch(() => jsonResponse(200, moved));

    const result = await client(fake.fetch).call(moveTaskContract, MOVE);

    expect(result).toEqual({ ok: true, value: taskSchema.parse(moved) });
    expectTypeOf(result).toEqualTypeOf<ApiResult<Task, Task>>();
    expect(fake.calls[0]?.method).toBe("POST");
    expect(fake.calls[0]?.url).toBe(`${URL_BASE}/api/v1/tasks/OPA-12/move`);
    expect(fake.calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(fake.calls[0]?.body ?? "null")).toEqual(MOVE.body);
  });

  it("answers null for a 204", async () => {
    const fake = fakeFetch(() => new Response(null, { status: 204 }));

    const result = await client(fake.fetch).call(deleteTaskContract, {
      params: { taskId: "OPA-12" },
    });

    expect(result).toEqual({ ok: true, value: null });
    expect(fake.calls[0]?.method).toBe("DELETE");
  });

  it("answers a typed problem, with a conflict's current parsed as the contract's task", async () => {
    const current = { ...task(), version: 4 };
    const fake = fakeFetch(() =>
      problemResponse(409, "version_conflict", "The task changed.", { current }),
    );

    const result = await client(fake.fetch).call(moveTaskContract, MOVE);

    expect(result).toEqual({
      ok: false,
      error: {
        kind: "problem",
        status: 409,
        code: "version_conflict",
        title: "Error",
        detail: "The task changed.",
        requestId: REQUEST_ID,
        current: taskSchema.parse(current),
      },
    });
  });

  it("reports a code it does not know as text, not as an error", async () => {
    const fake = fakeFetch(() => problemResponse(409, "brand_new_rule", "A newer server."));

    const result = await client(fake.fetch).call(moveTaskContract, MOVE);

    expect(result).toEqual({
      ok: false,
      error: {
        kind: "unknown_problem",
        status: 409,
        code: "brand_new_rule",
        title: "Error",
        detail: "A newer server.",
        requestId: REQUEST_ID,
      },
    });
  });

  it("holds none of a success body that does not match", async () => {
    const fake = fakeFetch(() => jsonResponse(200, { secret: "do-not-pass-on" }));

    const result = await client(fake.fetch).call(meContract);

    expect(result).toEqual({
      ok: false,
      error: { kind: "unexpected_response", status: 200, requestId: REQUEST_ID },
    });
    expect(JSON.stringify(result)).not.toContain("do-not-pass-on");
  });

  it("reports a read that got no answer as unreachable", async () => {
    const fake = fakeFetch(() =>
      Promise.reject(new TypeError(`connect ECONNREFUSED, header Bearer ${TOKEN}`)),
    );

    const result = await client(fake.fetch).call(meContract);

    expect(result).toEqual({
      ok: false,
      error: { kind: "unreachable", message: `Symdeck is unreachable at ${URL_BASE}.` },
    });
  });

  it("sends a write once, and reports no answer as a change that may have been made", async () => {
    const fake = fakeFetch(() => Promise.reject(new TypeError("socket hang up")));

    const result = await client(fake.fetch).call(moveTaskContract, MOVE);

    expect(fake.calls).toHaveLength(1);
    expect(result.ok).toBe(false);
    expect(JSON.stringify(result)).toContain("the change may have been made");
    expect(JSON.stringify(result)).not.toContain("socket hang up");
  });

  it("answers a problem's field errors", async () => {
    const errors = [{ path: "title", message: "Required" }];
    const fake = fakeFetch(() =>
      problemResponse(400, "invalid_request", "The body is not valid.", { errors }),
    );

    const result = await client(fake.fetch).call(createTaskContract, {
      params: { projectId: "OPA" },
      body: { title: "A" },
    });

    expect(result).toEqual({
      ok: false,
      error: {
        kind: "problem",
        status: 400,
        code: "invalid_request",
        title: "Error",
        detail: "The body is not valid.",
        errors,
        requestId: REQUEST_ID,
      },
    });
  });

  it("keeps a conflict's current with version_conflict only", async () => {
    const current = { ...task(), version: 3 };
    const fake = fakeFetch(() =>
      problemResponse(409, "project_archived", "Read-only.", { current }),
    );

    const result = await client(fake.fetch).call(moveTaskContract, MOVE);

    expect(result).toMatchObject({ ok: false, error: { code: "project_archived" } });
    expect(result.ok ? null : result.error).not.toHaveProperty("current");
  });

  it("reports a body that is not JSON, and an error that is not a problem, as unexpected", async () => {
    const html = fakeFetch(() => new Response("<html>do-not-pass-on</html>", { status: 200 }));
    const proxy = fakeFetch(() => new Response("Bad gateway", { status: 502 }));

    expect(await client(html.fetch).call(meContract)).toEqual({
      ok: false,
      error: { kind: "unexpected_response", status: 200, requestId: null },
    });
    expect(await client(proxy.fetch).call(meContract)).toEqual({
      ok: false,
      error: { kind: "unexpected_response", status: 502, requestId: null },
    });
  });

  it("sends a DELETE with its query and no body, and answers null on a 204", async () => {
    const fake = fakeFetch(() => new Response(null, { status: 204 }));

    const result = await client(fake.fetch).call(removeTaskLinkContract, LINK);

    expect(result).toEqual({ ok: true, value: null });
    const call = fake.calls[0];
    expect(call?.method).toBe("DELETE");
    expect(call?.url).toBe(
      `${URL_BASE}/api/v1/tasks/OPA-12/links?type=blocks&direction=outgoing&taskId=OPA-13`,
    );
    expect(call?.headers.get("Authorization")).toBe(`Bearer ${TOKEN}`);
    expect(call?.headers.get("Content-Type")).toBeNull();
    expect(call?.body).toBeNull();
  });

  it("sends a DELETE once, and reports no answer as a change that may have been made", async () => {
    const fake = fakeFetch(() => {
      throw new DOMException("The operation timed out.", "TimeoutError");
    });

    const result = await client(fake.fetch).call(removeTaskLinkContract, LINK);

    expect(fake.calls).toHaveLength(1);
    const error = result.ok ? null : result.error;
    expect(error?.kind === "unreachable" ? error.message : "").toMatch(
      /may have been made.*symdeck_get_task/,
    );
  });
});

describe("ApiClient.everyPage", () => {
  it("asks the largest page, follows the cursor and answers every item", async () => {
    const first = taskSummary(1, TODO_ID);
    const second = taskSummary(2, TODO_ID);
    const fake = fakeFetch(({ url }) =>
      jsonResponse(200, url.includes("cursor=") ? page([second]) : page([first], "c2")),
    );

    const result = await client(fake.fetch).everyPage(listTasksContract, {
      params: { projectId: "OPA" },
      query: { columnId: TODO_ID },
    });

    expect(result).toEqual({ ok: true, value: [first, second] });
    expectTypeOf(result).toEqualTypeOf<ApiResult<TaskSummary[], never>>();
    expect(fake.calls.map(({ url }) => url)).toEqual([
      `${URL_BASE}/api/v1/projects/OPA/tasks?limit=100&columnId=${TODO_ID}`,
      `${URL_BASE}/api/v1/projects/OPA/tasks?limit=100&columnId=${TODO_ID}&cursor=c2`,
    ]);
  });

  it("answers the first failure", async () => {
    const fake = fakeFetch(() => problemResponse(404, "not_found", "No such project."));

    const result = await client(fake.fetch).everyPage(listTasksContract, {
      params: { projectId: "NOPE" },
    });

    expect(result).toMatchObject({ ok: false, error: { kind: "problem", code: "not_found" } });
    expect(fake.calls).toHaveLength(1);
  });
});
