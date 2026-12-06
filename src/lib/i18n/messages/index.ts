import type { Catalogs } from "../translator";
import { backlog } from "./backlog";
import { board } from "./board";
import { categories } from "./categories";
import { dueDate } from "./due-date";
import { filters } from "./filters";
import { home } from "./home";
import { labelColours } from "./label-colours";
import { profile } from "./profile";
import { projects } from "./projects";
import { roles } from "./roles";
import { shell } from "./shell";
import { signedOut } from "./signed-out";
import { taskList } from "./task-list";
import { taskMeta } from "./task-meta";
import { time } from "./time";

// One area per screen (WS-179): a later item adds its area file and its line in each list.
const en = {
  ...backlog.en,
  ...board.en,
  ...categories.en,
  ...dueDate.en,
  ...filters.en,
  ...home.en,
  ...labelColours.en,
  ...profile.en,
  ...projects.en,
  ...roles.en,
  ...shell.en,
  ...signedOut.en,
  ...taskList.en,
  ...taskMeta.en,
  ...time.en,
};

export type MessageKey = keyof typeof en;

const ptPT: Catalogs<MessageKey>["pt-PT"] = {
  ...backlog["pt-PT"],
  ...board["pt-PT"],
  ...categories["pt-PT"],
  ...dueDate["pt-PT"],
  ...filters["pt-PT"],
  ...home["pt-PT"],
  ...labelColours["pt-PT"],
  ...profile["pt-PT"],
  ...projects["pt-PT"],
  ...roles["pt-PT"],
  ...shell["pt-PT"],
  ...signedOut["pt-PT"],
  ...taskList["pt-PT"],
  ...taskMeta["pt-PT"],
  ...time["pt-PT"],
};

/** The two catalogs of the interface (canonical doc 0010 decision 19). */
export const catalogs: Catalogs<MessageKey> = { en, "pt-PT": ptPT };
