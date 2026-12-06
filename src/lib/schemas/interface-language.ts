import { z } from "zod";

import { INTERFACE_LANGUAGES } from "@/lib/i18n/languages";

/** A person's interface language (canonical doc 0010, WS-179). */
export const interfaceLanguageSchema = z.enum(INTERFACE_LANGUAGES).meta({
  id: "InterfaceLanguage",
  description:
    "The language the web interface speaks to this person: `en` (English) or `pt-PT` " +
    "(European Portuguese). The API itself stays English.",
});
