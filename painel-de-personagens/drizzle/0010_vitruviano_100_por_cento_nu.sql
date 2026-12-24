-- Novo padrão pedido pelo jogador: personagem 100% nu na ilustração
-- vitruviana do inventário (antes: manequim clássico sem partes íntimas
-- e tecido cobrindo peito/quadril nas femininas). Marca a arte de todos
-- os personagens como pendente para regenerar no padrão novo; a arte
-- atual continua visível até a nova ser definida com definirVitruviano.
UPDATE characters SET vitruviano_pendente = 1;
