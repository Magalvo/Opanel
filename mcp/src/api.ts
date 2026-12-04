import { z } from "zod";

import {
  answerOf,
  collectPages,
  type ConflictOf,
  type ContractInput,
  type Failure,
  type InputArgument,
  type ItemOf,
  type Page,
  pageInput,
  requestOf,
  type SuccessOf,
} from "@/lib/contract-client/core";
import type { EndpointContract } from "@/lib/openapi/contract";
import { MAX_PAGE_LIMIT } from "@/lib/schemas/pagination";
import { problemSchema } from "@/lib/schemas/problem";

// The client of /api/v1 the tools use (WS-099). It never throws for an HTTP or network
// failure: it answers a `ToolFailure`, which a tool turns into a tool error. `call` and
// `everyPage` are the MCP adapter of the contract client (WT-17, WS-159).

/**
 * Why a request did not give the expected answer: the contract client's failure, or no
 * answer at all. Never holds a response body. A conflict's `current` is parsed by `call`;
 * `send` keeps it as answered (WS-104).
 */
export type ToolFailure<Current = unknown> = Failure<Current> | Unreachable;

/** No answer at all: Opanel is down, or the request timed out. */
interface Unreachable {
  kind: "unreachable";
  message: string;
}

export type ApiResult<T, Current = unknown> =
  { ok: true; value: T } | { ok: false; error: ToolFailure<Current> };

export interface ApiClient {
  /** `GET /api/v1<path>`, its `2xx` body parsed with `schema`. */
  get<T>(path: string, schema: z.ZodType<T>): Promise<ApiResult<T>>;
  /**
   * A write (WS-104): `body` as JSON to `/api/v1<path>`, its `2xx` body parsed with `schema`.
   * Sent once, never retried: a write that got no answer may still have been made.
   */
  send<T>(
    method: "POST" | "PATCH",
    path: string,
    body: unknown,
    schema: z.ZodType<T>,
  ): Promise<ApiResult<T>>;
  /**
   * `DELETE /api/v1<path>`, answering `null` on a `204` (WS-137). Sent once, never retried,
   * as `send` is.
   */
  remove(path: string): Promise<ApiResult<null>>;
  /**
   * Calls the operation `contract` describes with `input` (WS-159): its parsed success, or
   * its failure. A write (any method but `GET`) is sent once, as `send` is.
   */
  call<Contract extends EndpointContract>(
    contract: Contract,
    ...input: InputArgument<Contract>
  ): Promise<ApiResult<SuccessOf<Contract>, ConflictOf<Contract>>>;
  /** Every item of the paged list `contract` describes, each page at the largest size. */
  everyPage<Contract extends EndpointContract>(
    contract: Contract,
    ...input: InputArgument<Contract>
  ): Promise<ApiResult<ItemOf<Contract>[], ConflictOf<Contract>>>;
}

export interface ApiClientOptions {
  baseUrl: string;
  token: string;
  fetch: typeof fetch;
  /** The package's version, sent in `User-Agent`. */
  version: string;
}

const TIMEOUT_MS = 30_000;

async function readJson(response: Response): Promise<{ ok: true; value: unknown } | { ok: false }> {
  try {
    return { ok: true, value: await response.json() };
  } catch {
    return { ok: false };
  }
}

export function createApiClient(options: ApiClientOptions): ApiClient {
  const unreachable: Unreachable = {
    kind: "unreachable",
    message: `Opanel is unreachable at ${options.baseUrl}.`,
  };

  const unanswered: Unreachable = {
    kind: "unreachable",
    message:
      `Opanel did not answer at ${options.baseUrl}, so the change may have been made. ` +
      "Read the task with opanel_get_task before trying again.",
  };

  /** Sends to `fullPath` (from the origin); `body` is JSON text. */
  async function request(
    method: "GET" | "POST" | "PUT" | "PATCH" | "DELETE",
    fullPath: string,
    body?: string,
  ): Promise<Response | null> {
    try {
      return await options.fetch(`${options.baseUrl}${fullPath}`, {
        method,
        headers: {
          Authorization: `Bearer ${options.token}`,
          Accept: "application/json",
          "User-Agent": `opanel-mcp/${options.version}`,
          ...(body === undefined ? {} : { "Content-Type": "application/json" }),
        },
        ...(body === undefined ? {} : { body }),
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
    } catch {
      // The error's message is not passed on: it can name a header or an internal address.
      return null;
    }
  }

  async function answer<T>(response: Response, schema: z.ZodType<T>): Promise<ApiResult<T>> {
    const header = response.headers.get("X-Request-Id");
    const body = await readJson(response);
    const unexpected: ToolFailure = {
      kind: "unexpected_response",
      status: response.status,
      requestId: body.ok ? header : null,
    };

    if (response.ok) {
      const parsed = body.ok ? schema.safeParse(body.value) : null;
      return parsed?.success === true
        ? { ok: true, value: parsed.data }
        : { ok: false, error: unexpected };
    }

    const problem = body.ok ? problemSchema.safeParse(body.value) : null;
    if (problem?.success !== true) return { ok: false, error: unexpected };
    const { status, code, title, detail, errors, requestId, current } = problem.data;
    return {
      ok: false,
      error: {
        kind: "problem",
        status,
        code,
        title,
        detail,
        ...(errors === undefined ? {} : { errors }),
        requestId,
        ...(code === "version_conflict" && current !== undefined ? { current } : {}),
      },
    };
  }

  /** One call of `contract`: a write that got no answer may still have been made. */
  async function callContract<Contract extends EndpointContract>(
    contract: Contract,
    input: ContractInput<Contract> | undefined,
  ): Promise<ApiResult<SuccessOf<Contract>, ConflictOf<Contract>>> {
    const sent = requestOf(contract, input);
    const response = await request(sent.method, sent.path, sent.body);
    if (response === null) {
      return { ok: false, error: sent.method === "GET" ? unreachable : unanswered };
    }
    return (await answerOf(contract, response)).outcome;
  }

  return {
    call: (contract, ...[input]) => callContract(contract, input),
    everyPage: (contract, ...[input]) =>
      collectPages(
        (cursor) =>
          callContract(contract, pageInput(input, MAX_PAGE_LIMIT, cursor)) as Promise<
            ApiResult<Page<ItemOf<typeof contract>>, ConflictOf<typeof contract>>
          >,
      ),
    async get(path, schema) {
      const response = await request("GET", `/api/v1${path}`);
      return response === null ? { ok: false, error: unreachable } : answer(response, schema);
    },
    async send(method, path, body, schema) {
      const response = await request(method, `/api/v1${path}`, JSON.stringify(body));
      return response === null ? { ok: false, error: unanswered } : answer(response, schema);
    },
    async remove(path) {
      const response = await request("DELETE", `/api/v1${path}`);
      if (response === null) return { ok: false, error: unanswered };
      if (response.status === 204) return { ok: true, value: null };
      return answer(response, z.null());
    },
  };
}
