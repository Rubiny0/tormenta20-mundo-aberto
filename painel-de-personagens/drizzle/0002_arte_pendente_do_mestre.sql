ALTER TABLE characters ADD COLUMN arte_pendente integer NOT NULL DEFAULT 1;
--> statement-breakpoint
UPDATE characters SET arte_pendente = 0 WHERE retrato_blob_key IS NOT NULL AND sprite_blob_key IS NOT NULL;
