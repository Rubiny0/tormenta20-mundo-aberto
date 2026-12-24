# Instalar o Mapa Interativo de Arton no Muse

Código-fonte limpo do **Mapa Interativo de Arton** (cliente, ações do
servidor e migrações). Nasce **vazio**: sem personagem, party, posição,
alfinetes, lugares descobertos ou notas de ninguém; sem PDFs, segredos
ou tokens.

Não há importação com um clique: peça ao seu Muse para criar o espaço a
partir desta pasta, aplicando as definições abaixo mesmo se o código for
de versão anterior. Não rode `bun install` fora do Muse (SDK interno).

## Passo a passo (esforço mínimo)
1. Baixe o repositório (**Code → Download ZIP**).
2. Chat novo no Muse, anexe o ZIP e cole `1-PROMPT-COMPLETO.txt` inteiro
   (já manda montar os três). Só o mapa: cole o pedido abaixo.
3. Abra e confira o mapa vazio; o mestre define personagem/party/posição
   ao começar a campanha.

### Pedido pronto para colar no Muse
```text
Crie um espaço web TypeScript chamado "Mapa Interativo de Arton" (slug
mapa-interativo-de-arton, ícone 🗺) a partir da pasta mapa-de-arton
anexada, banco novo e vazio (migrações 0001–0004 na ordem, nunca importe
app.db), mantendo as ações getState, setCharacter, setPosition, setMark,
clearMark, addPin, updatePin, deletePin, addCustomPlace,
deleteCustomPlace, addPartyMember, updatePartyMember, setPartyHead e
deletePartyMember, otimizado para desktop (até ~1440px, mapa grande com
painel lateral fixo, Lugares/Missões em 2 colunas, Mural em 3 em telas
largas, zoom por rolagem/duplo clique/teclado +/−/0/setas) e celular
(abas fixas no topo, toque 44px+, fichas como folha inferior com alça,
campos a 16px sem zoom do iOS). Cumpra TODAS as definições do
1-PROMPT-COMPLETO.txt, em especial:
- Arrastar 1:1, pinça/botões centrados, sem fundo fantasma; marcações
  GPS que agrupam de longe, separam com zoom, leque com linha-guia,
  rótulos sem colisão; 33 lugares clicáveis com ficha; posição atual,
  névoa de guerra opcional, alfinetes missão/aliado/inimigo/objetivo/
  perigo, rotas com distância/dias por transporte; abas Mapa/Lugares/
  Mural/Missões/Rota/Prompt (Prompt com o texto mestre atual p/ copiar).
- MURAL só com as 34 missões SECUNDÁRIAS de Aventuras Adaptadas, sem
  antagonista oculto nem reviravolta no cartaz; cartaz pegado vira
  alfinete uma única vez. Só Aventuras são missões PRINCIPAIS
  espontâneas pelo mundo e NUNCA viram cartaz.
- ÍCONE DO JOGADOR = CABECINHA CHIBI DE ADESIVO (exceção de estilo do
  mapa; nada de Record of Lodoss War nem estrela aqui): só a cabeça,
  olhos enormes brilhantes, bochechas rosadas, contorno escuro grosso,
  borda branca recortada, representando fielmente o retrato do painel.
  Party inteira, cada um com a sua, principal no centro com aro dourado
  e companheiros ao redor, sempre visíveis mesmo de longe — marcador,
  cabeçalho, barra Party, legenda, botão Posição, listas e "Estou
  aqui". Barra Party adiciona/remove companheiros e troca a arte;
  estilos genéricos prontos também em adesivo chibi; arte própria
  enviada substitui. Ao montar a party no painel, o mestre monta a
  mesma party no mapa sozinho; se a foto/retrato de alguém trocar, a
  cabecinha dele segue a foto nova no mesmo turno.
- A ação montarPartyDoPainel e as artes em client/src/assets/chibi/
  são da campanha original: NÃO semeie aqueles nomes nem reutilize
  aquelas cabecinhas. A party nasce vazia e é montada com os
  personagens do painel do próprio jogador, cabecinhas novas geradas
  a partir dos retratos dele.
Compile, audite desktop e celular e confirme o mapa vazio na abertura.
```

## Uso em jogo
O mestre mantém o mapa sozinho pelas ações: `setPosition` ao viajar,
`setMark` ao conhecer/visitar lugares, `addPin`/`updatePin` para
missões e perigos, `addCustomPlace` para lugares descobertos e as ações
de party ao mudar o grupo. O jogador explora, lê fichas, pega cartazes
no Mural e planeja rotas.

## Direitos
Projeto de fã, sem afiliação com a Jambô Editora; sem PDFs/texto dos
livros. Confira direitos da imagem do mapa e dos ícones antes de
republicar assets; troque `client/src/assets/mapa-arton.jpg` por imagem
própria se precisar.

## Exportação 2026-12-23 (código atual)
Esta pasta é cópia do código-fonte rodando em 2026-12-23 (inclui a party
com cabecinhas chibi de adesivo, migração `0004_party_cabecinhas_chibi`
e o Mural só com as 34 secundárias). Dados da campanha, banco
(`app.db`), builds (`dist/`) e artes pessoais NÃO vão no pacote. Os
binários (imagem do mapa, ícones pixel-art, cabecinhas e ícone) também
não foram copiados: estão listados com tamanhos e SHA256 em
`ASSETS-BINARIOS.txt`; ao instalar, gere/obtenha artes equivalentes nos
mesmos caminhos de `client/src/assets/` antes de compilar.
