// The one fake `fetch` of the contract client's tests (WT-17, WS-159), shared by the web UI
// and the MCP server. Moved here from the MCP package (WS-099). Never imported by app code.

export const REQUEST_ID = "6f9b2a64-1f7c-4d6e-9a43-2b1c0d5e7f80";

export interface FakeCall {
  /** The URL as it was asked: a relative one is kept as given, an absolute one normalised. */
  url: string;
  headers: Headers;
  method: string;
  /** The request's body as text; `null` for a request without one. */
  body: string | null;
  /** The abort signal the request was sent with, if any. */
  signal: AbortSignal | null;
}

/** The URL of `fetch`'s first argument as text. */
export function urlOf(input: Parameters<typeof fetch>[0]): string {
  if (typeof input === "string") return input;
  return input instanceof URL ? input.href : input.url;
}

/** A `fetch` that answers every request with `respond`, and records the requests. */
export function fakeFetch(respond: (call: FakeCall) => Response | Promise<Response>): {
  fetch: typeof fetch;
  calls: FakeCall[];
} {
  const calls: FakeCall[] = [];
  const fake: typeof fetch = async (input, init) => {
    const asked = urlOf(input);
    const relative = asked.startsWith("/");
    // `Request` needs an absolute URL; a relative one is read against a stand-in origin.
    const request = new Request(relative ? new URL(asked, "http://localhost") : input, init);
    const body = request.body === null ? null : await request.text();
    const call: FakeCall = {
      url: relative ? asked : request.url,
      headers: request.headers,
      method: request.method,
      body,
      signal: init?.signal ?? null,
    };
    calls.push(call);
    return respond(call);
  };
  return { fetch: fake, calls };
}

export function jsonResponse(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", "X-Request-Id": REQUEST_ID },
  });
}

export function problemResponse(
  status: number,
  code: string,
  detail: string,
  extra: Record<string, unknown> = {},
): Response {
  return new Response(
    JSON.stringify({
      type: "about:blank",
      title: "Error",
      status,
      code,
      detail,
      requestId: REQUEST_ID,
      ...extra,
    }),
    {
      status,
      headers: { "Content-Type": "application/problem+json", "X-Request-Id": REQUEST_ID },
    },
  );
}
