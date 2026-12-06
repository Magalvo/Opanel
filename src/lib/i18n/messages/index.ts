import type { Catalogs } from "../translator";
import { profile } from "./profile";
import { signedOut } from "./signed-out";
import { time } from "./time";

// One area per screen (WS-179): a later item adds its area file and its line in each list.
const en = {
  ...profile.en,
  ...signedOut.en,
  ...time.en,
};

export type MessageKey = keyof typeof en;

const ptPT: Catalogs<MessageKey>["pt-PT"] = {
  ...profile["pt-PT"],
  ...signedOut["pt-PT"],
  ...time["pt-PT"],
};

/** The two catalogs of the interface (canonical doc 0010 decision 19). */
export const catalogs: Catalogs<MessageKey> = { en, "pt-PT": ptPT };
