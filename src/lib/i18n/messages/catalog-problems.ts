import type { InterfaceLanguage } from "../languages";
import type { Message } from "../translator";

/** One area of the catalogs (one screen, WS-179), with the name it is reported under. */
export interface CatalogArea {
  readonly name: string;
  readonly messages: Readonly<Record<InterfaceLanguage, Readonly<Record<string, Message>>>>;
}

/** A mistake in the list of areas that no type catches (WS-233 decision 4). */
export type CatalogProblem =
  | { problem: "repeated"; key: string; areas: [first: string, second: string] }
  | { problem: "untranslatable"; key: string; area: string };

/**
 * What is wrong with a list of areas: a key defined in two areas, which the later one
 * would silently overwrite in the catalog, and a `pt-PT` key its own area does not define
 * in `en`, which no reader would ever see. Run by the tests only, never at app start.
 */
export function catalogProblems(areas: readonly CatalogArea[]): CatalogProblem[] {
  const problems: CatalogProblem[] = [];
  const definedIn = new Map<string, string>();
  for (const { name, messages } of areas) {
    for (const key of Object.keys(messages.en)) {
      const first = definedIn.get(key);
      if (first === undefined) definedIn.set(key, name);
      else problems.push({ problem: "repeated", key, areas: [first, name] });
    }
    for (const key of Object.keys(messages["pt-PT"])) {
      if (!Object.hasOwn(messages.en, key))
        problems.push({ problem: "untranslatable", key, area: name });
    }
  }
  return problems;
}
