UPDATE characters SET nova_arte_pedida = 1, arte_pendente = 1, sprite_pendente = 1, vitruviano_pendente = 1;
--> statement-breakpoint
UPDATE abilities SET cutin_pendente = 1 WHERE status = 'desbloqueada';
--> statement-breakpoint
UPDATE spells SET cutin_pendente = 1;
