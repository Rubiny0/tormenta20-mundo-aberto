import { integer, real, sqliteTable, text } from "drizzle-orm/sqlite-core";

export const characters = sqliteTable("characters", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  nome: text("nome").notNull(),
  papel: text("papel", { enum: ["principal", "aliado"] }).notNull().default("aliado"),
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
  sortOrder: integer("sort_order").notNull().default(0),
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
  parentId: integer("parent_id"),
  sortOrder: integer("sort_order").notNull().default(0),
});

export const spells = sqliteTable("spells", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  characterId: integer("character_id").notNull(),
  nome: text("nome").notNull(),
  circulo: integer("circulo").notNull().default(1),
  escola: text("escola").notNull().default(""),
  custoPM: integer("custo_pm").notNull().default(1),
  descricao: text("descricao").notNull().default(""),
  sortOrder: integer("sort_order").notNull().default(0),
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
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date()),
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
  tipo: text("tipo", { enum: ["venda", "descarte"] }).notNull(),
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
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date()),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date()),
});
