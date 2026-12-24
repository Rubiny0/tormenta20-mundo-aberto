ALTER TABLE party_members ADD COLUMN panel_character_id integer;
--> statement-breakpoint
ALTER TABLE party_members ADD COLUMN head_pendente integer NOT NULL DEFAULT 0;
--> statement-breakpoint
ALTER TABLE party_members ADD COLUMN head_origem text;
--> statement-breakpoint
ALTER TABLE party_members ADD COLUMN retrato_assinatura text;
--> statement-breakpoint
ALTER TABLE party_members ADD COLUMN head_geracao integer NOT NULL DEFAULT 0;
--> statement-breakpoint
CREATE TABLE party_sync (
  id integer PRIMARY KEY,
  assinatura text NOT NULL DEFAULT '',
  ultimo_disparo integer,
  ultima_sincronizacao integer
);
