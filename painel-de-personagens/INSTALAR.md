# Instalar o Painel de Personagens — Mundo Aberto no Muse

Este pacote contém o **código-fonte completo e limpo** do espaço
**Painel de Personagens — Mundo Aberto** (fichas de Tormenta 20, inventário,
Wiki de Itens, árvore de habilidades e Diário da Campanha).

Ele nasce **vazio**: não traz personagem, aliado, inventário, conquista,
diário, banco de dados, imagem de campanha, PDF de livro, senha ou token de
ninguém. Quem instala cria o próprio personagem principal e começa a própria
campanha.

## Antes de começar: o que “instalar” significa aqui

Um espaço do Muse não é um programa comum de computador nem um arquivo que se
abre com dois cliques. Ele roda dentro do Muse, com banco de dados e ações do
servidor próprios da conta de cada pessoa.

Por isso, este pacote **não promete um botão mágico de importação**: o caminho
que funciona é pedir ao Muse da pessoa para **criar um espaço novo usando esta
pasta como fonte exata**. O código já está pronto; o Muse só precisa copiar os
arquivos para o espaço novo, aplicar a migração vazia e compilar. Não é para
ele reinventar o painel nem resumir as regras.

Não tente rodar `bun install`, `npm install` ou abrir o `index.html` fora do
Muse: o pacote usa o SDK interno de espaços do Muse
(`@hatch/space-sdk`), que só existe dentro do ambiente de construção dele.

## Passo a passo para quem vai jogar

1. Baixe este repositório no GitHub (botão **Code → Download ZIP**) ou clone o
   repositório, se souber usar Git.
2. Abra o Muse e inicie uma conversa nova.
3. Anexe o ZIP baixado — ou, se o Muse conseguir ler o repositório, envie o
   link da pasta `painel-de-personagens`.
4. Cole o pedido pronto abaixo, sem apagar nada.
5. Quando o espaço abrir, confira se ele está vazio e crie o personagem
   principal. Se aparecer qualquer personagem pronto, a instalação foi feita
   errada: peça para refazer com banco novo e vazio.

### Pedido pronto para colar no Muse

```text
Crie um espaço web TypeScript novo chamado "Painel de Personagens — Mundo
Aberto", com slug painel-de-personagens-mundo-aberto, usando EXATAMENTE o
código-fonte da pasta painel-de-personagens que anexei/enviei.

Regras da instalação:
1. Copie os arquivos como estão, sem reescrever, resumir ou “melhorar”:
   space.json, package.json, bunfig.toml, tsconfig.base.json,
   client/ (build.mjs, index.html, tsconfig.json e todo o client/src,
   incluindo dados/catalogo-regras.json, dados/catalogo-itens.json e
   assets/icones-pixel.webp), server/ (tsconfig.json e server/src) e
   drizzle/ (a migração limpa e meta/_journal.json).
2. O banco de dados tem que nascer NOVO e VAZIO. Aplique somente a migração
   drizzle/0001_painel_personagens.sql, que cria as tabelas sem inserir
   nenhum personagem, item, conquista ou registro de diário. Não importe
   app.db, blobs, personagens ou progresso de outra conta.
3. Dependências: use o mecanismo normal de pacotes do Muse. O
   @hatch/space-sdk é interno e fornecido pelo próprio Muse; o
   lucide-react deve ser instalado na versão fixada da plataforma. As
   demais dependências estão no package.json do pacote.
4. Não altere nomes de ações, tabelas, colunas nem o visual. As ações do
   servidor precisam continuar sendo: listarPersonagens, criarPersonagem,
   atualizarPersonagem, excluirPersonagem, ajustarStatus, adicionarPericia,
   atualizarPericia, excluirPericia, adicionarItem, atualizarItem,
   removerItem, adicionarHabilidade, atualizarHabilidade,
   desbloquearHabilidade, escolherPoderDaArvore, excluirHabilidade,
   adicionarMagia, atualizarMagia, excluirMagia, registrarConquista,
   atualizarConquista, excluirConquista, definirRetrato, definirSprite,
   alternarDesejoItem, venderItem, descartarItem, listarDiario,
   registrarCriatura, atualizarCriatura, excluirCriatura, registrarMissao,
   atualizarMissao, excluirMissao, registrarBatalha, atualizarBatalha,
   excluirBatalha, registrarNpc, atualizarNpc e excluirNpc.
5. Compile, audite no celular e no desktop e me entregue o espaço aberto.
   Ele deve abrir sem nenhum personagem, pronto para eu criar o principal.
```

