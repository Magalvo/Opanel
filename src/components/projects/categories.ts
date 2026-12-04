import type { ColumnCategory } from "@/lib/schemas/columns";

// The names of the column categories, as the board and the settings show them.

export const CATEGORY_LABELS: Record<ColumnCategory, string> = {
  todo: "To do",
  in_progress: "In progress",
  done: "Done",
};
