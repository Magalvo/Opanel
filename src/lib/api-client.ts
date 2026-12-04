// The browser's client for `/api/v1` (WS-020, shared since WS-035): every answer is parsed
// with the shared Zod schemas, and every failure becomes an `ApiFailure`. `callApi` and
// `everyPage` are the browser adapter of the contract client (WT-17, WS-159).
import {
  answerOf,
  collectPages,
  type ConflictOf,
  type ContractInput,
  type Failure,
  type InputArgument,
  type ItemOf,
  type Outcome,
  type Page,
  pageInput,
  requestOf,
  type SuccessOf,
} from "@/lib/contract-client/core";
import type { EndpointContract } from "@/lib/openapi/contract";
import { MAX_PAGE_LIMIT } from "@/lib/schemas/pagination";
import { type FieldError, type ProblemCode, problemSchema } from "@/lib/schemas/problem";

/** A non-2xx answer of the API, reduced to what the screen needs. */
export class ApiFailure extends Error {
  constructor(
    readonly status: number,
    /** The problem's code; `null` when the answer is not a problem, or its code is unknown. */
    readonly code: ProblemCode | null,
    readonly errors: readonly FieldError[],
    /** The whole problem body, for answers that carry more. */
    readonly body: unknown = null,
    /** A version conflict's `current`, parsed with the contract's entity schema (WS-159). */
    readonly current: unknown = undefined,
    /** The contract of the call that failed, when it went through `callApi`. */
    readonly contract: EndpointContract | null = null,
  ) {
    super(`The API answered ${String(status)}.`);
    this.name = "ApiFailure";
  }
}

export async function failureOf(response: Response): Promise<ApiFailure> {
  const body: unknown = await response.json().catch(() => null);
  const problem = problemSchema.safeParse(body);
  return new ApiFailure(
    response.status,
    problem.success ? problem.data.code : null,
    problem.success ? (problem.data.errors ?? []) : [],
    body,
  );
}

function thrownFailure(contract: EndpointContract, failure: Failure, body: unknown): ApiFailure {
  if (failure.kind === "unexpected_response") {
    return new ApiFailure(failure.status, null, [], body, undefined, contract);
  }
  const known = failure.kind === "problem";
  return new ApiFailure(
    failure.status,
    known ? failure.code : null,
    failure.errors ?? [],
    body,
    known ? failure.current : undefined,
    contract,
  );
}

/** One call, its failure kept as an `ApiFailure`. */
async function attempt<Contract extends EndpointContract>(
  contract: Contract,
  input: ContractInput<Contract> | undefined,
): Promise<Outcome<SuccessOf<Contract>, ApiFailure>> {
  const { method, path, body } = requestOf(contract, input);
  const response = await fetch(
    path,
    body === undefined
      ? { method }
      : { method, headers: { "Content-Type": "application/json" }, body },
  );
  const answer = await answerOf(contract, response);
  return answer.outcome.ok
    ? answer.outcome
    : { ok: false, error: thrownFailure(contract, answer.outcome.error, answer.body) };
}

/**
 * Calls the operation `contract` describes with `input`, and answers its parsed success.
 * Throws `ApiFailure` for any other answer; a network error is thrown as `fetch` throws it.
 */
export async function callApi<Contract extends EndpointContract>(
  contract: Contract,
  ...[input]: InputArgument<Contract>
): Promise<SuccessOf<Contract>> {
  const answered = await attempt(contract, input);
  if (!answered.ok) throw answered.error;
  return answered.value;
}

/**
 * Every item of the paged list `contract` describes: each page at the largest size, from
 * the first to the last. Throws the first failure, as `callApi` does.
 */
export async function everyPage<Contract extends EndpointContract>(
  contract: Contract,
  ...[input]: InputArgument<Contract>
): Promise<ItemOf<Contract>[]> {
  const answered = await collectPages(
    (cursor) =>
      attempt(contract, pageInput(input, MAX_PAGE_LIMIT, cursor)) as Promise<
        Outcome<Page<ItemOf<Contract>>, ApiFailure>
      >,
  );
  if (!answered.ok) throw answered.error;
  return answered.value;
}

/**
 * The `current` of `failure` when it is a version conflict of a call of `contract` whose
 * entity matched the contract's schema; otherwise `null`.
 */
export function conflictCurrent<Contract extends EndpointContract>(
  contract: Contract,
  failure: unknown,
): ConflictOf<Contract> | null {
  if (
    !(failure instanceof ApiFailure) ||
    failure.contract !== contract ||
    failure.code !== "version_conflict" ||
    failure.current === undefined
  ) {
    return null;
  }
  // `answerOf` parsed it with this contract's entity schema.
  return failure.current as ConflictOf<Contract>;
}

export async function call<Schema extends { parse: (value: unknown) => unknown }>(
  url: string,
  init: RequestInit,
  schema: Schema,
): Promise<ReturnType<Schema["parse"]>> {
  const response = await fetch(url, init);
  if (!response.ok) {
    throw await failureOf(response);
  }
  const body: unknown = await response.json().catch(() => null);
  return schema.parse(body) as ReturnType<Schema["parse"]>;
}

/** For operations that answer `204` with no body. */
export async function callNoContent(url: string, init: RequestInit): Promise<void> {
  const response = await fetch(url, init);
  if (!response.ok) {
    throw await failureOf(response);
  }
}

export function jsonBody(body: unknown): RequestInit {
  return {
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  };
}
