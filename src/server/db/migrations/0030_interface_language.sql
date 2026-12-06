ALTER TABLE "accounts" ADD COLUMN "interface_language" text DEFAULT 'en';--> statement-breakpoint
-- Every existing row took the default; agents hold none (WT-22 decision 1, WS-179).
UPDATE "accounts" SET "interface_language" = NULL WHERE "kind" = 'agent';--> statement-breakpoint
ALTER TABLE "accounts" ADD CONSTRAINT "accounts_interface_language_check" CHECK (("accounts"."kind" = 'human' and "accounts"."interface_language" is not null
          and "accounts"."interface_language" in ('en', 'pt-PT'))
        or ("accounts"."kind" = 'agent' and "accounts"."interface_language" is null));