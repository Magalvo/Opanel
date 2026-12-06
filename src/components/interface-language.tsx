"use client";

import { useRouter } from "next/navigation";
import {
  createContext,
  type ReactNode,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useState,
} from "react";

import { callApi } from "@/lib/api-client";
import {
  DEFAULT_INTERFACE_LANGUAGE,
  type InterfaceLanguage,
  type T,
  translatorFor,
} from "@/lib/i18n";
import { meContract } from "@/lib/schemas/auth";

interface LanguageState {
  language: InterfaceLanguage;
  /** A sentence of the catalog in the page's language. */
  t: T;
  /** Changes the language the open page shows, at once. Saving it is the caller's. */
  setLanguage: (language: InterfaceLanguage) => void;
}

// No provider: English, so a component rendered alone keeps its English copy.
const LanguageContext = createContext<LanguageState>({
  language: DEFAULT_INTERFACE_LANGUAGE,
  t: translatorFor(DEFAULT_INTERFACE_LANGUAGE),
  setLanguage: () => undefined,
});

/**
 * The language the open page shows (WS-179). It starts from the server's, follows the
 * server's when a refresh brings a new one, and is written as the document language.
 */
export function InterfaceLanguageProvider({
  language: fromServer,
  children,
}: Readonly<{ language: InterfaceLanguage; children: ReactNode }>) {
  const [language, setLanguage] = useState(fromServer);
  const [lastFromServer, setLastFromServer] = useState(fromServer);
  if (fromServer !== lastFromServer) {
    setLastFromServer(fromServer);
    setLanguage(fromServer);
  }

  // In the commit that changes the copy, not after it: the document language never lags the
  // sentences on the page (canonical doc 0010 decision 10; WS-180).
  useLayoutEffect(() => {
    document.documentElement.lang = language;
  }, [language]);

  const value = useMemo(() => ({ language, t: translatorFor(language), setLanguage }), [language]);
  return <LanguageContext value={value}>{children}</LanguageContext>;
}

/** The page's interface language, its sentences, and the way to change it at once. */
export function useInterfaceLanguage(): LanguageState {
  return useContext(LanguageContext);
}

/**
 * Takes up a language the person chose in another tab, when this tab becomes visible
 * (WT-22 decision 4). It reads only the caller's own account; nothing is broadcast.
 */
export function InterfaceLanguageFollower() {
  const router = useRouter();
  const { language, setLanguage } = useInterfaceLanguage();

  useEffect(() => {
    let active = true;
    async function follow() {
      if (document.visibilityState !== "visible") return;
      try {
        const me = await callApi(meContract);
        if (!active || me.kind !== "human" || me.interfaceLanguage === language) return;
        setLanguage(me.interfaceLanguage);
        router.refresh();
      } catch {
        // A failed read leaves the page as it is; the next visit tries again.
      }
    }
    function onVisibilityChange() {
      void follow();
    }
    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => {
      active = false;
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, [language, setLanguage, router]);

  return null;
}
