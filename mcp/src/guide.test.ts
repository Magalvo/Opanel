import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { describe, expect, it } from "vitest";

import { scopesOfRole } from "@/lib/schemas/agents";
import { AGENT_ROLES, AGENT_SCOPES, type AgentRole } from "@/lib/schemas/permissions";

import { readConfig } from "./config";
import { failedStateText } from "./failed";
import { prepare } from "./start";
import {
  fakeFetch,
  jsonResponse,
  memoryStream,
  problemResponse,
  QA_AGENT,
  TOKEN,
  URL_BASE,
} from "./testing";
import { offeredTools, TOOLS } from "./tools";

// Keeps docs/mcp.md, the operator guide, and the tool table of mcp/README.md in step with
// the server (WS-106 section 5). The package may not import scripts/doc-checks.ts
// (boundaries.test.ts), so the few helpers it needs are here.

const ROOT = fileURLToPath(new URL("../../", import.meta.url));
const GUIDE_PATH = join(ROOT, "docs", "mcp.md");

function read(path: string): string {
  return existsSync(join(ROOT, path)) ? readFileSync(join(ROOT, path), "utf8") : "";
}

const guide = read("docs/mcp.md");

const SECTIONS = [
  "What the assistant gets",
  "What you need",
  "The agent account",
  "The token",
  "Claude Code on the command line",
  "Sharing with a team",
  "The desktop app",
  "Your first read",
  "Troubleshooting",
  "Rotating and revoking",
  "Security",
];

function headings(markdown: string): string[] {
  return [...markdown.matchAll(/^## (.+)$/gm)].map((match) => (match[1] ?? "").trim());
}

function section(markdown: string, heading: string): string {
  const start = markdown.indexOf(`\n## ${heading}\n`);
  if (start < 0) return "";
  const next = markdown.indexOf("\n## ", start + 4);
  return markdown.slice(start, next < 0 ? undefined : next);
}

function codeSpans(markdown: string): string[] {
  return [...markdown.matchAll(/`([^`\n]+)`/g)].map((match) => match[1] ?? "");
}

function codeBlocks(markdown: string, language: string): string[] {
  return [
    ...markdown.matchAll(new RegExp(`^\`\`\`${language}\\r?\\n([\\s\\S]*?)^\`\`\``, "gm")),
  ].map((match) => match[1] ?? "");
}

/** The opening words of a message, as an operator would find it in the guide's table. */
function opening(message: string): string {
  return message.split(" ").slice(0, 6).join(" ");
}

/** What the server writes to stderr at start, with placeholders for the address. */
async function startMessage(
  env: Record<string, string | undefined>,
  respond: () => Response | Promise<Response> = () => jsonResponse(200, QA_AGENT),
): Promise<string> {
  const stderr = memoryStream();
  await prepare({ env, fetch: fakeFetch(respond).fetch, stderr });
  const [first = ""] = stderr.text().split("\n");
  return first
    .replace(/^symdeck-mcp: /, "")
    .replaceAll(URL_BASE, "<OPANEL_URL>")
    .replaceAll("opanel.internal", "<host>");
}

const env = { OPANEL_URL: URL_BASE, OPANEL_TOKEN: TOKEN };

