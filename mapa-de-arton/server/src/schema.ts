import { integer, real, sqliteTable, text } from "drizzle-orm/sqlite-core";

export const playerState = sqliteTable("player_state", {
  id: integer("id").primaryKey(),
  characterName: text("character_name").notNull().default(""),
  currentPlaceId: text("current_place_id"),
  posX: real("pos_x"),
  posY: real("pos_y"),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date()),
});

export const placeMarks = sqliteTable("place_marks", {
  placeId: text("place_id").primaryKey(),
  status: text("status", { enum: ["known", "visited"] }).notNull().default("known"),
  note: text("note").notNull().default(""),
  danger: text("danger").notNull().default(""),
  services: text("services").notNull().default(""),
  rumor: text("rumor").notNull().default(""),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date()),
});

export const pins = sqliteTable("pins", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  title: text("title").notNull(),
  kind: text("kind", { enum: ["missao", "aliado", "inimigo", "objetivo", "perigo"] }).notNull().default("missao"),
  placeId: text("place_id"),
  x: real("x").notNull(),
  y: real("y").notNull(),
  status: text("status", { enum: ["ativa", "concluida", "falhou"] }).notNull().default("ativa"),
  note: text("note").notNull().default(""),
  boardMissionId: text("board_mission_id"),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date()),
});

// Party do jogador: o principal (is_main=1, nome espelhado em
// player_state.character_name) e os companheiros. Cada um tem sua
// cabecinha chibi no marcador de posição — estilo pronto (head_style)
// ou arte enviada pelo jogador (head_blob_key, recortada em círculo).
export const partyMembers = sqliteTable("party_members", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  name: text("name").notNull(),
  headStyle: text("head_style").notNull().default("guerreiro"),
  headBlobKey: text("head_blob_key"),
  isMain: integer("is_main").notNull().default(0),
  sortOrder: integer("sort_order").notNull().default(0),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date()),
});

export const customPlaces = sqliteTable("custom_places", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  name: text("name").notNull(),
  kind: text("kind").notNull().default("aldeia"),
  x: real("x").notNull(),
  y: real("y").notNull(),
  description: text("description").notNull().default(""),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date()),
});
