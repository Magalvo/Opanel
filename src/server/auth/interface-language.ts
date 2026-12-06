import { headers } from "next/headers";
import { cache } from "react";

import {
  DEFAULT_INTERFACE_LANGUAGE,
  type InterfaceLanguage,
  readInterfaceLanguage,
  signedOutInterfaceLanguage,
  type T,
  translatorFor,
} from "@/lib/i18n";

import { getSession } from "./session";

/**
 * The interface language of the page request being rendered: the signed-in person's stored
 * language (WS-179); without a session, the signed-out page's stored choice or the
 * browser's language (WS-180). Cached for the request, like `getSession`.
 */
export const getInterfaceLanguage = cache(async (): Promise<InterfaceLanguage> => {
  const session = await getSession();
  if (session === null) {
    const incoming = await headers();
    return signedOutInterfaceLanguage({
      cookie: incoming.get("cookie"),
      acceptLanguage: incoming.get("accept-language"),
    });
  }
  if (session.account.kind !== "human") return DEFAULT_INTERFACE_LANGUAGE;
  return readInterfaceLanguage(session.account.interfaceLanguage);
});

/** The request's language and its sentences, for a server component or `generateMetadata`. */
export async function getTranslator(): Promise<{ language: InterfaceLanguage; t: T }> {
  const language = await getInterfaceLanguage();
  return { language, t: translatorFor(language) };
}
