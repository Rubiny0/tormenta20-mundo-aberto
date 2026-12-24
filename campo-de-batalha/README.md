# Campo de Batalha — Mundo Aberto

Campo de batalha tático em grade do projeto **Tormenta 20 — Mundo Aberto**
(campanha solo no Muse): grade de tamanho variado conforme a cena (até
100×100, 1 quadro = 1,5 m), cenários por local com tilesets desenhados casa
a casa (autotile, rio/caminho contínuos com ponte), sprites chibi animados,
retratos e cut-ins de habilidade especial — todas as artes no estilo
**Record of Lodoss War** (cel clássico de fantasia dos anos 90, cores
chapadas, sombra em dois tons, contorno de tinta).

## O que ele faz

- **Só quem está na cena** entra no confronto; ao fim do combate o campo é
  arquivado no histórico e limpo para a próxima cena.
- **Trava de controle**: o jogador só controla o personagem principal na
  tela; aliados seguem o autocontrole do mestre (desligável); inimigos e
  NPCs nunca são controláveis; ninguém age fora da própria vez.
- **Sprite dentro do quadrado da casa**, preenchendo-o sem deformar, frames
  centralizados com os pés na mesma base e idle calmo sem flick. Direção em
  4 sentidos, travada: só vira quando o personagem age de verdade.
- **Zoom ancorado no personagem em foco**, botão **Focar** centralizando, e
  **ao atacar o atacante fica exatamente no centro da tela** durante todo o
  golpe (cut-in, dado, resultado), voltando depois ao enquadramento anterior.
- **Efeitos ligados às fontes + Wiki de Efeitos** (botão Wiki no rodapé,
  só consulta com busca e descrições; efeito nenhum se ativa na mão):
  habilidades, armas, magias, itens, armadilhas do cenário e
  situações/ambiente aplicam o efeito espontaneamente quando o gatilho
  cumpre — ao acertar, no crítico, ao usar, ao pisar/entrar ou no início
  do turno — com teste de resistência (Fortitude/Reflexos/Vontade + CD),
  duração em rodadas e aviso na apresentação/log. O mestre declara o
  vínculo em `efeitos: [...]` da arma/habilidade/item/casa de perigo ou
  em `situacoes` da cena; sem declarar, o campo reconhece pelo
  nome/descrição/rótulo (Sono→Inconsciente com Vontade, Bênção→buff nos
  aliados, arma envenenada→Envenenado, armadilha de espinhos→dano ao
  pisar, areia movediça→Agarrado, escuridão/fumaça/Tormenta do
  ambiente). A wiki mostra as fontes ligadas de cada efeito nesta cena
  e cada fonte (menu, ficha, prévia) mostra o que aplica, com
  gatilho/CD/duração.
  com mecânica real ligada ao motor de batalha: as 34 condições oficiais do
  Livro Básico + Em Chamas/Queimando, 34 buffs (magias, Fúria, Inspiração,
  Marca da Presa, comidas com buff…), 6 debuffs, 10 venenos, 8 doenças e
  12 perigos/estados contínuos — Defesa, ataque, dano, deslocamento, ações,
  custo em PM, dano por rodada, escalonamento (abalado→apavorado etc.),
  penalidades iguais sem acumular, buffs somando e duração em rodadas.
- **Ataques em área + tamanho da criatura**: magia, habilidade, arma
  empunhada (sopro, Bola de Fogo) e item (bomba/granada) em área —
  esfera, cone, linha, quadrado e cilindro do Livro Básico (Alvos &
  Áreas). O jogador mira o centro ou a direção, vê as casas da área e
  quem está dentro (aliados e ele mesmo inclusive), confirma e cada
  criatura rola a resistência (dano rolado uma vez; metade pra quem
  passa; efeito ligado entra em quem falha; parede interrompe). O
  mestre declara `area: { forma, tamanho (quadros), resistencia, cd,
  metade, alvos }` na arma/habilidade/item; sem declarar, o campo
  reconhece pelo nome/descrição (Bola de Fogo esfera 6 m, Relâmpago
  linha 30 m, Explosão de Chamas/sopro cone 6 m, Sopro da Salvação
  cone de cura nos aliados, bomba esfera 3 m). Inimigo/aliado do
  mestre com área também mira a área na vez dele. Criatura tem
  categoria de tamanho (`tamanho`: minúsculo/pequeno/médio 1×1, grande
  2×2, enorme 3×3, colossal 6×6 — Tabela 1-21): a pegada inteira
  conta pra colisão, movimento, alcance natural, cobertura e ser
  atingido por área, e o sprite preenche a área ocupada, com
  seleção/foco/zoom no centro. Sem declarar, reconhece pelo nome
  (ogro = grande, escorpião gigante = enorme, dragão = colossal).
