# Instalar o Mapa Interativo de Arton no Muse

Código-fonte limpo do **Mapa Interativo de Arton**. Nasce **vazio**: sem
personagem, posição, alfinetes, lugares descobertos, notas, PDF, senha ou
token de ninguém.

Não há importar ZIP com um clique: peça ao seu Muse para criar o espaço a
partir desta pasta, aplicando as definições abaixo mesmo se o código for
de versão anterior. Não rode `npm install` fora do Muse (SDK interno).

## Passo a passo (esforço mínimo)
1. Baixe o repositório (**Code → Download ZIP**).
2. Chat novo no Muse, anexe o ZIP e cole `1-PROMPT-COMPLETO.txt` inteiro
   (já manda montar os três). Só o mapa: cole o pedido abaixo.
3. Confira vazio; o mestre define personagem/party/posição ao começar.

### Pedido pronto para colar no Muse
```text
Crie um espaço web TypeScript chamado "Mapa Interativo de Arton" (slug
mapa-interativo-de-arton, ícone 🗺) a partir
da pasta mapa-de-arton anexada, banco novo e vazio (migrações na ordem,
nunca importe app.db), otimizado para desktop (até ~1440px, painel
lateral fixo, Lugares/Missões em 2 colunas, Mural em 3 em telas largas,
zoom por rolagem/duplo clique/teclado +/−/0/setas) e celular (abas fixas
legíveis, toque maior, fichas em folha inferior). Mantenha ações do
pacote (getState, setCharacter, setPosition, setMark, clearMark, addPin,
updatePin, deletePin, addCustomPlace, deleteCustomPlace) e acrescente as
de party (addPartyMember, updatePartyMember, deletePartyMember,
setPartyHead, montarPartyDoPainel) se faltarem. Cumpra TODAS as
definições do 1-PROMPT-COMPLETO.txt, em especial:
- Arrastar 1:1 desde o primeiro movimento do dedo, pinça com zoom
  centrado nos dedos/botões centrados, sem fundo fantasma, sem a página
  rolar nem dar zoom junto, sem flicker no touch (transforms diretos,
  sem redesenhar o mapa a cada movimento); toque em marcador abre a
  ficha e arrastar não abre sem querer; marcações
  GPS que agrupam de longe, separam com zoom, leque com linha-guia,
  rótulos sem colisão; 64 lugares clicáveis com ficha; posição, névoa de
  guerra opcional, alfinetes missão/aliado/inimigo/objetivo/perigo, rotas
  com distância/dias; abas Mapa/Lugares/Mural/Missões/Rota/Prompt (Prompt
  com o 1-PROMPT-COMPLETO.txt atual para copiar).
- MURAL com 62 cartazes SECUNDÁRIOS e filtro de origem: 34 Aventuras
  Adaptadas + 6 Aventuras Breves oficiais gratuitas + A Voz das Marés
  (Kit Introdutório) + Barganhas Profanas (homebrew 5–7, Ahlen) + 20
  Duelo de Dragões (Revista Tormenta20 01–20, em sequência), sem
  antagonista oculto/reviravolta no cartaz. Só Aventuras (principais
  espontâneas) NUNCA em cartaz — remover qualquer cartaz delas.
- CAMPANHA PRINCIPAL em destaque fora do Mural: O Covil da Serpente,
  lugar Covil da Divina Serpente sobre o nome impresso no mapa
  (montanha escura no coração de Galrasia), pino pulsante, ficha com
  as seis origens contraditórias e três ganchos, alfinete de missão
  principal ao ativar; verdade descoberta jogando, sem spoiler.
- ÍCONE DO JOGADOR = CABECINHA CHIBI DE ADESIVO (exceção de estilo do
  mapa; nada de Record of Lodoss War nem estrela aqui): só a cabeça,
  olhos enormes brilhantes, bochechas rosadas, contorno escuro grosso,
  borda branca recortada, fiel ao retrato do painel. Party inteira cada
  um com a sua, principal no centro com aro dourado, companheiros ao
  redor, sempre visíveis mesmo de longe — marcador, cabeçalho, barra
  Party, legenda, botão Posição, listas e "Estou aqui". Barra Party para
  adicionar/remover/trocar arte; estilos genéricos prontos também em
  adesivo chibi; arte própria substitui. Ao montar a party no painel, o
  mestre monta a mesma party no mapa sozinho; a cabecinha é gerada
  AUTOMATICAMENTE ao salvar o personagem no painel (só a cabecinha no
  mapa existente, nunca gerar o mapa), party sincroniza sozinha e
  personagem removido sai sem resíduo; se a foto/retrato de alguém
  trocar, a cabecinha dele segue a foto nova.
Compile, audite desktop e celular e entregue vazio e pronto.
```

## Direitos
Projeto de fã, sem afiliação com a Jambô Editora; sem PDFs. Confira
direitos da imagem do mapa/assets antes de republicar; troque
`client/src/assets/mapa-arton.jpg` por imagem própria se precisar.
