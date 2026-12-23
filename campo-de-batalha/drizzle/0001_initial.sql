CREATE TABLE batalha (
  id INTEGER PRIMARY KEY,
  estado TEXT NOT NULL,
  encontro TEXT NOT NULL,
  versao INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);
--> statement-breakpoint
CREATE TABLE battle_history (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  scene TEXT NOT NULL DEFAULT '',
  scenario TEXT NOT NULL DEFAULT '',
  result TEXT NOT NULL DEFAULT '',
  rounds INTEGER NOT NULL DEFAULT 0,
  log_json TEXT NOT NULL DEFAULT '[]',
  created_at INTEGER NOT NULL
);
