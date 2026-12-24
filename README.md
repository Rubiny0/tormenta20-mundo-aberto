# Tormenta 20 — Mundo Aberto (kit para Muse)

Campanha solo de Tormenta 20 em mundo aberto total/sandbox em Arton, com o
Muse como mestre: **Painel de Personagens** (ficha, inventário vitruviano,
efeitos/condições/buffs, árvore de habilidades, Diário), **Campo de
Batalha** tático (sprites chibi animados, retratos, cut-ins) e **Mapa
Interativo de Arton** (lugares, mural de missões secundárias, party em
cabecinhas chibi). Tudo otimizado para **desktop e celular**, com artes
geradas automaticamente ao salvar o personagem — sem precisar cobrar no chat.

## Jogar em 3 passos (esforço mínimo)
1. Baixe este repositório (**Code → Download ZIP**).
2. Abra um chat novo no seu Muse, anexe o ZIP (e os seus livros em PDF, se
   tiver) e cole o conteúdo inteiro de `1-PROMPT-COMPLETO.txt` como primeira
   mensagem.
3. Crie seu personagem quando o mestre pedir (ou toque em
   **🎲 Randomizar personagem** no painel). O resto — mapa, painel, campo,
   artes, mural, trilha — o mestre monta e mantém sozinho.

Opcional: conecte o Spotify para a trilha automática da playlist **RPG T20**
(`spotify:playlist:6mmnhFU2gMxwDCz3ZJ8ONi`) conforme o momento da cena;
sem aparelho ativo, o mestre avisa para abrir o Spotify. Sem Spotify,
joga igual, só sem música. Nunca envie senha/código no chat.

## O que tem aqui
- `1-PROMPT-COMPLETO.txt` — prompt único do mestre, com todas as definições
  da mesa nos mínimos detalhes (cole e jogue).
- `2-GUIA-RAPIDO.txt` — comandos e como funciona cada parte.
- `3-MODELO-SALVAR.txt` — modelo para guardar/continuar a campanha.
- `painel-de-personagens/`, `campo-de-batalha/`, `mapa-de-arton/` — código
  dos três programas, cada um com `INSTALAR.md` (e ZIP correspondente).
  Nascem vazios: nenhum personagem ou progresso de outra pessoa vai junto.

## Como a mesa funciona (resumo)
- **Campanha nova, mundo aberto:** sem roteiro; 3 ganchos iniciais e
  liberdade total. Livros mandam (Livro Básico vence conflitos), dados
  sempre mostrados, mestre nunca decide pelo seu personagem.
- **Missões:** *Só Aventuras* vol. 1–4 são as **principais espontâneas**
  pelo mundo (sem cartaz, sem spoiler). O **Mural do mapa tem 62
  cartazes secundários** com filtro de origem: *Aventuras Adaptadas*
  (34), *Aventuras Breves* oficiais gratuitas da Jambô (6), *A Voz das
  Marés* do Kit Introdutório gratuito, *Barganhas Profanas* (homebrew,
  nível 5–7, Ahlen) e as 20 aventuras da campanha seriada *Duelo de
  Dragões* (Revista Tormenta20, edições 01–20) — tudo sem spoiler no
  cartaz. O mapa tem **64 lugares** clicáveis.
- **Campanha principal — O Covil da Serpente:** em destaque no mapa,
  fora do Mural, no **Covil da Divina Serpente** impresso no mapa, na
  montanha escura no coração de **Galrasia**. Mistério colossal sobre
  seis origens contraditórias da Serpente (deusa original derrubada
  por Tauron; aspecto de Tauron; Obassa, esposa de Galron, virada
  cobra mãe das dragoas-caçadoras; Tauron aspecto dela; Divina
  Serpente extraplanar cultuada; usurpadora de Tauron) — a verdade se
  descobre jogando.
- **Criação pelo livro:** atributos por 10 pontos, perícias por fonte,
  sexo obrigatório, randomizar sempre válido, equipamento inicial legal.