describe("docs/mcp.md, the operator guide (WS-106)", () => {
  it("exists, with the sections of WS-106 in order", () => {
    expect(existsSync(GUIDE_PATH)).toBe(true);
    expect(headings(guide)).toEqual(SECTIONS);
  });

  it("names every start-up failure of the server, in the server's own words", async () => {
    const messages = [
      await startMessage({ OPANEL_TOKEN: TOKEN }),
      await startMessage({ OPANEL_URL: URL_BASE }),
      await startMessage(env, () => problemResponse(401, "unauthenticated", "No.")),
      await startMessage(env, () => problemResponse(403, "agent_disabled", "Disabled.")),
      await startMessage(env, () =>
        jsonResponse(200, { ...QA_AGENT, kind: "human", email: "a@example.com", role: "admin" }),
      ),
      await startMessage(env, () => new Response("<html></html>", { status: 200 })),
      await startMessage(env, () => {
        throw new TypeError("fetch failed");
      }),
      await startMessage({ ...env, OPANEL_URL: "http://opanel.internal" }),
    ];
    const troubleshooting = section(guide, "Troubleshooting");

    for (const message of messages) {
      expect(message, "the server wrote nothing").not.toBe("");
      expect(troubleshooting, message).toContain(opening(message));
    }
  });

  it("names every prerequisite the rehearsal needed (WS-215 test 2)", () => {
    const needs = section(guide, "What you need");
    for (const prerequisite of [
      "Symdeck",
      "Admin",
      "project",
      "Node.js 22",
      "corepack pnpm mcp:build",
      "`claude`",
    ]) {
      expect(needs, prerequisite).toContain(prerequisite);
    }
  });

  it("walks from the server's health to a first project read (WS-215 test 3)", () => {
    const first = section(guide, "Your first read");
    for (const step of [
      "claude mcp list",
      "✔ Connected",
      "folder not trusted",
      "/mcp",
      "symdeck_whoami",
      "symdeck_list_projects",
      "symdeck_get_board",
    ]) {
      expect(first, step).toContain(step);
    }
    // In that order: the server, the identity, then the read.
    const positionOf = (text: string) => first.indexOf(text);
    expect(positionOf("claude mcp list")).toBeLessThan(positionOf("symdeck_whoami"));
    expect(positionOf("symdeck_whoami")).toBeLessThan(positionOf("symdeck_list_projects"));
    expect(positionOf("symdeck_list_projects")).toBeLessThan(positionOf("symdeck_get_board"));
    // The number of tools each role sees with every scope, as the server offers them.
    for (const role of AGENT_ROLES) {
      const count = offeredTools(TOOLS, scopesOfRole(role)).length;
      expect(first, role).toMatch(new RegExp(`\`${role}\`[^.]*? ${String(count)}\\b`));
    }
  });

  it("checks through symdeck_whoami, which names a failed start-up (WS-234 test 7)", async () => {
    const opening = failedStateText("").split(".")[0] ?? "";
    expect(opening).toMatch(/could not start/);

    // Your first read: `✔ Connected` no longer proves the configuration; symdeck_whoami does.
    const first = section(guide, "Your first read");
    expect(first).toContain(opening);
    expect(first).not.toMatch(/Symdeck accepted the token/);

    // Troubleshooting: the cause is read from symdeck_whoami, not by starting it by hand.
    const troubleshooting = section(guide, "Troubleshooting");
    expect(troubleshooting).toContain(opening);
    expect(troubleshooting.indexOf("symdeck_whoami")).toBeLessThan(
      troubleshooting.indexOf("| The server says"),
    );
    // A wrong path still never runs the server: Claude Code's own answer stays named.
    expect(troubleshooting).toContain("CONNECTION_CLOSED");

    // The 401 row in the server's whole words, both causes.
    const rejected = await startMessage(env, () => problemResponse(401, "unauthenticated", "No."));
    expect(troubleshooting).toContain(rejected.split(". ")[0] ?? "");
  });

  it("names an address that ends in /api/v1, in the server's own words (WS-215 test 4)", async () => {
    const message = await startMessage({ ...env, OPANEL_URL: `${URL_BASE}/api/v1` }, () =>
      problemResponse(404, "not_found", "Not found."),
    );
    const words = /^(GET \/api\/v1\/me failed: 404 not_found)/.exec(message)?.[1];
    expect(words, message).toBeDefined();
    expect(section(guide, "Troubleshooting")).toContain(words ?? "");
  });

  it("names a wrong path, a missing tool and 403 forbidden (WS-215 test 5)", () => {
    const troubleshooting = section(guide, "Troubleshooting");
    expect(troubleshooting).toContain("Error: Cannot find module");
    expect(troubleshooting).toContain("A tool is missing");
    expect(troubleshooting).toContain("`403 forbidden`");
    // The options out of order, as Claude Code answers it (WS-215 rehearsal 1, row 12).
    expect(section(guide, "Claude Code on the command line")).toContain(
      "Invalid environment variable format: symdeck",
    );
  });

  it("names only tools, roles, scopes and variables the server has", () => {
    const tools = new Set(TOOLS.map((tool) => tool.name));
    const roles = new Set<string>(AGENT_ROLES);
    const scopes = new Set<string>(AGENT_SCOPES);
    const variables = new Set(Object.keys(env));
    expect(readConfig(env).ok).toBe(true);

    for (const [name] of guide.matchAll(/\bsymdeck_[a-z_]+/g)) expect(tools, name).toContain(name);
    for (const [name] of guide.matchAll(/\b[a-z]+_agent\b/g)) expect(roles, name).toContain(name);
    for (const span of codeSpans(guide).filter((each) => /^[a-z]+:[a-z]+$/.test(each))) {
      expect(scopes, span).toContain(span);
    }
    for (const [name] of guide.matchAll(/\bOPANEL_[A-Z_]+/g)) {
      expect(variables, name).toContain(name);
    }

    const rows = section(guide, "The agent account")
      .split("\n")
      .filter((line) => line.startsWith("|") && /`[a-z]+_agent`/.test(line));
    expect(rows.length).toBeGreaterThanOrEqual(AGENT_ROLES.length);
    for (const row of rows) {
      const role = /`([a-z]+_agent)`/.exec(row)?.[1] as AgentRole;
      const held = new Set<string>(scopesOfRole(role));
      for (const span of codeSpans(row).filter((each) => /^[a-z]+:[a-z]+$/.test(each))) {
        expect(held, `${role}: ${span}`).toContain(span);
      }
    }
  });

  it("holds no token, and its .mcp.json takes the token from the environment", () => {
    expect(guide).not.toMatch(/opk_[a-z2-7]{12}_[0-9a-f]{64}/);

    const project = codeBlocks(guide, "json").find((block) => block.includes("mcpServers"));
    expect(project).toBeDefined();
    const parsed = JSON.parse(project ?? "{}") as {
      mcpServers?: {
        symdeck?: { command?: string; args?: string[]; env?: Record<string, string> };
      };
    };
    const server = parsed.mcpServers?.symdeck;
    expect(server?.command).toBe("node");
    expect(server?.env).toEqual({
      OPANEL_URL: "${OPANEL_URL}",
      OPANEL_TOKEN: "${OPANEL_TOKEN}",
    });
    expect(server?.args?.at(-1)).toMatch(/mcp\/dist\/index\.js$/);

    const bin = (JSON.parse(read("mcp/package.json")) as { bin: Record<string, string> }).bin;
    expect(bin["symdeck-mcp"]).toBe("dist/index.js");
  });

  it("links only to files that exist, and gives claude mcp add its options in order", () => {
    for (const [, target = ""] of guide.matchAll(/\]\(([^)\s]+)\)/g)) {
      const path = target.split("#")[0] ?? "";
      if (path === "" || /^[a-z]+:/.test(path)) continue;
      expect(existsSync(join(dirname(GUIDE_PATH), path)), path).toBe(true);
    }

    const commands = [...codeBlocks(guide, "sh"), ...codeBlocks(guide, "powershell")]
      .join("\n")
      .split("\n")
      .filter((line) => line.startsWith("claude mcp add "));
    expect(commands.length).toBeGreaterThan(0);
    for (const command of commands) {
      const words = command.trim().split(/\s+/);
      // The name first, as `claude mcp add --help` shows it: after a variadic `-e`, a name
      // would be read as one more variable.
      expect(words[3], command).toBe("symdeck");
      const separator = words.indexOf("--");
      expect(separator, command).toBeGreaterThan(3);
      expect(words[separator + 1], command).toBe("node");
      expect(words.at(-1), command).toMatch(/mcp\/dist\/index\.js$/);
    }
  });

  it("is linked from the README, the agents guide and the package's README", () => {
    expect(read("README.md")).toContain("(docs/mcp.md)");
    expect(read("mcp/README.md")).toContain("(../docs/mcp.md)");
    const agents = read("docs/agents.md");
    expect(agents).toContain("(mcp.md)");
    expect(agents).not.toMatch(/will use Opanel through\s+tools/);
  });
});

