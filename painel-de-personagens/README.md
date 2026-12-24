# Painel de Personagens — Mundo Aberto (Tormenta 20)

Painel interativo de fichas de personagem de **Tormenta 20** para campanha em
mundo aberto no Muse: personagem principal e aliados, com status, atributos,
perícias, história, inventário, árvore de habilidades, magias, efeitos e
Diário da Campanha. Esta é a versão atual, do jeito que está rodando — não é
um rascunho nem uma versão antiga com instruções para aplicar depois.

## O que tem dentro

- **Criação conforme o livro** (Livro Básico T20 Jogo do Ano, Cap. 1):
  raça, classe, origem, devoção, caminho, alinhamento, tamanho e **sexo**
  (Masculino, Feminino ou texto livre), atributos/perícias dentro das regras
  (nada infinito), equipamento inicial e validação no servidor.
- **Botão 🎲 Randomizar personagem**: sorteia um personagem completo e válido
  usando só os catálogos embutidos; nada é salvo ao randomizar, dá pra
  sortear de novo e todos os campos continuam editáveis.
- **Artes automáticas no estilo Record of Lodoss War** (OVA clássico de 1990,
  design de Yutaka Izubuchi): ao salvar o personagem, retrato, sprite chibi
  (folha 4×5: parado, andando, ataque, golpeado, caído ajoelhado apoiado na
  arma — sem costas/perfil/vista de cima e sem deitado), cut-ins de
  habilidades/magias (composição dinâmica tipo Grand Chase/Elsword desenhada
  nesse estilo, em exibição na parte das Habilidades) e a arte vitruviana do
  inventário começam a ser gerados sozinhos em segundo plano, sem precisar
  pedir no chat. Foto enviada pelo jogador tem prioridade no retrato.
- **Trocar a foto atualiza tudo**: sprite, cut-ins e arte vitruviana seguem a
  foto nova automaticamente. O ícone de arte vira **"Gerar outra arte"**:
  gera retrato novo seguindo descrição, aparência, sexo, raça/classe e itens
  equipados (arma/armadura visíveis) + sprite novo seguindo a foto nova, sem
  apagar a arte atual até a nova entrar. Há também o botão discreto
  "Cancelar e gerar artes de novo" na ficha.
- **Inventário com arte vitruviana personalizada**: cada personagem imitando
  O Homem Vitruviano (personagem **seminu, apenas com panos de tecido
  cobrindo as partes íntimas** — faixa no quadril e, nas femininas, faixa
  cobrindo os seios — resto do corpo visível, no círculo e quadrado, fiel ao
  retrato). Essa imagem é gerada **automaticamente assim que o personagem é
  salvo/criado** (na tela ou pelo mestre no chat), junto de retrato, sprite e
  cut-ins, sem precisar pedir no chat; trocar a foto ou pedir outra arte
  refaz seguindo a foto nova. Slots de equipamento sobre a arte são
  transparentes.
- **Efeitos espontâneos + Wiki de Efeitos** (dos PDFs do jogador): condições
  do Livro Básico (pp. 394–395), magias de suporte/debuff, Fúria/Inspiração/
  Marca da Presa, venenos e pratos especiais, clima/terrenos, doenças,
  cobertura/camuflagem/flanco/posição elevada — com modificadores somados na
  ficha, duração (rodadas/cena/descanso…) e PV temporários, funcionando em
  combate e fora dele. O jogador **não ativa, remove nem avança** efeito
  nenhum pela tela (o servidor recusa chamada vinda da página): efeitos
  acontecem espontaneamente no jogo, o mestre registra pelas ações dele, e o
  que estiver ativo aparece no **Status** (chips, duração, modificadores,
  somente leitura). O catálogo completo — condições, buffs, debuffs,
  doenças, venenos e ambiente/perigos, com busca e descrições — fica na
  **Wiki de Efeitos**, somente para consultar. Os efeitos são **linkados às
  fontes que os aplicam**: cada efeito mostra quais habilidades, armas/itens
  (fogo alquímico/óleo/flecha de fogo → em chamas, venenos de arma, rede…),
  magias (buffs/debuffs e condições), armadilhas e situações/ambiente podem
  aplicá-lo, com gatilho, teste de resistência/CD e duração; e cada
  habilidade, arma/item e magia na ficha mostra os efeitos que pode aplicar
  ("pode aplicar"), tocando navega entre eles (filtro "quem aplica" na Wiki).
  Aplicação continua só espontânea, pelo jogo/o mestre — vínculo é consulta,
  não botão de ativar.
