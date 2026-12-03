import { EXPIRY_OPTIONS } from "@/components/agents/labels";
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

function layerTeam(layer: string): FieldHelpText {
  return {
    name: `${layer} team`,
    text: `Gets the bugs that agents report in the ${layer} layer. With no team here, they go to the triage team.`,
  };
}

const EXPIRIES = either(EXPIRY_OPTIONS.map((option) => option.label.toLowerCase()));

/**
 * The words of every help box (WS-151 section 4): what the field is for, then its rule.
 * Plain sentences, at most 200 characters each. A rule comes from the constant its
 * validation uses, never a literal, so the two cannot disagree.
 */
export const FIELD_HELP = {
  // A task (WS-151 section 3).
  taskType: {
    name: "type",
    text: "What kind of work this is: a task, a story or a bug. A bug also has a severity, and the reports agents file about it.",
  },
  severity: {
    name: "severity",
    text: "How badly the bug hurts the people who use the product. An agent that reports the bug sets it, and you can change it.",
  },
  priority: {
    name: "priority",
    text: "How urgent the task is compared with the others. It shows on the card, and the task list can be sorted by it.",
  },
  storyPoints: {
    name: "story points",
    text: `An estimate of the effort, not of the time. From 0 to ${String(STORY_POINTS_MAX)}, in steps of ${String(STORY_POINTS_STEP)}. Leave it empty for no estimate.`,
  },
  sprint: {
    name: "sprint",
    text: "The sprint the task is planned for. A sub-task is always in its parent's sprint.",
  },
  epic: {
    name: "epic",
    text: "The larger piece of work this task belongs to; the epic's progress counts it. A sub-task follows its parent's epic.",
  },
  team: {
    name: "team",
    text: "The team responsible for the task. The person, if there is one, does the work; the team owns it.",
  },
  dueDate: {
    name: "due date",
    text: "The day the task should be done by. After it the task shows as overdue, unless it is in a done column.",
  },
  parent: {
    name: "parent",
    text: "Makes this task a sub-task of another task of the project. A sub-task follows its parent's epic and sprint, and has no sub-tasks of its own.",
  },
  linkType: {
    name: "link type",
    text: "How this task relates to the other one, for example it blocks it or duplicates it. The other task shows the same link the other way round.",
  },

  // A project.
  projectKey: {
    name: "key",
    text: `A short code that starts the key of every task, as in KEY-12. ${String(PROJECT_KEY_MIN_LENGTH)} to ${String(PROJECT_KEY_MAX_LENGTH)} letters and digits, starting with a letter. It never changes.`,
  },
  columnCategory: {
    name: "category",
    text: "Whether the column holds work to do, in progress or done. A task in a done column counts as finished, and is never overdue.",
  },
  useSprints: {
    name: "use sprints",
    text: "Turns sprints on or off for this project. It asks first, and sprints cannot be turned off while one is active.",
  },
  triageTeam: {
    name: "triage team",
    text: "Gets the bugs that agents report when their layer is unknown, or when that layer has no team.",
  },
  frontendTeam: layerTeam("Frontend"),
  apiTeam: layerTeam("API"),
  backendTeam: layerTeam("Backend"),

  // A sprint.
  sprintGoal: {
    name: "goal",
    text: "What the team means to achieve in this sprint, in a sentence or two. It is optional.",
  },
  sprintStart: {
    name: "start date",
    text: "The first day of the sprint. The sprint does not start by itself on that day: starting it is a separate step.",
  },
  sprintEnd: {
    name: "end date",
    text: "The last day of the sprint, on or after its start date. The sprint does not end by itself: someone completes it.",
  },
  unfinishedWork: {
    name: "unfinished work",
    text: "Where the tasks that are not done go: the backlog, a planned sprint or a new one. The done tasks stay in this sprint's record.",
  },

  // An agent.
  agentRole: {
    name: "role",
    text: "What the agent is for. The role decides which scopes the agent can be given.",
  },
  agentScopes: {
    name: "scopes",
    text: "What the agent's tokens may do. Give only the scopes it needs: a request outside them is refused.",
  },
  agentProjects: {
    name: "projects",
    text: "Which projects the agent can reach. All projects includes the projects created later.",
  },
  tokenName: {
    name: "token name",
    text: "Tells this token apart from the agent's others, for example by where it is used. Only people see it.",
  },
  tokenExpiry: {
    name: "expiry",
    text: `How long the token works: ${EXPIRIES}. It can be revoked at any time.`,
  },

  // A person.
  personRole: {
    name: "role",
    text: "What the person may do. A Viewer reads, a Member works on tasks, a Manager also runs projects and teams, and an Admin also manages people and agents.",
  },
  password: {
    name: "password",
    text: `At least ${String(PASSWORD_MIN_LENGTH)} characters, with no other rule. A long phrase is easier to remember and harder to guess.`,
  },
} as const satisfies Record<string, FieldHelpText>;

export type HelpField = keyof typeof FIELD_HELP;
