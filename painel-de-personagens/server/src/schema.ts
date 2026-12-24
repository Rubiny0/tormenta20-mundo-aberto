import { integer, real, sqliteTable, text } from "drizzle-orm/sqlite-core";

export const characters = sqliteTable("characters", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  nome: text("nome").notNull(),
  papel: text("papel", { enum: ["principal", "aliado"] }).notNull().default("aliado"),
  // Sexo escolhido na criação ("Masculino", "Feminino" ou texto livre do
  // jogador). Personagens antigos ficam com "" (não definido) até o
  // jogador escolher na edição da ficha — nada é apagado nem presumido.
  sexo: text("sexo").notNull().default(""),
  raca: text("raca").notNull().default(""),
  classe: text("classe").notNull().default(""),
  origem: text("origem").notNull().default(""),
  devocao: text("devocao").notNull().default(""),
  caminho: text("caminho").notNull().default(""),
  alinhamento: text("alinhamento").notNull().default(""),
  tamanho: text("tamanho").notNull().default(""),
  nivel: integer("nivel").notNull().default(1),
  // Escolhas de poder pendentes: sobe 1 a cada nível ganho e é consumida
  // quando o jogador escolhe uma habilidade Disponível na árvore. Sem
  // escolha pendente, cumprir os requisitos NÃO dá a habilidade.
  escolhasPoderPendentes: integer("escolhas_poder_pendentes").notNull().default(0),
  xp: integer("xp").notNull().default(0),
  xpProximoNivel: integer("xp_proximo_nivel"),
  pvAtual: integer("pv_atual").notNull().default(0),
  pvMax: integer("pv_max").notNull().default(0),
  pmAtual: integer("pm_atual").notNull().default(0),
  pmMax: integer("pm_max").notNull().default(0),
  defesa: integer("defesa").notNull().default(10),
  deslocamento: text("deslocamento").notNull().default("9 m"),
  iniciativa: integer("iniciativa").notNull().default(0),
  fortitude: integer("fortitude").notNull().default(0),
  reflexos: integer("reflexos").notNull().default(0),
  vontade: integer("vontade").notNull().default(0),
  condicoes: text("condicoes").notNull().default(""),
  dinheiroTO: real("dinheiro_to").notNull().default(0),
  forca: integer("forca").notNull().default(0),
  destreza: integer("destreza").notNull().default(0),
  constituicao: integer("constituicao").notNull().default(0),
  inteligencia: integer("inteligencia").notNull().default(0),
  sabedoria: integer("sabedoria").notNull().default(0),
  carisma: integer("carisma").notNull().default(0),
  aparencia: text("aparencia").notNull().default(""),
  personalidade: text("personalidade").notNull().default(""),
  vinculo: text("vinculo").notNull().default(""),
  objetivo: text("objetivo").notNull().default(""),
  historia: text("historia").notNull().default(""),
  retratoBlobKey: text("retrato_blob_key"),
  retratoOrigem: text("retrato_origem", { enum: ["", "enviado", "gerado"] }).notNull().default(""),
  // Folha de sprite animado chibi (token do Campo de Batalha): grade 4x5
  // com fundo transparente — parado, andando, ataque, golpeado e caído.
  spriteBlobKey: text("sprite_blob_key"),
  spriteOrigem: text("sprite_origem", { enum: ["", "enviado", "gerado"] }).notNull().default(""),
  // Arte obrigatória da criação: nasce pendente até retrato/foto E sprite
  // serem definidos. O painel mostra o aviso enquanto estiver pendente;
  // foto enviada pelo jogador tem prioridade no retrato.
  artePendente: integer("arte_pendente").notNull().default(1),
  // Sprite desatualizado: trocar a foto/retrato de quem já tinha retrato
  // marca 1 (e arte_pendente=1) — o sprite antigo não segue a foto nova.
  // Só um definirSprite novo, fiel à foto atual, limpa para 0.
  spritePendente: integer("sprite_pendente").notNull().default(0),
  // Arte vitruviana personalizada do inventário: o próprio personagem
  // imitando O Homem Vitruviano, SEMINU apenas com panos de tecido
  // cobrindo as partes íntimas (faixa no quadril e, nas femininas,
  // faixa cobrindo os seios), resto do corpo visível, no círculo e
  // quadrado, fiel ao retrato atual — gerada automaticamente assim
  // que o personagem é salvo/criado —
  // cada personagem tem a sua no lugar do boneco genérico. Nasce
  // pendente (1) até ser definida; trocar a foto ou pedir nova arte
  // marca pendente de novo, mantendo a arte atual visível.
  vitruvianoBlobKey: text("vitruviano_blob_key"),
  vitruvianoPendente: integer("vitruviano_pendente").notNull().default(1),
  // Mosaico: legado do padrão antigo (100% nu com mosaico de reserva).
  // 1 = arte antiga em que a tela do inventário ainda aplica o efeito
  // de mosaico pequeno sobre a área íntima. Arte nova é seminua com
  // panos cobrindo as partes e sempre salva com 0 (sem mosaico).
  vitruvianoMosaico: integer("vitruviano_mosaico").notNull().default(0),
  // Geração vigente da arte vitruviana: cada pedido explícito de gerar
  // de novo ("cancela a que você está fazendo e começa uma nova") sobe
  // este número e dispara uma tarefa fresca; a tarefa da geração
  // anterior, se ainda estiver rodando, tem o salvamento recusado
  // (definirVitruviano com `geracao` antiga) e não sobrescreve a nova.
  vitruvianoGeracao: integer("vitruviano_geracao").notNull().default(0),
  // Nova arte pedida pelo jogador no ícone de gerar outra arte (não apaga
  // nada: a arte atual fica visível até a nova ser definida).
  // 0 = nenhum pedido; 1 = retrato novo + sprite novo pedidos;
  // 2 = retrato novo já definido, falta o sprite seguindo a foto nova.
  // Definir retrato novo leva 1→2; definir sprite novo leva 2→0.
  novaArtePedida: integer("nova_arte_pedida").notNull().default(0),
  sortOrder: integer("sort_order").notNull().default(0),
  // Quadro amarelo de novidade (pedido do jogador): nasce 1 quando o
  // personagem ganha algo novo e volta a 0 assim que ele vê na tela.
  novo: integer("novo").notNull().default(1),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date()),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date()),
});

