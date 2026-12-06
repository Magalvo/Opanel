import type { Catalogs } from "../translator";
import { dueDate } from "./due-date";
import { home } from "./home";
import { profile } from "./profile";
import { roles } from "./roles";
import { shell } from "./shell";
import { time } from "./time";

// One area per screen (WS-179): a later item adds its area file and its line in each list.
const en = {
  ...profile.en,
  ...time.en,
  ...shell.en,
  ...roles.en,
  ...home.en,
  ...dueDate.en,
};

export type MessageKey = keyof typeof en;

const ptPT: Catalogs<MessageKey>["pt-PT"] = {
  ...profile["pt-PT"],
  ...time["pt-PT"],
  ...shell["pt-PT"],
  ...roles["pt-PT"],
  ...home["pt-PT"],
  ...dueDate["pt-PT"],
};

/** The two catalogs of the interface (canonical doc 0010 decision 19). */
export const catalogs: Catalogs<MessageKey> = { en, "pt-PT": ptPT };
