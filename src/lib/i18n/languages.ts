/** The interface languages of v1 (canonical doc 0010 decision 4). English is the default. */
export const INTERFACE_LANGUAGES = ["en", "pt-PT"] as const;

export type InterfaceLanguage = (typeof INTERFACE_LANGUAGES)[number];

export const DEFAULT_INTERFACE_LANGUAGE: InterfaceLanguage = "en";

export function isInterfaceLanguage(value: unknown): value is InterfaceLanguage {
  return INTERFACE_LANGUAGES.some((language) => language === value);
}

/** Any value that is not one of the two languages reads as English (doc 0010 decision 8). */
export function readInterfaceLanguage(value: unknown): InterfaceLanguage {
  return isInterfaceLanguage(value) ? value : DEFAULT_INTERFACE_LANGUAGE;
}
