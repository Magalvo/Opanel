import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

import { describe, expect, it } from "vitest";

import { EXPIRY_OPTIONS } from "@/components/agents/labels";
import { PASSWORD_MIN_LENGTH } from "@/lib/schemas/auth";
import { PROJECT_KEY_MAX_LENGTH, PROJECT_KEY_MIN_LENGTH } from "@/lib/schemas/projects";
import { STORY_POINTS_MAX, STORY_POINTS_STEP } from "@/lib/schemas/tasks";

import { FIELD_HELP, fieldHelpText, type HelpField } from "./texts";

/** The fields of WS-151 section 3 (with deviation 1), one text each. */
const SECTION_3: readonly HelpField[] = [
  "taskType",
  "severity",
  "priority",
  "storyPoints",
  "sprint",
  "epic",
  "team",
  "dueDate",
  "parent",
  "linkType",
  "projectKey",
  "columnCategory",
  "useSprints",
  "triageTeam",
  "frontendTeam",
  "apiTeam",
  "backendTeam",
  "sprintGoal",
  "sprintStart",
  "sprintEnd",
  "unfinishedWork",
  "agentRole",
  "agentScopes",
  "agentProjects",
  "tokenName",
  "tokenExpiry",
  "personRole",
  "password",
];

const COMPONENTS = fileURLToPath(new URL("..", import.meta.url));

/** The source of every component outside this folder and its tests. */
function componentSources(dir = COMPONENTS): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return entry.name === "field-help" ? [] : componentSources(path);
    return entry.name.endsWith(".tsx") && !entry.name.endsWith(".test.tsx")
      ? [readFileSync(path, "utf8")]
      : [];
  });
}

// WS-151 test 3.
describe("the help texts", () => {
  const entries = Object.entries(FIELD_HELP);

  it("has one text for each field of section 3, and no other", () => {
    expect(Object.keys(FIELD_HELP).sort()).toEqual([...SECTION_3].sort());
  });

  it.each(entries)(
    "%s: a name and a text of plain sentences, at most 200 characters",
    (_, help) => {
      expect(help.name.trim()).not.toBe("");
      expect(help.text.length).toBeGreaterThan(0);
      expect(help.text.length).toBeLessThanOrEqual(200);
      expect(help.text).toMatch(/^[A-Z].*\.$/);
      expect(help.text).not.toMatch(/[*_`#[\]<>]/);
    },
  );

  it("states the story points' rule from the constants the validation uses", () => {
    expect(FIELD_HELP.storyPoints.text).toContain(String(STORY_POINTS_MAX));
    expect(FIELD_HELP.storyPoints.text).toContain(String(STORY_POINTS_STEP));
  });

  it("states the password's length from the constant the validation uses", () => {
    expect(FIELD_HELP.password.text).toContain(`${String(PASSWORD_MIN_LENGTH)} characters`);
  });

  it("states the key's lengths from the constants the schema uses", () => {
    expect(FIELD_HELP.projectKey.text).toContain(
      `${String(PROJECT_KEY_MIN_LENGTH)} to ${String(PROJECT_KEY_MAX_LENGTH)}`,
    );
  });

  it("names every expiry the token dialog offers", () => {
    for (const option of EXPIRY_OPTIONS) {
      expect(FIELD_HELP.tokenExpiry.text.toLowerCase()).toContain(option.label.toLowerCase());
    }
  });

  it("has every text used by a component", () => {
    const sources = componentSources().join("\n");
    for (const field of SECTION_3) {
      // As `field="…"`, or a quoted key a list of fields gives to `FieldHelp`.
      expect(sources, field).toContain(`"${field}"`);
    }
  });
});

// WS-184 test 9: every help box in Portuguese, under the same rules as the English.
describe("the help texts in Portuguese (WS-184)", () => {
  it.each(SECTION_3)("%s: a Portuguese name and text, at most 200 characters", (field) => {
    const help = fieldHelpText("pt-PT", field);
    expect(help.name.trim()).not.toBe("");
    expect(help.text.length).toBeLessThanOrEqual(200);
    expect(help.text).toMatch(/^[A-ZÁÉÍÓÚ].*\.$/);
    expect(help.text).not.toMatch(/[{}*_`#[\]<>]/);
    expect(help.text).not.toBe(FIELD_HELP[field].text);
  });
});
