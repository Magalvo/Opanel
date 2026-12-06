/** The interface languages of v1 (canonical doc 0010 decision 4). English is the default. */
export const INTERFACE_LANGUAGES = ["en", "pt-PT"] as const;

export type InterfaceLanguage = (typeof INTERFACE_LANGUAGES)[number];

export const DEFAULT_INTERFACE_LANGUAGE: InterfaceLanguage = "en";

/**
 * Each language named in itself, so it can be found while the page is in the other one
 * (canonical doc 0010 decision 14). The profile and the signed-out pages show the same.
 */
export const INTERFACE_LANGUAGE_NAMES: Readonly<Record<InterfaceLanguage, string>> = {
  en: "English",
  "pt-PT": "Português",
};

export function isInterfaceLanguage(value: unknown): value is InterfaceLanguage {
  return INTERFACE_LANGUAGES.some((language) => language === value);
}

/** Any value that is not one of the two languages reads as English (doc 0010 decision 8). */
export function readInterfaceLanguage(value: unknown): InterfaceLanguage {
  return isInterfaceLanguage(value) ? value : DEFAULT_INTERFACE_LANGUAGE;
}
