import {
  answerOf,
  type ConflictOf,
  type ContractInput,
  type ContractRequest,
  everyPageOf,
  type Failure,
  type InputArgument,
  type ItemOf,
  requestOf,
  type SuccessOf,
} from "@/lib/contract-client/core";
import type { EndpointContract } from "@/lib/openapi/contract";

// The client of the API the tools use (WS-099): the MCP adapter of the contract client
// (WT-17, WS-159, WS-161). Every call names an endpoint contract; no method takes a path.
// It never throws for an HTTP or network failure: it answers a `ToolFailure`, which a
// tool turns into a tool error.

/**
 * Why a request did not give the expected answer: the contract client's failure, or no
 * answer at all. Never holds a response body. A conflict's `current` is parsed with the
 * contract's conflict schema.
 */
export type ToolFailure<Current = unknown> = Failure<Current> | Unreachable;

/** No answer at all: Symdeck is down, or the request timed out. */
interface Unreachable {
  kind: "unreachable";
  message: string;
}

export type ApiResult<T, Current = unknown> =
  { ok: true; value: T } | { ok: false; error: ToolFailure<Current> };

export interface ApiClient {
  /**
   * Calls the operation `contract` describes with `input` (WS-159): its parsed success, or
   * its failure. A write (any method but `GET`) is sent once, never retried: a write that
   * got no answer may still have been made (WS-104).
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

export function createApiClient(options: ApiClientOptions): ApiClient {
  const unreachable: Unreachable = {
    kind: "unreachable",
    message: `Symdeck is unreachable at ${options.baseUrl}.`,
  };

  const unanswered: Unreachable = {
    kind: "unreachable",
    message:
      `Symdeck did not answer at ${options.baseUrl}, so the change may have been made. ` +
      "Read the task with symdeck_get_task before trying again.",
  };

  /** Sends to `pathFromOrigin`, as the contract client builds it; `body` is JSON text. */
  async function request(
    method: ContractRequest["method"],
    pathFromOrigin: string,
    body?: string,
  ): Promise<Response | null> {
    try {
      return await options.fetch(`${options.baseUrl}${pathFromOrigin}`, {
        method,
        headers: {
          Authorization: `Bearer ${options.token}`,
          Accept: "application/json",
          "User-Agent": `symdeck-mcp/${options.version}`,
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
      everyPageOf(contract, input, (paged) => callContract(contract, paged)),
  };
}
