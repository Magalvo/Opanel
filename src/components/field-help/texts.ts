import { EXPIRY_OPTIONS } from "@/components/agents/labels";
import { type InterfaceLanguage, type MessageKey, type MessageValues, translate } from "@/lib/i18n";
import { PASSWORD_MIN_LENGTH } from "@/lib/schemas/auth";
import { PROJECT_KEY_MAX_LENGTH, PROJECT_KEY_MIN_LENGTH } from "@/lib/schemas/projects";
import { STORY_POINTS_MAX, STORY_POINTS_STEP } from "@/lib/schemas/tasks";

/** One field's help: its name in the button's ("About story points") and its box's text. */
export interface FieldHelpText {
  name: string;
  text: string;
}

/** "a, b, c or d". */
function either(items: readonly string[]): string {
  return items.length < 2
    ? items.join("")
    : `${items.slice(0, -1).join(", ")} or ${items[items.length - 1] ?? ""}`;
}

/**
 * Every field with a help box (WS-151 section 4), each with its catalog keys (WI-184): what
 * the field is for, then its rule. Plain sentences, at most 200 characters each. A rule's
 * numbers are values from the constant its validation uses, never a literal, so the two
 * cannot disagree.
 */
const HELP_FIELDS = [
  // A task (WS-151 section 3).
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
  // A project.
  "projectKey",
  "columnCategory",
  "useSprints",
  "triageTeam",
  "frontendTeam",
  "apiTeam",
  "backendTeam",
  // A sprint.
  "sprintGoal",
  "sprintStart",
  "sprintEnd",
  "unfinishedWork",
  // An agent.
  "agentRole",
  "agentScopes",
  "agentProjects",
  "tokenName",
  "tokenExpiry",
  // A person.
  "personRole",
  "password",
] as const;

export type HelpField = (typeof HELP_FIELDS)[number];

/** The values a field's text puts in, written in the language's numbers. */
function valuesOf(language: InterfaceLanguage, field: HelpField): MessageValues | undefined {
  const number = new Intl.NumberFormat(language);
  switch (field) {
    case "storyPoints":
      return { max: number.format(STORY_POINTS_MAX), step: number.format(STORY_POINTS_STEP) };
    case "projectKey":
      return { min: PROJECT_KEY_MIN_LENGTH, max: PROJECT_KEY_MAX_LENGTH };
    case "password":
      return { min: PASSWORD_MIN_LENGTH };
    case "tokenExpiry":
      // The English sentence lists the dialog's own options; the Portuguese names them itself.
      return { expiries: either(EXPIRY_OPTIONS.map((option) => option.label.toLowerCase())) };
    default:
      return undefined;
  }
}

/** A field's help in the interface language (WI-184). */
export function fieldHelpText(language: InterfaceLanguage, field: HelpField): FieldHelpText {
  // Typed from the field, so a field the catalog lacks does not compile.
  const name: MessageKey = `fieldHelp.${field}.name` as const;
  const text: MessageKey = `fieldHelp.${field}.text` as const;
  return {
    name: translate(language, name),
    text: translate(language, text, valuesOf(language, field)),
  };
}

/** Every help box in English, the source (WS-151 section 4). */
export const FIELD_HELP = Object.fromEntries(
  HELP_FIELDS.map((field) => [field, fieldHelpText("en", field)]),
) as Readonly<Record<HelpField, FieldHelpText>>;
