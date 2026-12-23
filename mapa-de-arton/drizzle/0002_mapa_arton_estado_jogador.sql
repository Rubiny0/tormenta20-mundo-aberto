DROP TABLE IF EXISTS entries;
--> statement-breakpoint
DROP TABLE IF EXISTS entry_details;
--> statement-breakpoint
CREATE TABLE player_state (
  id INTEGER PRIMARY KEY,
  character_name TEXT NOT NULL DEFAULT '',
  current_place_id TEXT,
  pos_x REAL,
  pos_y REAL,
  updated_at INTEGER NOT NULL
);
--> statement-breakpoint
CREATE TABLE place_marks (
  place_id TEXT PRIMARY KEY,
  status TEXT NOT NULL DEFAULT 'known',
  note TEXT NOT NULL DEFAULT '',
  danger TEXT NOT NULL DEFAULT '',
  services TEXT NOT NULL DEFAULT '',
  rumor TEXT NOT NULL DEFAULT '',
  updated_at INTEGER NOT NULL
);
--> statement-breakpoint
CREATE TABLE pins (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  title TEXT NOT NULL,
  kind TEXT NOT NULL DEFAULT 'missao',
  place_id TEXT,
  x REAL NOT NULL,
  y REAL NOT NULL,
  status TEXT NOT NULL DEFAULT 'ativa',
  note TEXT NOT NULL DEFAULT '',
  created_at INTEGER NOT NULL
);
--> statement-breakpoint
CREATE TABLE custom_places (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  kind TEXT NOT NULL DEFAULT 'aldeia',
  x REAL NOT NULL,
  y REAL NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  created_at INTEGER NOT NULL
);
