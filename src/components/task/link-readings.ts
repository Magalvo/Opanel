import type { MessageKey } from "@/lib/i18n";
import type { TaskLinkType } from "@/lib/schemas/bug-reports";

type Direction = "outgoing" | "incoming";

/** One way a link reads from a task: a group of the "Links" section, a "Link type" choice. */
export interface LinkReading {
  type: TaskLinkType;
  direction: Direction;
  /** The group's name and the "Link type" choice: "Blocks". */
  label: MessageKey;
  /** The same reading inside a sentence: "Remove link: blocks API-3". */
  reading: MessageKey;
}

/**
 * The seven readings in the order the "Links" section shows them (WS-136 section 2).
 * `relates_to` reads the same both ways, so it is one reading, `outgoing`.
 */
export const LINK_GROUPS: readonly LinkReading[] = [
  {
    type: "blocks",
    direction: "outgoing",
    label: "taskPage.links.group.blocks",
    reading: "taskPage.links.reading.blocks",
  },
  {
    type: "blocks",
    direction: "incoming",
    label: "taskPage.links.group.blockedBy",
    reading: "taskPage.links.reading.blockedBy",
  },
  {
    type: "duplicates",
    direction: "outgoing",
    label: "taskPage.links.group.duplicates",
    reading: "taskPage.links.reading.duplicates",
  },
  {
    type: "duplicates",
    direction: "incoming",
    label: "taskPage.links.group.duplicatedBy",
    reading: "taskPage.links.reading.duplicatedBy",
  },
  {
    type: "regression_of",
    direction: "outgoing",
    label: "taskPage.links.group.regressionOf",
    reading: "taskPage.links.reading.regressionOf",
  },
  {
    type: "regression_of",
    direction: "incoming",
    label: "taskPage.links.group.hasRegression",
    reading: "taskPage.links.reading.hasRegression",
  },
  {
    type: "relates_to",
    direction: "outgoing",
    label: "taskPage.links.group.relatesTo",
    reading: "taskPage.links.reading.relatesTo",
  },
];