export const skills = sqliteTable("skills", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  characterId: integer("character_id").notNull(),
  nome: text("nome").notNull(),
  atributo: text("atributo").notNull().default(""),
  bonus: integer("bonus").notNull().default(0),
  treinada: integer("treinada").notNull().default(1),
  sortOrder: integer("sort_order").notNull().default(0),
  // Quadro amarelo de novidade (pedido do jogador): nasce 1 quando o
  // personagem ganha algo novo e volta a 0 assim que ele vê na tela.
  novo: integer("novo").notNull().default(1),
});

export const items = sqliteTable("items", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  characterId: integer("character_id").notNull(),
  nome: text("nome").notNull(),
  categoria: text("categoria", {
    enum: ["arma", "armadura", "escudo", "consumivel", "equipamento", "item", "tesouro"],
  }).notNull().default("item"),
  quantidade: integer("quantidade").notNull().default(1),
  peso: real("peso").notNull().default(0),
  valorTO: real("valor_to").notNull().default(0),
  equipado: integer("equipado").notNull().default(0),
  dano: text("dano").notNull().default(""),
  critico: text("critico").notNull().default(""),
  alcance: text("alcance").notNull().default(""),
  descricao: text("descricao").notNull().default(""),
  sortOrder: integer("sort_order").notNull().default(0),
  // Quadro amarelo de novidade (pedido do jogador): nasce 1 quando o
  // personagem ganha algo novo e volta a 0 assim que ele vê na tela.
  novo: integer("novo").notNull().default(1),
});

