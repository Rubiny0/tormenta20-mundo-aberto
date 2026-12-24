# Instalar o Painel de Personagens — Mundo Aberto no Muse

Código-fonte limpo do espaço **Painel de Personagens — Mundo Aberto**.
Nasce **vazio**: sem personagem, aliado, inventário, conquista, diário,
banco, arte de campanha, PDF, senha ou token de ninguém.

Um espaço do Muse roda dentro do Muse, com banco e ações próprios da
conta de cada pessoa; não há botão mágico de importação. O caminho que
funciona: pedir ao seu Muse para **criar um espaço novo usando esta pasta
como fonte**, aplicando as definições abaixo mesmo se o código da pasta
for de uma versão anterior. Não tente `bun install`/`npm install` fora do
Muse (`@hatch/space-sdk` é interno).

## Passo a passo (esforço mínimo)
1. Baixe o repositório (**Code → Download ZIP**).
2. Chat novo no Muse, anexe o ZIP e cole `1-PROMPT-COMPLETO.txt` inteiro
   (ele já manda montar os três programas). Se quiser só o painel, cole o
   pedido pronto abaixo.
3. Confira que abriu vazio e crie o personagem principal. Personagem
   pronto aparecendo = instalação errada; refazer com banco novo e vazio.

### Pedido pronto para colar no Muse
```text
Crie um espaço web TypeScript novo chamado "Painel de Personagens — Mundo
Aberto" (slug painel-de-personagens-mundo-aberto) a partir da pasta
painel-de-personagens anexada, banco NOVO e VAZIO (só a migração limpa;
nunca importe app.db/blobs/personagens de outra conta), otimizado para
desktop (até ~1680px, grades de várias colunas) e celular (toque 44px+,
menu de seções rolável, pinça liberada). Mantenha nomes de ações/tabelas
do pacote e acrescente as que faltarem para cumprir TODAS as definições
do 1-PROMPT-COMPLETO.txt, em especial:
- Criação estritamente pelo Livro Básico: atributos por 10 pontos
  (-1 devolve 1, 0=0, 1=1, 2=2, 3=4, 4=7, máx. 4 antes da raça; base,
  modificador de raça e total separados), perícias por fonte com limite
  (classe + 2 da origem + INT positiva + raça, sem duplicar), sexo
  obrigatório (Masculino/Feminino/Outro com texto livre), catálogos
  52 raças/19 classes/100 origens/20 divindades/416 poderes+classe/
  248 magias/290 itens, PV/PM/Defesa calculados, poderes/magias legais,
  equipamento inicial nas proficiências/dinheiro, validação no servidor.
- Grupo em colunas de altura cheia, arte até as bordas, losango de
  nível, classe, nome grande e barras finas de PV verde/PM ciano.
- Botão "🎲 Randomizar personagem" preenchendo tudo válido sem salvar
  (reroll e edição livre depois).
- Árvore de habilidades completa (1.884 nós) e TRAVADA: só escolhe poder
  com escolha pendente de nível (1/nível, consumida); sem pendência, nó
  só mostra descrição (efeito, custo, duração, requisitos ✓/✗).
- Wiki de Efeitos (somente leitura; jogador não ativa na mão — efeito
  espontâneo de habilidade/arma/magia/armadilha/situação/ambiente, com
  vínculos efeito↔fonte, gatilho/resistência CD/duração): catálogo completo dos livros (condições oficiais, buffs,
  debuffs, doenças, venenos, perigos; 113 itens, com 35 condições e
  10 venenos), intensidade/duração,
  passar rodada/fim da cena/descansar/passar dia, modificadores somados
  na ficha, escalonamento, Bênção×Perdição se anulando, efeito
  personalizado, chips no Status. Vale dentro e fora de combate.
- Inventário com arte VITRUVIANA personalizada por personagem imitando O
  Homem Vitruviano no lugar do stickman, slots nos mesmos lugares,
  estilo Record of Lodoss War, seminua apenas com panos cobrindo as
  partes, gerado automaticamente ao salvar o personagem; slots de itens
  transparentes sobre a imagem.
- ARTES AUTOMÁTICAS: ao salvar personagem, trocar foto, pedir outra arte
  (remover arte = gerar outra, nunca só deletar) ou escolher poder,
  disparar geração em segundo plano de retrato, sprite, cut-ins e
  vitruviano sem o jogador pedir no chat; foto trocou = tudo segue a foto
  nova (arte antiga visível até a nova entrar); foto do jogador nunca é
  substituída; botões discretos "Gerar artes agora"/"Cancelar e gerar de
  novo" como reserva (cancelar invalida a tentativa antiga). Ao salvar
  a party, o mestre também monta a mesma party no mapa e gera a
  cabecinha chibi de cada um seguindo o retrato (programa do mapa).
- Estilo Record of Lodoss War em retrato/sprite/cut-in/vitruviano/Diário/
  conquistas/missões. Sprite chibi folha 4x5 três-quartos para a direita,
  sem costas/perfil/topo, caído ajoelhado nunca deitado; no perfil,
  parado e estável, animação só por botão. Cut-in Grand Chase/Elsword em
  exibição nas Habilidades/Magias, toque abre tela cheia.
- QUADRO AMARELO só de novidade (item, habilidade, magia, perícia, efeito,
  conquista, NPC, criatura, missão, batalha, personagem novo): selo NOVO
  + contador, aparece uma vez e some ao ver a seção. Nunca quadro amarelo
  de arte pendente sobre retrato/ficha/inventário.
- Wiki de Itens só consulta (nada se compra nem se adiciona por ela, e
  vender pelo inventário também não); item/dinheiro/XP/PV/PM/condições/
  conquistas só pelo mestre na história. LOJA IMERSIVA: aba Loja
  bloqueada com cadeado, desbloqueada só na presença de mercador/loja/
  feira/ferreiro/alquimista na cena (mestre abre com nome/tipo/local/
  tamanho e fecha ao sair); estoque próprio e desconhecido de antemão,
  sorteado por tipo/tamanho/raridade, preços em TO, quantidades limitadas
  que esgotam e mudam entre visitas; comprar debita TO/entrega no
  inventário/baixa estoque, vender só pro mercador presente; aba Loja
  pisca/brilha em dourado com selo "Aberta" enquanto disponível; arte do
  vendedor e da loja gerada automaticamente em Record of Lodoss War em
  banner no topo, itens abaixo, toque na arte expande em tela cheia,
  clicar no item abre detalhes completos com botão de comprar. BRILHO DE
  NOVIDADE em todas as abas com novidade (Atributos, Inventário,
  Habilidades, Diário e sub-seções, Wiki de Efeitos) MENOS Status e
  História; para ao abrir e ver. Diário: conquistas (arte Lodoss própria),
  bestiário, missões (imagem de momento Lodoss), batalhas, NPCs.
Compile, audite desktop e celular e entregue aberto e vazio.
```

## Conferência
Abre sem personagem; criação com sexo, pontos, perícias por fonte e
randomizar; árvore travada; Wiki de Efeitos (só leitura, efeitos espontâneos); inventário vitruviano; artes
gerando sozinhas ao salvar; quadro amarelo só em novidade; loja bloqueada sem mercador e brilhando com arte do vendedor quando aberta; abas com novidade brilhando (menos Status/História).

## Atualizar instalação existente
Atualize só código/migrações novas, **sem apagar o banco** da campanha.
Nunca copie `app.db`/`blobs/` de outra pessoa.

## Direitos
Projeto de fã, sem afiliação com a Jambô Editora; sem PDF nem texto
integral dos livros — só código próprio e catálogos resumidos de ficha.