## Conferência depois de instalar

- O painel abre **sem personagem nenhum** e oferece criar o principal.
- A criação mostra raças, classes, origens, divindades, poderes, magias e o
  equipamento inicial do catálogo.
- Inventário, Wiki de Itens, árvore de habilidades e Diário existem e começam
  vazios (a Wiki é só consulta; item, dinheiro e XP entram pela história,
  pelas ações do mestre).
- Na árvore, cumprir requisito não entrega a habilidade sozinho: só escolhe
  poder quem tem escolha pendente de subida de nível.
- Retrato e sprite começam montados a partir da ficha; foto/folha gerada pode
  ser salva depois pelo mestre.

## O que tem em cada parte do pacote

| Caminho | O que é |
| --- | --- |
| `space.json` | Nome, descrição, slug e runtime do espaço. |
| `package.json`, `bunfig.toml`, `tsconfig.base.json` | Dependências e configuração de compilação. |
| `client/index.html`, `client/build.mjs`, `client/tsconfig.json` | Entrada e compilação do cliente. |
| `client/src/App.tsx` | Tela principal: grupo, ficha, inventário, Wiki, árvore e criação. |
| `client/src/diario.tsx` | Diário da Campanha (conquistas, bestiário, missões, batalhas, NPCs). |
| `client/src/retrato.tsx`, `client/src/sprite.tsx` | Retrato e sprite chibi montados a partir da ficha. |
| `client/src/catalogo.ts`, `client/src/dados/*.json` | Catálogo de regras e itens usado na criação e na Wiki. |
| `client/src/habilidades.ts`, `descricoes-arvore.ts`, `descricoes-poderes.ts` | Árvore de habilidades, requisitos e descrições. |
| `client/src/itens-livro.ts`, `icones-itens.tsx`, `icones-pixel*.tsx`, `assets/icones-pixel.webp` | Itens, ícones desenhados e atlas de ícones pixel-art. |
| `client/src/opcoes.ts`, `theme.css`, `api.ts`, `main.tsx`, `globals.d.ts` | Opções de ficha, visual, cliente das ações e entrada do React. |
| `server/src/actions.ts` | Todas as ações do servidor (fichas, itens, diário etc.). |
| `server/src/schema.ts` | Tabelas do banco de dados. |
| `drizzle/0001_painel_personagens.sql` | Migração inicial limpa: só estrutura, nenhum dado. |
| `drizzle/meta/_journal.json` | Registro da migração para o Muse. |
| `DATA-PLAN.md` | Origem dos catálogos e o que não entra no pacote. |

## Atualizar uma instalação que já existe

Baixe a versão nova do pacote e peça ao Muse para atualizar **somente os
arquivos de código** (`client/`, `server/`, configurações e migrações novas),
**sem apagar nem substituir o banco de dados** da campanha em andamento.
Nunca copie `app.db` ou `blobs/` de outra pessoa: é lá que ficam personagens,
inventário e progresso.

## Problemas comuns

- **“Não consigo abrir o ZIP / ler o GitHub.”** Baixe o ZIP pelo navegador e
  anexe o arquivo na conversa com o Muse.
- **O Muse quer redesenhar o painel.** Repita que é para copiar o código como
  está; o pedido pronto acima já diz isso.
- **Apareceu personagem pronto.** A instalação importou dados de outra conta.
  Peça para recriar com banco novo e vazio, só com a migração deste pacote.
- **Erro de dependência fora do Muse.** Normal: o SDK de espaços é interno.
  A instalação é feita pelo construtor de espaços do Muse, não no computador.

## Direitos

Tormenta 20 é da Jambô Editora. Este é um projeto de fã, sem afiliação: o
pacote não contém PDF nem texto integral dos livros — só código próprio,
catálogos de dados resumidos para uso na ficha e artes/ícones do projeto.
Quem for publicar uma cópia deve manter esse cuidado.
