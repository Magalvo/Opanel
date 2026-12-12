import { index, pgTable, primaryKey, timestamp, uuid } from "drizzle-orm/pg-core";

import { accounts } from "./accounts";
import { columns } from "./columns";

// The columns a person hides on a board (WT-30 decision 1, WS-227): one row per person and
// hidden column. The board is the column's project. Deleting the column or the account
// deletes the row (decision 5).
export const hiddenBoardColumns = pgTable(
  "hidden_board_columns",
  {
    accountId: uuid("account_id")
      .notNull()
      .references(() => accounts.id, { onDelete: "cascade" }),
    columnId: uuid("column_id")
      .notNull()
      .references(() => columns.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    primaryKey({ columns: [table.accountId, table.columnId] }),
    index("hidden_board_columns_column_idx").on(table.columnId),
  ],
);
