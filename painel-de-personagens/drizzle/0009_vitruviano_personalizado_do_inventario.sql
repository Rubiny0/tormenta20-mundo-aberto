ALTER TABLE characters ADD COLUMN vitruviano_blob_key TEXT;
--> statement-breakpoint
ALTER TABLE characters ADD COLUMN vitruviano_pendente INTEGER NOT NULL DEFAULT 1;
