CREATE TABLE shop_sessions (
  id integer PRIMARY KEY AUTOINCREMENT NOT NULL,
  nome text NOT NULL,
  tipo text NOT NULL DEFAULT 'geral',
  local text NOT NULL DEFAULT '',
  tamanho text NOT NULL DEFAULT 'vila',
  descricao text NOT NULL DEFAULT '',
  aceita_venda integer NOT NULL DEFAULT 1,
  recompra_percentual integer NOT NULL DEFAULT 50,
  aberta integer NOT NULL DEFAULT 1,
  created_at integer NOT NULL,
  updated_at integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE shop_stock (
  id integer PRIMARY KEY AUTOINCREMENT NOT NULL,
  session_id integer NOT NULL,
  nome text NOT NULL,
  categoria text NOT NULL DEFAULT 'item',
  grupo text NOT NULL DEFAULT '',
  raridade text NOT NULL DEFAULT 'comum',
  quantidade integer NOT NULL DEFAULT 1,
  preco_to real NOT NULL DEFAULT 0,
  valor_to real NOT NULL DEFAULT 0,
  peso real NOT NULL DEFAULT 0,
  dano text NOT NULL DEFAULT '',
  critico text NOT NULL DEFAULT '',
  alcance text NOT NULL DEFAULT '',
  descricao text NOT NULL DEFAULT '',
  sort_order integer NOT NULL DEFAULT 0,
  novo integer NOT NULL DEFAULT 1,
  created_at integer NOT NULL,
  updated_at integer NOT NULL
);