- **Árvore de habilidades com trava de escolha pendente**: subir de nível dá
  escolha de poder; cumprir requisitos sozinho não desbloqueia nada.
- **Quadros amarelos só de novidade**: aparecem quando o personagem ganha
  algo novo (item, habilidade, conquista, NPC etc.), uma vez, e somem assim
  que o jogador vê o que tem de novo (contador no menu de seções e nas abas
  do Diário). A aba com novidade pisca/brilha em dourado até abrir e ver —
  todas, menos Status e História, que nunca brilham por novidade.
- **Loja imersiva**: nada se compra pela Wiki de Itens (só consulta) nem se
  vende pelo inventário. A aba Loja nasce bloqueada com cadeado e só
  desbloqueia na presença de mercador/loja/feira/ferreiro/alquimista na
  cena (o mestre abre com nome/tipo/local/tamanho e fecha ao sair), com
  estoque próprio e desconhecido de antemão — sorteado por tipo, tamanho e
  raridade, preços em TO, quantidades limitadas que esgotam e mudam entre
  visitas. Comprar debita TO, entrega no inventário e baixa o estoque;
  vender, só para o mercador presente. Enquanto aberta, a aba brilha em
  dourado com selo "Aberta"; a arte do vendedor e da loja é gerada
  automaticamente em Record of Lodoss War em banner no topo (toque expande
  em tela cheia), com os itens abaixo e detalhes completos ao clicar.
- **Diário da Campanha**: bestiário de criaturas, missões, batalhas e NPCs,
  com artes de conquistas e missões geradas no estilo Record of Lodoss War.
- **Wiki de Itens**, **Wiki de Efeitos** e catálogos de regras/itens embutidos
  (`client/src/dados/catalogo-regras.json`, `catalogo-itens.json`), com
  comparação de itens e **lista de desejos** para a build (consulta e
  planejamento apenas — compra e venda só na Loja, com mercador presente).
- **Sprite no perfil** em quadro grande sem distorção; tocar abre a folha
  completa em tela cheia com zoom e legenda das 5 linhas.

## Estrutura

```
client/src/   App.tsx (tela), diario.tsx, efeitos.tsx, retrato.tsx,
              sprite.tsx, randomizar.ts, novidades.tsx, catálogos e ícones
server/src/   actions.ts (58 ações do painel), schema.ts (tabelas), loja.ts
              (estoque surpresa do mercador presente),
              criacao-regras.ts (regras de criação compartilhadas),
              efeitos-catalogo.ts (catálogo de efeitos/condições/buffs),
              efeitos-vinculos.ts (efeito ↔ habilidade/arma/magia/armadilha/situação)
drizzle/      migrações 0001–0018 (banco novo nasce vazio, sem personagem)
space.json    metadados do programa no Muse
```

O banco nasce **vazio**: nenhum personagem, item ou dado pessoal vem embutido
no código. Personagens entram pela criação na tela; o mestre registra
conquistas, Diário, efeitos e artes pelas ações do servidor. O `.gitignore`
garante que banco (`app.db`), artes geradas (`blobs/`) e histórico interno
nunca vão para o repositório — só o código do programa.

## Instalação

Veja [INSTALAR.md](INSTALAR.md) — 3 passos, sem esforço.
