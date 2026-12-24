# Instalar o Campo de Batalha — Mundo Aberto no Muse

Código-fonte limpo do **Campo de Batalha** (cliente, ações do servidor,
migração, tilesets/ícones/pisos e biblioteca genérica de criaturas).
Nasce **vazio**: sem personagem, aliados, batalha, log ou histórico de
ninguém; sem PDFs, segredos ou tokens.

Não há importação com um clique: peça ao seu Muse para criar o espaço a
partir desta pasta, aplicando as definições abaixo mesmo se o código for
de versão anterior. Não rode `bun install` fora do Muse (SDK interno).

## Passo a passo (esforço mínimo)
1. Baixe o repositório (**Code → Download ZIP**).
2. Chat novo no Muse, anexe o ZIP e cole `1-PROMPT-COMPLETO.txt` inteiro
   (já manda montar os três). Só o campo: cole o pedido abaixo.
3. Abra e confira o campo vazio aguardando o primeiro confronto.

### Pedido pronto para colar no Muse
```text
Crie um espaço web TypeScript chamado "Campo de Batalha — Mundo Aberto"
(slug campo-de-batalha-mundo-aberto) a partir da pasta campo-de-batalha
anexada, banco novo e vazio (só a migração limpa), mantendo ações
batalhaEstado, batalhaResumo, batalhaEncontro, batalhaSalvar,
batalhaDirecao, batalhaTrocarHeroi, batalhaReiniciar, montarCenario,
gerarMasmorra, encerrarCombate e historico, otimizado para desktop (turnos à esquerda com nomes, comandos
em trilho à direita, gaveta lateral, atalhos +/−/F/V/L/H) e celular
(toque 44px+, paisagem compacta, áreas seguras, rodapé sem truncar).
Cumpra TODAS as definições do 1-PROMPT-COMPLETO.txt, em especial:
- Só participantes da cena atual; cenário condizente com tileset por
  local (autotile, rio/caminho contínuos, ponte); grade variada até
  100x100 (nunca sempre 100x100), 1 quadro = 1,5 m; limpar ao fim.
- Trava de controle: jogador só com o principal; aliados em autocontrole
  do mestre desligável; inimigos/NPCs nunca controláveis; ninguém fora
  da vez. Direção só vira agindo de verdade, 4 sentidos, travada.
- SPRITE dentro do quadrado da casa, sem vazar e PREENCHENDO o quadrado
  sem deformar (reembalar folha não-quadrada em células quadradas);
  frames recentralizados (centro no meio, pés na mesma base) e idle calmo
  em vai-e-vem SEM flick/teleporte/pulso. Selo PV/cadeado/condições/anel
  dentro da casa, nome abaixo.
- ZOOM +/− ancorado no personagem em foco, foco fora da HUD, botão Focar
  centralizando (inclusive saindo da Visão); AO ATACAR, zoom fecha no
  atacante exatamente no CENTRO DA TELA durante todo o golpe (cut-in,
  dado, resultado) e depois volta ao enquadramento anterior.
- Artes Record of Lodoss War: retrato distinto, sprite chibi folha 4x5
  três-quartos para a direita (sem costas/perfil/topo, caído ajoelhado
  nunca deitado) e cut-in Grand Chase/Elsword para todo participante;
  nunca ícone/emoji/inicial/genérico. Principal/aliados com artes do
  painel. Biblioteca genérica também em Lodoss.
- HUD minimalista celular primeiro (comandos embaixo, folhas inferiores
  baixas, nenhuma janela no meio da tela), sem fundo fantasma.
- Wiki de Efeitos somente leitura (rodapé/campo vazio; sem aplicar na
  mão — efeitos espontâneos pela fonte, vínculos efeito↔fonte), em
  combate e fora: 34 condições
  oficiais, 31 buffs, 6 debuffs, 9 venenos, 8 doenças e 11 perigos com
  mecânica real (Defesa/ataque/dano/deslocamento/ações/PM/dano por
  rodada, escalonamento, não-acúmulo de penalidades iguais).
- Ataques em área (esfera/cone/linha/quadrado/cilindro, mira pintada,
  resistência por alvo, metade se passar, parede interrompe) e criaturas
  grandes 2×2/enormes 3×3/colossais 6×6 com sprite maior e pegada real.
- Masmorra procedural (gerarMasmorra; server/src/masmorra.ts +
  client/src/masmorra.ts): tamanho variável, salas/corredores, portas
  trancadas e uma secreta, armadilhas escondidas, baús e chefão sob
  névoa de guerra (nada de sala não revelada aparece; monstro dormente
  fora do turno; minimapa sem spoiler), temas cripta/caverna/ruínas/
  templo. Troca de herói em cena com batalhaTrocarHeroi: só o principal
  muda (ficha/artes do Painel), sem tocar cena, mapa, masmorra,
  posição nem vez.
- Tela de descanso animada fora de combate conforme local/hora/clima/
  estado; no chat, GIF curto Lodoss condizente com a cena + trilha de descanso.
- Regras da casa: contra-ataque 1x/rodada, Queimando, aliado caído/
  sangrando e ajuda, descanso só fora de combate 8h, rendição por
  Diplomacia, Casca Grossa somando CON na Defesa.
- Apresentação: vinheta na ação, d20 animado no número real com a conta,
  dano/Esquivou/Defendeu/cura sobre o alvo, faixa TURNO N, tokens
  circulares na borda. Salvamento nunca congela (log 160 linhas, retry,
  "Salvar agora", backup local, resumo leve sem artes).
Compile, audite desktop e celular e confirme campo vazio na abertura.
```

## Uso em jogo
O mestre monta cada confronto com `batalhaEncontro` (só quem está na
cena, artes incluídas) ou gera uma masmorra procedural com
`gerarMasmorra`, troca o principal com `batalhaTrocarHeroi` quando o
jogador trocar de personagem no Painel (sem mexer em cena/mapa/posição/
vez) e lê o resultado com `batalhaResumo` depois que o jogador age.
Fim do combate arquiva e limpa o campo.

## Direitos
Projeto de fã, sem afiliação com a Jambô Editora; sem PDFs/texto dos
livros. Confira direitos de tilesets/folhas antes de republicar assets.
