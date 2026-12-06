import { catalogs, type MessageKey } from "./messages";
import { createTranslator, type MessageValues } from "./translator";

/** One sentence of the interface, for a language; anything unknown reads as English. */
export const translate = createTranslator(catalogs);

/** `translate` bound to one language: what a screen calls. */
export type T = (key: MessageKey, values?: MessageValues) => string;
