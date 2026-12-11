import { describe, expect, it } from "vitest";

import { prepare, serverFor } from "./start";
import {
  connect,
  fakeFetch,
  jsonResponse,
  memoryStream,
  problemResponse,
  QA_AGENT,
  TOKEN,
  URL_BASE,
} from "./testing";
import { offeredTools, TOOLS } from "./tools";

// The failed state (WS-234 tests 3 to 5): a server that cannot start still completes the
// handshake, offers only `symdeck_whoami`, and its answer is the cause and its fix.

const env = { OPANEL_URL: URL_BASE, OPANEL_TOKEN: TOKEN };

/** Starts as `index.ts` does, then connects the SDK's client in memory. */
async function start(
  environment: Record<string, string | undefined>,
  respond: () => Response | Promise<Response> = () => jsonResponse(200, QA_AGENT),
) {
  const stderr = memoryStream();
  const prepared = await prepare({ env: environment, fetch: fakeFetch(respond).fetch, stderr });
  const client = await connect(serverFor(prepared));
  return { prepared, client, stderr: stderr.text() };
}

const person = {
  ...QA_AGENT,
  kind: "human",
  email: "a@example.com",
  role: "admin",
  interfaceLanguage: "en",
};

const causes: [string, Record<string, string | undefined>, () => Response, RegExp][] = [
  ["the address missing", { OPANEL_TOKEN: TOKEN }, () => jsonResponse(200, QA_AGENT), /OPANEL_URL/],
  [
    "the address invalid",
    { ...env, OPANEL_URL: "opanel.example.com" },
    () => jsonResponse(200, QA_AGENT),
    /OPANEL_URL/,
  ],
  [
    "the token missing",
    { OPANEL_URL: URL_BASE },
    () => jsonResponse(200, QA_AGENT),
    /OPANEL_TOKEN/,
  ],
  [
    "the token malformed",
    { ...env, OPANEL_TOKEN: `Bearer ${TOKEN}` },
    () => jsonResponse(200, QA_AGENT),
    /OPANEL_TOKEN is missing or not a Symdeck agent token/,
  ],
  [
    "Symdeck unreachable",
    env,
    () => {
      throw new TypeError(`fetch failed with ${TOKEN}`);
    },
    /unreachable/,
  ],
  [
    "an address that is not Symdeck's",
    env,
    () => new Response("<html></html>"),
    /does not look like a Symdeck server/,
  ],
  [
    "an address ending in /api/v1",
    { ...env, OPANEL_URL: `${URL_BASE}/api/v1` },
    () => problemResponse(404, "not_found", "Not found."),
    /GET \/api\/v1\/me failed: 404 not_found/,
  ],
  [
    "the token rejected",
    { ...env, OPANEL_TOKEN: ` ${TOKEN}\n` },
    () => problemResponse(401, "unauthenticated", `Bad ${TOKEN}`),
    /OPANEL_TOKEN was rejected/,
  ],
  ["the agent disabled", env, () => problemResponse(403, "agent_disabled", "Off."), /disabled/],
  ["a person's token", env, () => jsonResponse(200, person), /not an agent's/],
];

function text(result: { content?: unknown }): string {
  const blocks = (result.content ?? []) as { type: string; text?: string }[];
  return blocks.map((block) => block.text ?? "").join("\n");
}

describe("the failed state (WS-234)", () => {
  it.each(causes)(
    "on %s: the handshake succeeds and only symdeck_whoami answers the cause (test 3)",
    async (_name, environment, respond, cause) => {
      const { prepared, client } = await start(environment, respond);

      expect(prepared.ok).toBe(false);
      const message = prepared.ok ? "" : prepared.message;
      expect(message).toMatch(cause);
      expect(client.getServerVersion()?.name).toBe("symdeck");

      const { tools } = await client.listTools();
      expect(tools.map((tool) => tool.name)).toEqual(["symdeck_whoami"]);
      expect(tools[0]?.description).toMatch(/not (configured|started)|could not start/);

      const result = await client.callTool({ name: "symdeck_whoami", arguments: {} });
      expect(result.isError).toBe(true);
      expect(text(result)).toContain(message);
      // The fix: what to change, and where each message is explained.
      expect(text(result)).toMatch(/restart/);
      expect(text(result)).toContain("docs/mcp.md");
    },
  );

  it.each(causes)(
    "on %s: the instructions and stderr carry the same sentence, never the token (test 4)",
    async (_name, environment, respond) => {
      const { prepared, client, stderr } = await start(environment, respond);
      const message = prepared.ok ? "" : prepared.message;
      expect(message).not.toBe("");

      expect(client.getInstructions()).toContain(message);
      expect(stderr.split("\n")).toContain(`symdeck-mcp: ${message}`);

      const tools = await client.listTools();
      const result = await client.callTool({ name: "symdeck_whoami", arguments: {} });
      for (const shown of [
        stderr,
        client.getInstructions(),
        JSON.stringify(tools),
        JSON.stringify(result),
      ]) {
        expect(shown).not.toContain(TOKEN);
      }
    },
  );

  it("makes no API call from the failed state", async () => {
    const fake = fakeFetch(() => problemResponse(401, "unauthenticated", "No."));
    const prepared = await prepare({ env, fetch: fake.fetch, stderr: memoryStream() });
    const client = await connect(serverFor(prepared));
    const before = fake.calls.length;

    await client.callTool({ name: "symdeck_whoami", arguments: {} });

    expect(fake.calls.length).toBe(before);
  });
});

describe("a correct start (WS-234 test 5)", () => {
  it("offers the same tools as today, by the agent's permissions, with no instructions", async () => {
    const { prepared, client, stderr } = await start(env);

    expect(prepared.ok).toBe(true);
    const { tools } = await client.listTools();
    expect(tools.map((tool) => tool.name)).toEqual(
      offeredTools(TOOLS, QA_AGENT.permissions).map((tool) => tool.name),
    );
    expect(client.getInstructions()).toBeUndefined();
    expect(stderr).toBe("");

    const result = await client.callTool({ name: "symdeck_whoami", arguments: {} });
    expect(result.isError).not.toBe(true);
    expect(result.structuredContent).toEqual(QA_AGENT);
  });
});
