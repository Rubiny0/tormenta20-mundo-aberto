ALTER TABLE characters ADD COLUMN novo INTEGER NOT NULL DEFAULT 1;
--> statement-breakpoint
UPDATE characters SET novo = 0;
--> statement-breakpoint
ALTER TABLE skills ADD COLUMN novo INTEGER NOT NULL DEFAULT 1;
--> statement-breakpoint
UPDATE skills SET novo = 0;
--> statement-breakpoint
ALTER TABLE items ADD COLUMN novo INTEGER NOT NULL DEFAULT 1;
--> statement-breakpoint
UPDATE items SET novo = 0;
--> statement-breakpoint
ALTER TABLE abilities ADD COLUMN novo INTEGER NOT NULL DEFAULT 1;
--> statement-breakpoint
UPDATE abilities SET novo = 0;
--> statement-breakpoint
ALTER TABLE spells ADD COLUMN novo INTEGER NOT NULL DEFAULT 1;
--> statement-breakpoint
UPDATE spells SET novo = 0;
--> statement-breakpoint
ALTER TABLE character_effects ADD COLUMN novo INTEGER NOT NULL DEFAULT 1;
--> statement-breakpoint
UPDATE character_effects SET novo = 0;
--> statement-breakpoint
ALTER TABLE achievements ADD COLUMN novo INTEGER NOT NULL DEFAULT 1;
--> statement-breakpoint
UPDATE achievements SET novo = 0;
--> statement-breakpoint
ALTER TABLE diary_creatures ADD COLUMN novo INTEGER NOT NULL DEFAULT 1;
--> statement-breakpoint
UPDATE diary_creatures SET novo = 0;
--> statement-breakpoint
ALTER TABLE diary_missions ADD COLUMN novo INTEGER NOT NULL DEFAULT 1;
--> statement-breakpoint
UPDATE diary_missions SET novo = 0;
--> statement-breakpoint
ALTER TABLE diary_battles ADD COLUMN novo INTEGER NOT NULL DEFAULT 1;
--> statement-breakpoint
UPDATE diary_battles SET novo = 0;
--> statement-breakpoint
ALTER TABLE diary_npcs ADD COLUMN novo INTEGER NOT NULL DEFAULT 1;
--> statement-breakpoint
UPDATE diary_npcs SET novo = 0;
