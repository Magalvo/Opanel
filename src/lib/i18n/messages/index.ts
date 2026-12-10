import type { Catalogs } from "../translator";
import { accountName } from "./account-name";
import { activity } from "./activity";
import { agents } from "./agents";
import { backlog } from "./backlog";
import { board } from "./board";
import { categories } from "./categories";
import { dueDate } from "./due-date";
import { epics } from "./epics";
import { fieldHelp } from "./field-help";
import { filters } from "./filters";
import { home } from "./home";
import { labelChips } from "./label-chips";
import { labelColours } from "./label-colours";
import { markdownEditor } from "./markdown-editor";
import { people } from "./people";
import { problems } from "./problems";
import { profile } from "./profile";
import { projects } from "./projects";
import { roles } from "./roles";
import { shell } from "./shell";
import { signedOut } from "./signed-out";
import { sprintRules } from "./sprint-rules";
import { sprints } from "./sprints";
import { taskList } from "./task-list";
import { taskMeta } from "./task-meta";
import { taskPage } from "./task-page";
import { teams } from "./teams";
import { time } from "./time";

// One area per screen (WS-179): a later item adds its area file and its line in each list.
const en = {
  ...accountName.en,
  ...activity.en,
  ...agents.en,
  ...backlog.en,
  ...board.en,
  ...categories.en,
  ...dueDate.en,
  ...epics.en,
  ...fieldHelp.en,
  ...filters.en,
  ...home.en,
  ...labelChips.en,
  ...labelColours.en,
  ...markdownEditor.en,
  ...people.en,
  ...problems.en,
  ...profile.en,
  ...projects.en,
  ...roles.en,
  ...shell.en,
  ...signedOut.en,
  ...sprintRules.en,
  ...sprints.en,
  ...taskList.en,
  ...taskMeta.en,
  ...taskPage.en,
  ...teams.en,
  ...time.en,
};

export type MessageKey = keyof typeof en;

const ptPT: Catalogs<MessageKey>["pt-PT"] = {
  ...accountName["pt-PT"],
  ...activity["pt-PT"],
  ...agents["pt-PT"],
  ...backlog["pt-PT"],
  ...board["pt-PT"],
  ...categories["pt-PT"],
  ...dueDate["pt-PT"],
  ...epics["pt-PT"],
  ...fieldHelp["pt-PT"],
  ...filters["pt-PT"],
  ...home["pt-PT"],
  ...labelChips["pt-PT"],
  ...labelColours["pt-PT"],
  ...markdownEditor["pt-PT"],
  ...people["pt-PT"],
  ...problems["pt-PT"],
  ...profile["pt-PT"],
  ...projects["pt-PT"],
  ...roles["pt-PT"],
  ...shell["pt-PT"],
  ...signedOut["pt-PT"],
  ...sprintRules["pt-PT"],
  ...sprints["pt-PT"],
  ...taskList["pt-PT"],
  ...taskMeta["pt-PT"],
  ...taskPage["pt-PT"],
  ...teams["pt-PT"],
  ...time["pt-PT"],
};

/** The two catalogs of the interface (canonical doc 0010 decision 19). */
export const catalogs: Catalogs<MessageKey> = { en, "pt-PT": ptPT };
