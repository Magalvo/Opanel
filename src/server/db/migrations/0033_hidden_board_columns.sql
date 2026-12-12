CREATE TABLE "hidden_board_columns" (
	"account_id" uuid NOT NULL,
	"column_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "hidden_board_columns_account_id_column_id_pk" PRIMARY KEY("account_id","column_id")
);
--> statement-breakpoint
ALTER TABLE "hidden_board_columns" ADD CONSTRAINT "hidden_board_columns_account_id_accounts_id_fk" FOREIGN KEY ("account_id") REFERENCES "public"."accounts"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "hidden_board_columns" ADD CONSTRAINT "hidden_board_columns_column_id_columns_id_fk" FOREIGN KEY ("column_id") REFERENCES "public"."columns"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "hidden_board_columns_column_idx" ON "hidden_board_columns" USING btree ("column_id");