- **Tela de descanso animada**: quando o grupo para para descansar (fora
  de combate ou após encerrar), abre uma cena pequena em cel estilo
  Record of Lodoss War com os sprites só dos personagens presentes —
  descansando, cozinhando, conversando, dormindo, de guarda, cuidando do
  ferido — ao redor da fogueira, da mesa ou das camas, conforme local,
  hora/iluminação, clima e estado de cada um (ferido deitado, guarda
  acordado). Loop calmo (fogo, respiração, balões de conversa, chuva/
  neve/vagalumes), HUD mínima com a recuperação conforme a condição do
  lugar e botão **Encerrar descanso**. O mestre declara o que está
  rolando no chat em `descansoCena: { ativa, local, tipo, hora, clima,
  descricao, atividades: [{ combatenteId, atividade, detalhe }] }` no
  `batalhaEncontro` (a tela abre sozinha e conta como fora de combate
  para dormir 8h); sem declarar, deduz da cena/estado. Encerrar grava
  `ativa=false` para o mestre ler em `batalhaResumo`.
- **Regras da casa**: contra-ataque 1×/rodada, Queimando (flecha de fogo),
  aliado caído/sangrando e ajuda (Primeiros Socorros, levantar, arrastar,
  tratamento), descanso só fora de combate (8h), rendição por Diplomacia,
  Casca Grossa somando CON na Defesa.
- **Apresentação**: vinheta na ação, d20 animado no número real com a conta,
  dano/Esquivou/Defendeu/cura sobre o alvo, faixa de turno, cut-in estilo
  Grand Chase/Elsword nas habilidades especiais e magias.
- **Masmorra procedural** (`gerarMasmorra`, `server/src/masmorra.ts` +
  `client/src/masmorra.ts`): tamanho variável (pequena/média/grande/
  enorme), salas ligadas por corredores, portas comuns/trancadas/uma
  secreta, armadilhas escondidas, baús (alguns trancados/armadilhados),
  encontros e sala do chefão, tudo sob névoa de guerra — sala não
  revelada não mostra tile, token nem rótulo, monstro dormente fora do
  turno, minimapa sem spoiler. Temas: cripta, caverna, ruínas e templo.
- **Troca de herói em cena** (`batalhaTrocarHeroi`): troca só o
  personagem principal pelo principal atual do Painel de Personagens
  (ficha e artes), sem tocar cena, mapa, masmorra, posição nem vez —
  inclusive quando a cena/masmorra nasceu com outro herói.
- **Biblioteca genérica** de criaturas em Lodoss (goblins, esqueletos,
  cultista de Tenebra, orc saqueador, salteadora, lobo cinzento, escorpião
  gigante, saqueadora qareen, arqueiro do deserto, cavaleiro) com retrato,
  sprite chibi 4×5 e cut-ins; principal e aliados usam as artes do Painel
  de Personagens.

Nasce **vazio**: sem personagens, estado de batalha ou histórico de nenhuma
campanha. O mestre monta cada confronto pela ação `batalhaEncontro` (ou
`gerarMasmorra` para masmorra procedural), troca o principal com
`batalhaTrocarHeroi` quando o jogador trocar de personagem no Painel e lê
o resultado com `batalhaResumo`.

**Para instalar no seu Muse, siga o [INSTALAR.md](INSTALAR.md).**

Projeto de fã, sem afiliação com a Jambô Editora; não contém PDFs nem texto
dos livros. Confira os direitos de tilesets/folhas antes de republicar os
assets.
