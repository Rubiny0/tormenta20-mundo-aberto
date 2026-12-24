ALTER TABLE shop_sessions ADD COLUMN arte_blob_key text;
--> statement-breakpoint
ALTER TABLE shop_sessions ADD COLUMN arte_pendente integer NOT NULL DEFAULT 1;