- **Artes automáticas:** salvou/trocou foto/pediu outra arte/escolheu
  poder → retrato, sprite, cut-in, vitruviano e cabecinha do mapa geram
  sozinhos e seguem a foto atual. Painel e campo no estilo **Record of
  Lodoss War**; mapa é a exceção, com **cabecinhas chibi de adesivo**
  fiéis ao painel (party inteira, você no centro). Sprite chibi 4×5 em
  três-quartos para a direita, caído ajoelhado (nunca deitado); cut-in
  estilo Grand Chase/Elsword em exibição nas habilidades/magias;
  vitruviano do inventário personalizado seminua (só panos cobrindo as
  partes, slots transparentes, gerado ao salvar); conquistas/missões em Lodoss.
- **Campo:** sprite dentro do quadrado preenchendo a casa, idle
  centralizado sem flick, zoom ancorado + botão Focar, ao atacar o zoom
  te deixa exatamente no centro da tela durante todo o golpe, ataques em
  área (esfera/cone/linha/quadrado/cilindro) e criaturas grandes 2×2/
  enormes 3×3/colossais 6×6 com sprite maior; tela de descanso animada
  + GIF curto de descanso no chat condizente com a cena e trilha de descanso.
- **Masmorra procedural no Campo:** tamanho variável (~6–15 salas),
  temas cripta/caverna/ruínas/templo, salas/armadilhas/baús/chefão
  escondidos na névoa de guerra, visual legível com tochas e minimapa só
  do explorado; portas/baús com Ladinagem/Força/chave. Se o principal
  mudar no Painel, o Campo troca o herói da cena sem regenerar nada.
- **Party espontânea e companhia:** NPC pode ser convencido, querer se
  juntar ou cobrar para entrar (mercenário) — você decide; mascotes,
  montarias e carroças existem, com ficha/carga/viagem/combate pelo livro.
- **Efeitos espontâneos de verdade:** Wiki de Efeitos só leitura no
  painel/campo; jogador não ativa na mão — habilidade/arma/magia/
  armadilha/situação/ambiente aplicam sozinhos (vínculos efeito↔fonte,
  gatilho/resistência CD/duração), em combate e fora dele. Quadro amarelo é
  só novidade (item, habilidade, conquista, NPC…), aparece uma vez e some
  ao ver — e a aba com novidade pisca/brilha em dourado até você abrir e
  ver (menos Status e História, que nunca brilham).
- **Loja imersiva:** nada de comprar pela Wiki de Itens (só consulta). A
  aba Loja fica bloqueada e só desbloqueia diante de mercador, loja,
  feira, ferreiro ou alquimista na cena, com estoque surpresa de cada
  mercador (tipo/local/raridade, quantidade limitada que esgota), arte do
  vendedor e da loja gerada automaticamente em Record of Lodoss War,
  itens abaixo com detalhes ao clicar e aba brilhando enquanto aberta.
  Vender, só para o mercador presente. O touch do mapa foi consertado:
  arrastar 1:1 e pinça centrada nos dedos, sem travar nem piscar.

## Avisos
- Projeto de fã, sem afiliação com a Jambô Editora. Tormenta 20 e Arton
  pertencem aos seus criadores.
- **Os livros não estão neste repositório** (direitos autorais): forneça os
  seus exemplares/PDFs — Livro Básico T20 Jogo do Ano, O Mundo de Arton,
  Bestiário vol. 1–2, Manual do Combate, Guia de Armas/Armaduras/Escudos,
  Só Aventuras vol. 1–4 e, se tiver, Aventuras Adaptadas, as Aventuras
  Breves e o Kit Introdutório (gratuitos no site/blog oficial da
  Jambô), Barganhas Profanas e as revistas Tormenta20 (Duelo de
  Dragões). Nenhum PDF vem neste repositório.
- Cada jogador começa do zero, na própria conta, com banco vazio.
- Se o código das pastas/ZIPs for anterior a alguma definição deste
  README/prompt, vale a definição: os `INSTALAR.md` mandam aplicá-la
  na instalação, sem apagar banco de campanha já existente.
