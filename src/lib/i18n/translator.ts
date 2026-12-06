import { readInterfaceLanguage } from "./languages";

/**
 * A sentence with named places (`{name}`), or one form per plural category of
 * `Intl.PluralRules`, chosen by the `count` value. `other` is the form a category falls
 * back to.
 */
export type Message =
  string | ({ other: string } & Partial<Record<Exclude<Intl.LDMLPluralRule, "other">, string>>);

/** The values a sentence puts in its places. A date goes in already formatted. */
export type MessageValues = Readonly<Record<string, string | number>>;

/** English is the source; European Portuguese may lack a sentence, which reads as English. */
export interface Catalogs<Key extends string> {
  en: Readonly<Record<Key, Message>>;
  "pt-PT": Readonly<Partial<Record<Key, Message>>>;
}

export type Translate<Key extends string> = (
  language: string,
  key: Key,
  values?: MessageValues,
) => string;

function form(message: Message, language: string, values: MessageValues | undefined): string {
  if (typeof message === "string") return message;
  const count = values?.count;
  if (typeof count !== "number") return message.other;
  const category = new Intl.PluralRules(language).select(count);
  return (category === "other" ? undefined : message[category]) ?? message.other;
}

function fill(sentence: string, values: MessageValues | undefined): string {
  if (values === undefined) return sentence;
  return sentence.replace(/\{(\w+)\}/g, (place, name: string) => {
    const value = values[name];
    return value === undefined ? place : String(value);
  });
}

/** Resolves one sentence for a language (WT-22 decision 6). */
export function createTranslator<Key extends string>(catalogs: Catalogs<Key>): Translate<Key> {
  return (language, key, values) => {
    const known = readInterfaceLanguage(language);
    const portuguese = known === "pt-PT" ? catalogs["pt-PT"][key] : undefined;
    const message = portuguese ?? catalogs.en[key];
    return fill(form(message, portuguese === undefined ? "en" : known, values), values);
  };
}
