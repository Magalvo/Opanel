import { catalogs, type MessageKey } from "./messages";
import { createTranslator, type MessageValues } from "./translator";

/** One sentence of the interface, for a language; anything unknown reads as English. */
export const translate = createTranslator(catalogs);

/** `translate` bound to one language: what a screen calls. */
export type T = (key: MessageKey, values?: MessageValues) => string;

/** The sentences of one language. */
export function translatorFor(language: string): T {
  return (key, values) => translate(language, key, values);
}
