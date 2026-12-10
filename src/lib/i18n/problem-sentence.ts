// The **Problem sentence** (WS-204, canonical doc 0010 decision 11): the one place a failed
// call becomes the sentence a page shows. What the page does about the failure (close a
// dialog, mark the project archived, put the error on a field) stays on the page.
import { ApiFailure } from "@/lib/api-client";
import type { ProblemCode } from "@/lib/schemas/problem";

import type { MessageKey } from "./messages";
import type { T } from "./translate";
import type { MessageValues } from "./translator";

/** What a page adds to the defaults. */
export interface ProblemSentenceOptions {
  /** The page's own sentence when the failure has no Problem code (offline, no body). */
  fallback: MessageKey;
  /** The page's own sentence for the codes whose wording differs on it. */
  overrides?: Readonly<Partial<Record<ProblemCode, MessageKey>>>;
  /** The values of the page's sentences; the defaults have no places. */
  values?: MessageValues | undefined;
}

/** The default sentence of each Problem code: `problems.<code>`, one per code. */
function defaultKey(code: ProblemCode): MessageKey {
  return `problems.${code}`;
}

/** The catalog key of the sentence for `failure`: for a page that keeps the key. */
export function problemSentenceKey(
  failure: unknown,
  { fallback, overrides }: Omit<ProblemSentenceOptions, "values">,
): MessageKey {
  if (!(failure instanceof ApiFailure) || failure.code === null) return fallback;
  return overrides?.[failure.code] ?? defaultKey(failure.code);
}

/** The sentence for `failure` in the language of `t`. */
export function problemSentence(failure: unknown, t: T, options: ProblemSentenceOptions): string {
  return t(problemSentenceKey(failure, options), options.values);
}
