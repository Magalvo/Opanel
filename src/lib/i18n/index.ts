// The interface language's catalog and formatting (WT-22, WS-179). No dependency.
export { formatCalendarDate, formatRelativeTime, formatTimestamp } from "./format";
export {
  DEFAULT_INTERFACE_LANGUAGE,
  INTERFACE_LANGUAGES,
  type InterfaceLanguage,
  isInterfaceLanguage,
  readInterfaceLanguage,
} from "./languages";
export type { MessageKey } from "./messages";
export { type T, translate, translatorFor } from "./translate";
export type { MessageValues } from "./translator";
