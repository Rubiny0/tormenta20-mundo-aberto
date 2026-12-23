# Data Plan — pacote de instalação

Sem fontes externas em tempo de execução: o espaço é populado pela criação do
personagem, pelas ações do mestre na história e pelos catálogos embutidos no
código.

## Catálogos embutidos

- `client/src/dados/catalogo-regras.json` e
  `client/src/dados/catalogo-itens.json`: dados resumidos de raças, classes,
  origens, divindades, poderes, magias e itens usados na criação de
  personagem, na árvore de habilidades e na Wiki de Itens. São dados de
  referência para a ficha, sem texto integral dos livros.
- `client/src/itens-livro.ts`, `client/src/opcoes.ts`,
  `client/src/descricoes-poderes.ts` e `client/src/descricoes-arvore.ts`:
  estatísticas e descrições curtas escritas para o painel, no mesmo espírito
  de resumo — nenhum PDF acompanha o pacote.
- `client/src/assets/icones-pixel.webp`: atlas de ícones pixel-art do
  programa. Artes de personagens, NPCs e momentos de campanha não fazem
  parte do pacote; cada instalação gera/envia as suas.

## Banco de dados

A migração `drizzle/0001_painel_personagens.sql` cria somente as tabelas
(personagens, perícias, itens, habilidades, magias, conquistas, lista de
desejos, movimentações e as quatro tabelas do Diário). Nenhuma linha é
inserida: personagem, inventário e diário começam vazios em cada instalação.