export const abilities = sqliteTable("abilities", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  characterId: integer("character_id").notNull(),
  nome: text("nome").notNull(),
  tipo: text("tipo", { enum: ["classe", "geral", "raca", "origem", "devocao", "outro"] })
    .notNull().default("classe"),
  descricao: text("descricao").notNull().default(""),
  custoPM: integer("custo_pm"),
  status: text("status", { enum: ["desbloqueada", "disponivel", "bloqueada"] })
    .notNull().default("disponivel"),
  preRequisitos: text("pre_requisitos").notNull().default(""),
  // Cut-in da habilidade (composição dinâmica tipo Grand Chase/Elsword
  // desenhada no estilo Record of Lodoss War, o personagem lançando a
  // habilidade), exibido na parte das Habilidades. Sem arte,
  // habilidade desbloqueada mostra cut-in gerando automaticamente.
  cutinBlobKey: text("cutin_blob_key"),
  // Cut-in desatualizado: trocar a foto/retrato (ou pedir nova arte)
  // marca 1 — a arte atual fica visível até o cut-in novo, seguindo a
  // foto nova, ser definido com definirCutIn (que limpa para 0).
  cutinPendente: integer("cutin_pendente").notNull().default(0),
  parentId: integer("parent_id"),
  sortOrder: integer("sort_order").notNull().default(0),
  // Quadro amarelo de novidade (pedido do jogador): nasce 1 quando o
  // personagem ganha algo novo e volta a 0 assim que ele vê na tela.
  novo: integer("novo").notNull().default(1),
});

export const spells = sqliteTable("spells", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  characterId: integer("character_id").notNull(),
  nome: text("nome").notNull(),
  circulo: integer("circulo").notNull().default(1),
  escola: text("escola").notNull().default(""),
  custoPM: integer("custo_pm").notNull().default(1),
  descricao: text("descricao").notNull().default(""),
  // Cut-in da magia conhecida, mesmo padrão do cut-in de habilidade.
  cutinBlobKey: text("cutin_blob_key"),
  cutinPendente: integer("cutin_pendente").notNull().default(0),
  sortOrder: integer("sort_order").notNull().default(0),
  // Quadro amarelo de novidade (pedido do jogador): nasce 1 quando o
  // personagem ganha algo novo e volta a 0 assim que ele vê na tela.
  novo: integer("novo").notNull().default(1),
});

// Efeitos ativos na ficha: condições, buffs, debuffs, doenças, venenos e
// ambiente/exploração (catálogo em efeitos-catalogo.ts, dos PDFs do
// jogador). `catalogo_id` vazio = efeito personalizado do mestre/jogador.
// Modificadores ficam em JSON ({"defesa":5,"ataque":1}) já com a
// intensidade aplicada; a tela soma seguindo a regra de não acumular
// condições com os mesmos efeitos. O campo texto `characters.condicoes`
// continua sincronizado com as condições ativas para o resto do painel
// (cartões do grupo, Campo de Batalha) enxergar o mesmo estado.
export const characterEffects = sqliteTable("character_effects", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  characterId: integer("character_id").notNull(),
  catalogoId: text("catalogo_id").notNull().default(""),
  nome: text("nome").notNull(),
  categoria: text("categoria", {
    enum: ["condicao", "buff", "debuff", "doenca", "veneno", "ambiente"],
  }).notNull().default("buff"),
  fonte: text("fonte").notNull().default(""),
  descricao: text("descricao").notNull().default(""),
  modificadores: text("modificadores").notNull().default("{}"),
  duracaoTipo: text("duracao_tipo", {
    enum: ["rodadas", "cena", "sustentada", "minutos", "horas", "dias", "permanente", "descanso"],
  }).notNull().default("cena"),
  duracaoRestante: integer("duracao_restante"),
  duracaoTotal: integer("duracao_total"),
  pvTemporarios: integer("pv_temporarios").notNull().default(0),
  danoRecorrente: text("dano_recorrente").notNull().default(""),
  encerramento: text("encerramento").notNull().default(""),
  notas: text("notas").notNull().default(""),
  sortOrder: integer("sort_order").notNull().default(0),
  // Quadro amarelo de novidade (pedido do jogador): nasce 1 quando o
  // personagem ganha algo novo e volta a 0 assim que ele vê na tela.
  novo: integer("novo").notNull().default(1),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date()),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date()),
});

export const achievements = sqliteTable("achievements", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  characterId: integer("character_id").notNull(),
  data: text("data").notNull().default(""),
  titulo: text("titulo").notNull(),
  descricao: text("descricao").notNull().default(""),
  categoria: text("categoria", {
    enum: ["missao", "criatura", "nivel", "item", "reputacao", "outro"],
  }).notNull().default("outro"),
  // Quadro amarelo de novidade (pedido do jogador): nasce 1 quando o
  // personagem ganha algo novo e volta a 0 assim que ele vê na tela.
  novo: integer("novo").notNull().default(1),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date()),
  // Arte da conquista gerada pelo mestre no estilo Record of Lodoss War
  // (pedido do jogador, igual a arte das missoes do Diario). Sem imagem,
  // a tela aproveita a arte da missao/criatura/NPC citado ou deriva uma.
  imagemBlobKey: text("imagem_blob_key"),
});

