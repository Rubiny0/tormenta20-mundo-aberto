-- Migração sanitizada para o pacote público/instalável.
-- A troca de herói em cena é feita em tempo de execução pela ação
-- batalhaTrocarHeroi (server/src/actions.ts): troca só o personagem
-- principal (ficha/artes vindas do Painel de Personagens), sem tocar
-- cena, mapa, masmorra procedural, posição nem vez.
-- Nenhum personagem, arte ou estado de campanha acompanha o pacote:
-- o banco nasce vazio. Esta migração é intencionalmente vazia
-- (mantém a cadeia de migrações do drizzle).
SELECT 1;
