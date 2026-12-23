# Instalar o Campo de Batalha — Mundo Aberto no seu Muse

Este pacote é o **código-fonte completo e limpo** do programa Campo de
Batalha: cliente React, ações do servidor, esquema/migração do banco,
tilesets, ícones, pisos e biblioteca genérica de criaturas (sprites
chibi animados, retratos e cut-ins de goblin, esqueleto, cultista, orc,
salteadora, lobo, escorpião gigante, saqueadora qareen e arqueiro do
deserto).

Ele **nasce vazio**: sem personagem principal, sem aliados, sem estado
de batalha, sem log, sem histórico e sem nenhum dado da campanha de
quem criou o projeto. Também não contém PDFs de livros, segredos,
tokens ou banco de dados com progresso.

> **Sobre “instalar com um clique”:** o Muse não oferece (até onde este
> pacote foi montado) um formato público de importação de espaço a
> partir de um repositório do GitHub. Por isso a instalação é feita
> pedindo ao **seu próprio Muse** para criar o espaço a partir desta
> pasta de código-fonte, com o pedido pronto abaixo. O resultado é o
> mesmo programa, rodando na sua conta, com o seu banco vazio.

## Passo a passo

1. Baixe esta pasta `campo-de-batalha/` do repositório (clone ou ZIP) e
   descompacte, se for o caso.
2. Abra o seu Muse e anexe a pasta (ou o ZIP dela) na conversa.
3. Cole o pedido abaixo, sem mudar os nomes de arquivos/ações:

```text
Crie um espaço web TypeScript chamado "Campo de Batalha — Mundo Aberto"
(slug campo-de-batalha-mundo-aberto) a partir do código-fonte anexado
na pasta campo-de-batalha, instalando o programa exatamente como ele
está, sem reescrever nem simplificar:

- Use client/, server/, drizzle/, space.json, package.json,
  tsconfig.base.json e bunfig.toml como estão. Se o scaffold da sua
  conta diferir, mantenha o código e os assets do pacote e adapte só
  a fiação da plataforma (o @hatch/space-sdk é fornecido pelo Muse;
  instale as demais dependências do package.json pelas ferramentas
  normais de pacotes do Muse).
- Aplique a migração drizzle/0001_initial.sql num banco novo e vazio.
  Não semeie personagem, confronto, log nem histórico: o campo deve
  abrir vazio, aguardando o mestre montar o primeiro combate.
- Mantenha as ações do servidor com os mesmos nomes e contratos:
  batalhaEstado, batalhaResumo, batalhaEncontro, batalhaSalvar,
  batalhaDirecao, batalhaReiniciar, montarCenario, encerrarCombate e
  historico.
- Não troque os assets (tileset, ícones, pisos e biblioteca genérica
  de criaturas) nem o visual/HUD. Retrato, sprite e cut-in do meu
  personagem principal e dos aliados virão do meu Painel de
  Personagens quando o mestre montar cada encontro.
- Compile, audite no celular e no desktop e me confirme: campo vazio
  na abertura, grade variada conforme a cena (até 100×100), cenários
  por local, trava de controle (só o personagem principal age pela
  tela), sprites animados, cut-ins, aliado caído/ajuda/descanso,
  contra-ataque e direção travada em 4 sentidos funcionando.
```

4. Quando o Muse terminar, abra o espaço: ele deve mostrar o campo
   vazio (“aguardando o próximo confronto”). Isso é o sinal de que
   instalou limpo.
5. Para jogar, use junto com o prompt do mestre do projeto: ao entrar
   em combate na história, o mestre monta o confronto chamando a ação
   `batalhaEncontro` só com quem estiver na cena; depois que você agir
   na tela, ele lê o resultado com `batalhaResumo`.

## O que tem na pasta