export const wishlistItems = sqliteTable("wishlist_items", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  characterId: integer("character_id").notNull(),
  nome: text("nome").notNull(),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date()),
});

export const itemMovements = sqliteTable("item_movements", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  characterId: integer("character_id").notNull(),
  tipo: text("tipo", { enum: ["compra", "venda", "descarte"] }).notNull(),
  itemNome: text("item_nome").notNull(),
  quantidade: integer("quantidade").notNull().default(1),
  valorTO: real("valor_to").notNull().default(0),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date()),
});

// Diário da Campanha: histórico do grupo (não de um personagem só) —
// bestiário de criaturas encontradas, missões, batalhas e NPCs. Somente
// leitura na tela; o mestre registra pelas ações. Imagem gerada enviada
// pelo mestre fica em blob; sem imagem, a tela deriva arte condizente.
export const diaryCreatures = sqliteTable("diary_creatures", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  nome: text("nome").notNull(),
  tipo: text("tipo").notNull().default(""),
  nd: text("nd").notNull().default(""),
  local: text("local").notNull().default(""),
  dataCampanha: text("data_campanha").notNull().default(""),
  enfrentadas: integer("enfrentadas").notNull().default(1),
  derrotadas: integer("derrotadas").notNull().default(0),
  notas: text("notas").notNull().default(""),
  imagemBlobKey: text("imagem_blob_key"),
  teste: integer("teste").notNull().default(0),
  sortOrder: integer("sort_order").notNull().default(0),
  // Quadro amarelo de novidade (pedido do jogador): nasce 1 quando o
  // personagem ganha algo novo e volta a 0 assim que ele vê na tela.
  novo: integer("novo").notNull().default(1),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date()),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date()),
});

export const diaryMissions = sqliteTable("diary_missions", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  titulo: text("titulo").notNull(),
  status: text("status", { enum: ["completa", "em_andamento", "falhada"] }).notNull().default("em_andamento"),
  contratante: text("contratante").notNull().default(""),
  lugar: text("lugar").notNull().default(""),
  recompensa: text("recompensa").notNull().default(""),
  dataCampanha: text("data_campanha").notNull().default(""),
  resumo: text("resumo").notNull().default(""),
  momento: text("momento").notNull().default(""),
  imagemBlobKey: text("imagem_blob_key"),
  teste: integer("teste").notNull().default(0),
  sortOrder: integer("sort_order").notNull().default(0),
  // Quadro amarelo de novidade (pedido do jogador): nasce 1 quando o
  // personagem ganha algo novo e volta a 0 assim que ele vê na tela.
  novo: integer("novo").notNull().default(1),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date()),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date()),
});

export const diaryBattles = sqliteTable("diary_battles", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  nome: text("nome").notNull(),
  cenario: text("cenario").notNull().default(""),
  participantes: text("participantes").notNull().default(""),
  resultado: text("resultado", { enum: ["vitoria", "derrota", "fuga", "em_andamento", "interrompida"] })
    .notNull().default("em_andamento"),
  rodadas: integer("rodadas"),
  xp: text("xp").notNull().default(""),
  loot: text("loot").notNull().default(""),
  dataCampanha: text("data_campanha").notNull().default(""),
  resumo: text("resumo").notNull().default(""),
  imagemBlobKey: text("imagem_blob_key"),
  teste: integer("teste").notNull().default(0),
  sortOrder: integer("sort_order").notNull().default(0),
  // Quadro amarelo de novidade (pedido do jogador): nasce 1 quando o
  // personagem ganha algo novo e volta a 0 assim que ele vê na tela.
  novo: integer("novo").notNull().default(1),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date()),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date()),
});

