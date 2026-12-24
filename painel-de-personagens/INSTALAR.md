# Instalar o Painel de Personagens — Mundo Aberto

Instalação em 3 passos, do jeito mais rápido e fácil possível. Você não
precisa programar nada: o Muse monta o programa pra você.

## Passo 1 — Baixe esta pasta

Baixe/clone o repositório e fique com a pasta deste programa
(`painel-de-personagens-mundo-aberto`) no seu aparelho ou conta.

## Passo 2 — Peça pro Muse criar o programa a partir dela

No Muse, peça para criar um programa (Space) novo usando os arquivos desta
pasta **como estão**, sem reescrever, resumir ou "melhorar" o código:

> Cria um programa novo copiando os arquivos desta pasta exatamente como
> estão: cliente, servidor, catálogos e as migrações `drizzle/0001` até
> `0015`. Banco novo e vazio, abrindo sem personagem nenhum. Adapta só a
> fiação da plataforma/dependências normais do Muse.

Detalhes que o Muse deve respeitar (já estão no código, é só não mexer):

- Manter nomes de ações, tabelas e colunas, catálogos de regras/itens,
  árvore de habilidades com trava de escolha pendente, Wiki de Itens,
  Diário da Campanha e o visual.
- Dependências normais: React, TanStack Query, Drizzle, Zod, Tailwind e
  `lucide-react` (pelo instalador de pacotes do Muse). Os caminhos `file:`
  do `package.json` são fiação interna da plataforma de quem publicou — não
  copie esses caminhos; instale as dependências pelo jeito normal do Muse.
- Nenhum dado pessoal vem embutido: o banco nasce vazio e o primeiro
  personagem é criado na tela (dá pra usar o botão 🎲 Randomizar). Arquivos
  como `app.db`, `blobs/`, `audits/`, `node_modules/` e `dist/` não fazem
  parte da instalação (o `.gitignore` já os deixa fora do repositório).

## Passo 3 — Crie o personagem e jogue

Abra o painel, crie o personagem principal (criação conforme o livro, com
escolha de sexo) e os aliados. Ao salvar, retrato, sprite chibi, cut-ins de
habilidades/magias e a arte vitruviana do inventário — tudo no estilo
Record of Lodoss War — começam a ser gerados automaticamente em segundo
plano e aparecem sozinhos, sem você precisar pedir no chat.

Pronto: é só jogar. 🎲