describe("the tool table of mcp/README.md (WS-106)", () => {
  it("lists every tool, in order, with the permissions it declares", () => {
    const rows = read("mcp/README.md")
      .split("\n")
      .filter((line) => line.startsWith("| `symdeck_"))
      .map((line) => {
        const cells = line.split("|").map((cell) => cell.trim());
        const permissions = cells[3] === "none" ? [] : codeSpans(cells[3] ?? "");
        return { name: codeSpans(cells[1] ?? "")[0], permissions };
      });

    expect(rows).toEqual(
      TOOLS.map((tool) => ({ name: tool.name, permissions: [...tool.permissions] })),
    );
  });
});

describe("the names an agent author reads (WS-192 tests 4 and 5)", () => {
  it("names the app package symdeck, the MCP package @symdeck/mcp, and its bin symdeck-mcp", () => {
    interface Manifest {
      name: string;
      description?: string;
      bin?: Record<string, string>;
    }
    const app = JSON.parse(read("package.json")) as Manifest;
    const mcp = JSON.parse(read("mcp/package.json")) as Manifest;

    expect(app.name).toBe("symdeck");
    expect(mcp.name).toBe("@symdeck/mcp");
    expect(mcp.bin).toEqual({ "symdeck-mcp": "dist/index.js" });
    expect(mcp.description).toMatch(/^Symdeck /);
  });

  it("records in doc 0005 the prefix, every offered tool, the bin and the variables", () => {
    const doc = read("docs/canonical/0005-mcp-server.md");
    const rows = doc
      .split("\n")
      .filter((line) => /^\| `[a-z]+_/.test(line))
      .map((line) => codeSpans(line.split("|")[1] ?? "")[0]);

    expect(doc).toContain("Named `symdeck_<verb>_<thing>`.");
    expect(rows).toEqual(TOOLS.map((tool) => tool.name));
    expect(doc).toContain("symdeck-mcp");
    expect(doc).not.toMatch(/opanel_[a-z]|opanel-mcp|@opanel\//);
    expect(doc.split("\n")[0]).toMatch(/Symdeck/);
    expect(doc).not.toMatch(/Opanel/);
    expect(doc).toContain("`OPANEL_URL` and `OPANEL_TOKEN`");
  });
});
