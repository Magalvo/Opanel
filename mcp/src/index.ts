import { serveStdio } from "@modelcontextprotocol/server/stdio";

import { prepare, serverFor } from "./start";

// Symdeck's MCP server (doc 0005): `node mcp/dist/index.js`, started by the assistant with
// OPANEL_URL and OPANEL_TOKEN. Stdout carries MCP messages only; everything else is stderr.
// A start-up failure is served too: only `symdeck_whoami`, which names it (WS-234).

const prepared = await prepare({
  env: process.env,
  fetch: globalThis.fetch,
  stderr: process.stderr,
});

const redact = prepared.ok ? prepared.redact : (text: string) => text;
const handle = serveStdio(() => serverFor(prepared), {
  onerror: (error) => {
    process.stderr.write(`symdeck-mcp: ${redact(error.message)}\n`);
  },
});
for (const signal of ["SIGINT", "SIGTERM"] as const) {
  process.once(signal, () => {
    void handle.close();
  });
}
