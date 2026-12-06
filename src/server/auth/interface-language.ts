import { cache } from "react";

import {
  DEFAULT_INTERFACE_LANGUAGE,
  type InterfaceLanguage,
  readInterfaceLanguage,
  type T,
  translate,
} from "@/lib/i18n";

import { getSession } from "./session";

/**
 * The interface language of the page request being rendered (WS-179): the signed-in
 * person's stored language, or English. Cached for the request, like `getSession`.
 * WI-180 gives the signed-out branch the browser's language.
 */
export const getInterfaceLanguage = cache(async (): Promise<InterfaceLanguage> => {
  const session = await getSession();
  if (session?.account.kind !== "human") return DEFAULT_INTERFACE_LANGUAGE;
  return readInterfaceLanguage(session.account.interfaceLanguage);
});

/** The request's language and its sentences, for a server component or `generateMetadata`. */
export async function getTranslator(): Promise<{ language: InterfaceLanguage; t: T }> {
  const language = await getInterfaceLanguage();
  return { language, t: (key, values) => translate(language, key, values) };
}
