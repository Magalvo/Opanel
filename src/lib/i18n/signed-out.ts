import {
  DEFAULT_INTERFACE_LANGUAGE,
  type InterfaceLanguage,
  readInterfaceLanguage,
} from "./languages";

/**
 * The cookie that holds a choice made on a signed-out page (WT-22 decision 5): `en` or
 * `pt-PT`. It is written by the page and read by the page render; it never reaches the
 * account.
 */
export const INTERFACE_LANGUAGE_COOKIE = "opanel-interface-language";

const ONE_YEAR_IN_SECONDS = 60 * 60 * 24 * 365;

function cookieValue(cookieHeader: string, name: string): string | undefined {
  for (const pair of cookieHeader.split(";")) {
    const separator = pair.indexOf("=");
    if (separator === -1 || pair.slice(0, separator).trim() !== name) continue;
    const value = pair.slice(separator + 1).trim();
    try {
      return decodeURIComponent(value);
    } catch {
      return value;
    }
  }
  return undefined;
}

/**
 * The browser's language: the first range of `Accept-Language` by quality. `pt` and
 * `pt-PT` are European Portuguese; anything else, `pt-BR` included, is English (doc 0010
 * decision 13). Only the first range counts, so a browser in another language is English
 * even when it lists Portuguese after it.
 */
function browserLanguage(acceptLanguage: string): InterfaceLanguage {
  const ranges = acceptLanguage
    .split(",")
    .map((part, index) => {
      const [tag = "", ...parameters] = part.split(";").map((piece) => piece.trim());
      const quality = parameters.find((parameter) => parameter.toLowerCase().startsWith("q="));
      const q = quality === undefined ? 1 : Number(quality.slice(2));
      return { tag: tag.toLowerCase(), q: Number.isFinite(q) ? q : 0, index };
    })
    .filter((range) => range.tag !== "" && range.q > 0)
    .sort((a, b) => b.q - a.q || a.index - b.index);
  const first = ranges[0]?.tag;
  return first === "pt" || first === "pt-pt" ? "pt-PT" : DEFAULT_INTERFACE_LANGUAGE;
}

/**
 * The interface language of a request with no session (WT-22 decision 5): the stored choice
 * when there is one, where any value but the two languages reads as English; otherwise the
 * browser's language.
 */
export function signedOutInterfaceLanguage(request: {
  cookie: string | null;
  acceptLanguage: string | null;
}): InterfaceLanguage {
  const stored = cookieValue(request.cookie ?? "", INTERFACE_LANGUAGE_COOKIE);
  if (stored !== undefined) return readInterfaceLanguage(stored);
  return browserLanguage(request.acceptLanguage ?? "");
}

/** Remembers a signed-out page's choice for the next request. Only in the browser. */
export function rememberSignedOutLanguage(language: InterfaceLanguage): void {
  const secure = window.location.protocol === "https:" ? "; Secure" : "";
  document.cookie = `${INTERFACE_LANGUAGE_COOKIE}=${language}; path=/; max-age=${String(ONE_YEAR_IN_SECONDS)}; SameSite=Lax${secure}`;
}