export const diaryNpcs = sqliteTable("diary_npcs", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  nome: text("nome").notNull(),
  quemE: text("quem_e").notNull().default(""),
  onde: text("onde").notNull().default(""),
  relacao: text("relacao").notNull().default(""),
  ultimaVezVisto: text("ultima_vez_visto").notNull().default(""),
  notas: text("notas").notNull().default(""),
  imagemBlobKey: text("imagem_blob_key"),
  teste: integer("teste").notNull().default(0),
  sortOrder: integer("sort_order").notNull().default(0),
  // Quadro amarelo de novidade (pedido do jogador): nasce 1 quando o
  // personagem ganha algo novo e volta a 0 assim que ele vê na tela.
  novo: integer("novo").notNull().default(1),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date()),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date()),
});

// Loja imersiva (pedido do jogador): nada de comprar pela Wiki — a Wiki
// de Itens é só consulta. Comprar/vender só acontece na aba Loja, que
// fica bloqueada por padrão e só desbloqueia na presença de mercador,
// loja, feira, ferreiro, alquimista etc. na cena: o mestre abre a loja
// (abrirLoja) com nome do mercador/local, tipo e tamanho do lugar, e
// fecha (fecharLoja) quando o grupo sai — sem mercador presente,
// nenhuma compra é possível e o estoque nem aparece na tela. Só existe
// uma loja aberta por vez (a presença atual da cena).
export const shopSessions = sqliteTable("shop_sessions", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  // Nome do mercador ou da loja ("Ferreiro Bram", "Feira de Valkaria").
  nome: text("nome").notNull(),
  tipo: text("tipo", {
    enum: ["geral", "ferreiro", "alquimista", "feira", "mercado", "magica", "templo", "contrabandista", "viajante"],
  }).notNull().default("geral"),
  local: text("local").notNull().default(""),
  // Tamanho do lugar: manda na quantidade/variedade/raridade do estoque.
  tamanho: text("tamanho", { enum: ["aldeia", "vila", "cidade", "metropole"] })
    .notNull().default("vila"),
  descricao: text("descricao").notNull().default(""),
  // O mercador compra itens do grupo? E por quanto do valor registrado.
  aceitaVenda: integer("aceita_venda").notNull().default(1),
  recompraPercentual: integer("recompra_percentual").notNull().default(50),
  aberta: integer("aberta").notNull().default(1),
  // Arte do vendedor e da sua loja (pedido do jogador): gerada
  // automaticamente ao abrir a loja, no estilo Record of Lodoss War,
  // condizente com nome, tipo, local e tamanho — exibida no topo da
  // aba Loja, com os itens do estoque abaixo. Uma por sessão/mercador:
  // loja nova gera arte nova. Nasce pendente (1) até ser definida; se a
  // geração falhar, a loja funciona normalmente sem a arte.
  arteBlobKey: text("arte_blob_key"),
  artePendente: integer("arte_pendente").notNull().default(1),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date()),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date()),
});

// Estoque PRÓPRIO de cada mercador/loja: o jogador não sabe de antemão
// o que vai ter — gerado na abertura conforme tipo de loja, local,
// tamanho do lugar e raridade (nem todo item da Wiki aparece), com
// preço em TO próprio (pode variar do preço de tabela) e quantidade
// limitada: esgota ao comprar e muda entre visitas/mercadores. O
// mestre pode montar/ajustar o estoque na mão (estoque próprio,
// item raro da história, pechincha que muda o preço).
export const shopStock = sqliteTable("shop_stock", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  sessionId: integer("session_id").notNull(),
  nome: text("nome").notNull(),
  categoria: text("categoria", {
    enum: ["arma", "armadura", "escudo", "consumivel", "equipamento", "item", "tesouro"],
  }).notNull().default("item"),
  grupo: text("grupo").notNull().default(""),
  raridade: text("raridade", { enum: ["comum", "incomum", "raro", "muito_raro"] })
    .notNull().default("comum"),
  quantidade: integer("quantidade").notNull().default(1),
  // Preço que ESTE mercador cobra (TO); valorTo é o valor de tabela que
  // o item leva para o inventário (base da recompra futura).
  precoTO: real("preco_to").notNull().default(0),
  valorTO: real("valor_to").notNull().default(0),
  peso: real("peso").notNull().default(0),
  dano: text("dano").notNull().default(""),
  critico: text("critico").notNull().default(""),
  alcance: text("alcance").notNull().default(""),
  descricao: text("descricao").notNull().default(""),
  sortOrder: integer("sort_order").notNull().default(0),
  novo: integer("novo").notNull().default(1),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date()),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date()),
});