```text
campo-de-batalha/
├── INSTALAR.md            ← este arquivo
├── README.md
├── space.json             ← nome, slug, descrição e runtime do espaço
├── package.json           ← dependências e scripts de build/typecheck
├── tsconfig.base.json
├── bunfig.toml
├── client/
│   ├── build.mjs          ← bundle do cliente (SDK do Muse)
│   ├── index.html
│   ├── tsconfig.json
│   └── src/
│       ├── App.tsx        ← tela/HUD do campo, menus, apresentação
│       ├── batalha.ts     ← regras: movimento, ataque, dano, IA,
│       │                    aliado caído, ajuda, descanso,
│       │                    contra-ataque, Queimando, direção
│       ├── tiles.tsx      ← tilesets dos cenários e tokens desenhados
│       ├── sprites.tsx    ← sprites chibi animados (folha 4×5)
│       ├── icones.tsx     ← catálogo de ícones pixel-art da HUD
│       ├── theme.css      ← visual completo (celular primeiro)
│       ├── api.ts         ← cliente tipado das ações do servidor
│       ├── main.tsx
│       ├── globals.d.ts
│       └── assets/        ← tileset, ícones, pisos, cantos da HUD e
│                            biblioteca genérica de criaturas
├── server/
│   ├── tsconfig.json
│   └── src/
│       ├── actions.ts     ← ações do mestre (ver lista abaixo)
│       └── schema.ts      ← tabelas batalha e battle_history
└── drizzle/
    ├── 0001_initial.sql   ← cria as tabelas num banco novo e vazio
    └── meta/_journal.json
```

## Ações do servidor (contrato com o mestre)

| Ação | Para quê |
| --- | --- |
| `batalhaEncontro` | O mestre envia/substitui o confronto da cena: cenário, grade variada até 100×100, participantes com posição/PV/PM/Defesa/iniciativa/armas/habilidades/itens, mapa próprio opcional e artes (`spriteFolha`, `retrato`, `cutin`). |
| `batalhaEstado` | Lê o estado completo atual (`estado: null` = campo vazio). |
| `batalhaResumo` | Lê só o resultado, leve e sem artes/base64: rodada, vez, PV/PM, condições, itens e log recente. É a leitura recomendada depois que o jogador age. |
| `batalhaSalvar` | Grava o snapshot versionado depois de uma ação na tela. |
| `batalhaDirecao` | Gira um combatente para a direção final escolhida (Esperar). |
| `batalhaReiniciar` | Volta ao confronto inicial guardado. |
| `montarCenario` | Gera o mapa de um cenário por tipo de local (taverna, floresta, cripta, rua, estrada, navio, caverna, templo, pântano, neve, campo, deserto, praia, ruínas, vazio). |
| `encerrarCombate` | Arquiva o combate no histórico e limpa o campo. |
| `historico` | Lista os combates já encerrados nesta instalação. |

A descrição completa de cada ação (inclusive o formato das artes e das
regras de aliado caído, contra-ataque, direção e flechas de fogo) está
no próprio `server/src/actions.ts` — é ela que o agente mestre lê ao
usar o espaço.

## Artes dos seus personagens

O pacote não traz arte de nenhum personagem de jogador. Em cada
encontro, o mestre envia, por participante:

- `spriteFolha` — folha chibi pixel-art animada, padrão **4 colunas ×
  5 linhas** (idle, andando, ataque, golpeado, caído), olhando para a
  direita; fundo transparente ou sólido (o sólido é removido na tela);
- `retrato` — arte do Painel de Personagens (principal/aliados) ou
  retrato gerado distinto (inimigos/NPCs);
- `cutin` — arte da habilidade especial (no combatente ou na
  habilidade).

Sem folha/retrato enviados, o campo usa a biblioteca genérica do
pacote quando o tipo combina (goblin, esqueleto, cultista, orc, lobo
etc.) ou deriva um chibi de tipo/raça/classe/aparência/arma. URL, data
URL e arquivo/base64 são aceitos nos três campos.

## Limites honestos

- O programa roda **dentro do Muse** (espaço web TypeScript): ele usa
  `@hatch/space-sdk`, as ações do servidor e o banco do espaço. Não é
  um site solto para hospedar fora do Muse, e o caminho
  `file:/opt/hatch/...` do SDK no `package.json` só existe no ambiente
  de build do Muse — por isso a instalação passa pelo pedido acima,
  e não por `bun install` manual.
- Os tilesets/ícones vieram de folhas de sprites do projeto original.
  Antes de republicar este pacote, confira se você tem direito de
  redistribuir essas folhas; o código e as artes geradas do projeto
  acompanham o pacote como foram criados.
- Tormenta 20 é marca dos seus respectivos donos. Este é um projeto de
  fã, sem texto nem PDFs dos livros: as regras são implementadas em
  código e os livros continuam sendo a fonte oficial na mesa.
