import type { MessageKey } from "@/lib/i18n";
import type { ColumnCategory } from "@/lib/schemas/columns";

// The names of the column categories, as the board and the settings show them.

/** Each category's words in the catalog (WS-182): what a screen asks for in its language. */
export const CATEGORY_KEYS: Record<ColumnCategory, MessageKey> = {
  todo: "category.todo",
  in_progress: "category.in_progress",
  done: "category.done",
};
