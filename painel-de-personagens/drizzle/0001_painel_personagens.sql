-- Painel de Personagens — Mundo Aberto
-- Migração inicial limpa para uma instalação nova: cria somente a estrutura.
-- Nenhum personagem, item, conquista ou registro de diário é inserido.
CREATE TABLE characters (
  id integer PRIMARY KEY AUTOINCREMENT NOT NULL,
  nome text NOT NULL,
  papel text NOT NULL DEFAULT 'aliado',
  raca text NOT NULL DEFAULT '',
  classe text NOT NULL DEFAULT '',
  origem text NOT NULL DEFAULT '',
  devocao text NOT NULL DEFAULT '',
  caminho text NOT NULL DEFAULT '',
  alinhamento text NOT NULL DEFAULT '',
  tamanho text NOT NULL DEFAULT '',
  nivel integer NOT NULL DEFAULT 1,
  escolhas_poder_pendentes integer NOT NULL DEFAULT 0,
  xp integer NOT NULL DEFAULT 0,
  xp_proximo_nivel integer,
  pv_atual integer NOT NULL DEFAULT 0,
  pv_max integer NOT NULL DEFAULT 0,
  pm_atual integer NOT NULL DEFAULT 0,
  pm_max integer NOT NULL DEFAULT 0,
  defesa integer NOT NULL DEFAULT 10,
  deslocamento text NOT NULL DEFAULT '9 m',
  iniciativa integer NOT NULL DEFAULT 0,
  fortitude integer NOT NULL DEFAULT 0,
  reflexos integer NOT NULL DEFAULT 0,
  vontade integer NOT NULL DEFAULT 0,
  condicoes text NOT NULL DEFAULT '',
  dinheiro_to real NOT NULL DEFAULT 0,
  forca integer NOT NULL DEFAULT 0,
  destreza integer NOT NULL DEFAULT 0,
  constituicao integer NOT NULL DEFAULT 0,
  inteligencia integer NOT NULL DEFAULT 0,
  sabedoria integer NOT NULL DEFAULT 0,
  carisma integer NOT NULL DEFAULT 0,
  aparencia text NOT NULL DEFAULT '',
  personalidade text NOT NULL DEFAULT '',
  vinculo text NOT NULL DEFAULT '',
  objetivo text NOT NULL DEFAULT '',
  historia text NOT NULL DEFAULT '',
  retrato_blob_key text,
  retrato_origem text NOT NULL DEFAULT '',
  sprite_blob_key text,
  sprite_origem text NOT NULL DEFAULT '',
  sort_order integer NOT NULL DEFAULT 0,
  created_at integer NOT NULL,
  updated_at integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE skills (
  id integer PRIMARY KEY AUTOINCREMENT NOT NULL,
  character_id integer NOT NULL,
  nome text NOT NULL,
  atributo text NOT NULL DEFAULT '',
  bonus integer NOT NULL DEFAULT 0,
  treinada integer NOT NULL DEFAULT 1,
  sort_order integer NOT NULL DEFAULT 0
);
--> statement-breakpoint
CREATE TABLE items (
  id integer PRIMARY KEY AUTOINCREMENT NOT NULL,
  character_id integer NOT NULL,
  nome text NOT NULL,
  categoria text NOT NULL DEFAULT 'item',
  quantidade integer NOT NULL DEFAULT 1,
  peso real NOT NULL DEFAULT 0,
  valor_to real NOT NULL DEFAULT 0,
  equipado integer NOT NULL DEFAULT 0,
  dano text NOT NULL DEFAULT '',
  critico text NOT NULL DEFAULT '',
  alcance text NOT NULL DEFAULT '',
  descricao text NOT NULL DEFAULT '',
  sort_order integer NOT NULL DEFAULT 0
);
--> statement-breakpoint
CREATE TABLE abilities (
  id integer PRIMARY KEY AUTOINCREMENT NOT NULL,
  character_id integer NOT NULL,
  nome text NOT NULL,
  tipo text NOT NULL DEFAULT 'classe',
  descricao text NOT NULL DEFAULT '',
  custo_pm integer,
  status text NOT NULL DEFAULT 'disponivel',
  pre_requisitos text NOT NULL DEFAULT '',
  parent_id integer,
  sort_order integer NOT NULL DEFAULT 0
);
--> statement-breakpoint
CREATE TABLE spells (
  id integer PRIMARY KEY AUTOINCREMENT NOT NULL,
  character_id integer NOT NULL,
  nome text NOT NULL,
  circulo integer NOT NULL DEFAULT 1,
  escola text NOT NULL DEFAULT '',
  custo_pm integer NOT NULL DEFAULT 1,
  descricao text NOT NULL DEFAULT '',
  sort_order integer NOT NULL DEFAULT 0
);
--> statement-breakpoint
CREATE TABLE achievements (
  id integer PRIMARY KEY AUTOINCREMENT NOT NULL,
  character_id integer NOT NULL,
  data text NOT NULL DEFAULT '',
  titulo text NOT NULL,
  descricao text NOT NULL DEFAULT '',
  categoria text NOT NULL DEFAULT 'outro',
  created_at integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE wishlist_items (
  id integer PRIMARY KEY AUTOINCREMENT NOT NULL,
  character_id integer NOT NULL,
  nome text NOT NULL,
  created_at integer NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX wishlist_items_character_nome_idx ON wishlist_items (character_id, nome);
--> statement-breakpoint
CREATE TABLE item_movements (
  id integer PRIMARY KEY AUTOINCREMENT NOT NULL,
  character_id integer NOT NULL,
  tipo text NOT NULL,
  item_nome text NOT NULL,
  quantidade integer NOT NULL DEFAULT 1,
  valor_to real NOT NULL DEFAULT 0,
  created_at integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE diary_creatures (
  id integer PRIMARY KEY AUTOINCREMENT NOT NULL,
  nome text NOT NULL,
  tipo text NOT NULL DEFAULT '',
  nd text NOT NULL DEFAULT '',
  local text NOT NULL DEFAULT '',
  data_campanha text NOT NULL DEFAULT '',
  enfrentadas integer NOT NULL DEFAULT 1,
  derrotadas integer NOT NULL DEFAULT 0,
  notas text NOT NULL DEFAULT '',
  imagem_blob_key text,
  teste integer NOT NULL DEFAULT 0,
  sort_order integer NOT NULL DEFAULT 0,
  created_at integer NOT NULL,
  updated_at integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE diary_missions (
  id integer PRIMARY KEY AUTOINCREMENT NOT NULL,
  titulo text NOT NULL,
  status text NOT NULL DEFAULT 'em_andamento',
  contratante text NOT NULL DEFAULT '',
  lugar text NOT NULL DEFAULT '',
  recompensa text NOT NULL DEFAULT '',
  data_campanha text NOT NULL DEFAULT '',
  resumo text NOT NULL DEFAULT '',
  momento text NOT NULL DEFAULT '',
  imagem_blob_key text,
  teste integer NOT NULL DEFAULT 0,
  sort_order integer NOT NULL DEFAULT 0,
  created_at integer NOT NULL,
  updated_at integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE diary_battles (
  id integer PRIMARY KEY AUTOINCREMENT NOT NULL,
  nome text NOT NULL,
  cenario text NOT NULL DEFAULT '',
  participantes text NOT NULL DEFAULT '',
  resultado text NOT NULL DEFAULT 'em_andamento',
  rodadas integer,
  xp text NOT NULL DEFAULT '',
  loot text NOT NULL DEFAULT '',
  data_campanha text NOT NULL DEFAULT '',
  resumo text NOT NULL DEFAULT '',
  imagem_blob_key text,
  teste integer NOT NULL DEFAULT 0,
  sort_order integer NOT NULL DEFAULT 0,
  created_at integer NOT NULL,
  updated_at integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE diary_npcs (
  id integer PRIMARY KEY AUTOINCREMENT NOT NULL,
  nome text NOT NULL,
  quem_e text NOT NULL DEFAULT '',
  onde text NOT NULL DEFAULT '',
  relacao text NOT NULL DEFAULT '',
  ultima_vez_visto text NOT NULL DEFAULT '',
  notas text NOT NULL DEFAULT '',
  imagem_blob_key text,
  teste integer NOT NULL DEFAULT 0,
  sort_order integer NOT NULL DEFAULT 0,
  created_at integer NOT NULL,
  updated_at integer NOT NULL
);
