import { integer, sqliteTable, text } from "drizzle-orm/sqlite-core";

// Uma única linha (id = 1): o estado atual da batalha (equivalente ao
// documento `batalha/estado` do HTML original) e o confronto inicial
// (equivalente a `batalha/encontro`), guardado para poder reiniciar.
// Pacote instalável do Campo de Batalha — Mundo Aberto: o banco nasce
// vazio, sem personagem, estado de batalha ou histórico de campanha.
export const batalha = sqliteTable("batalha", {
  id: integer("id").primaryKey(),
  estado: text("estado").notNull(),
  encontro: text("encontro").notNull(),
  versao: integer("versao").notNull(),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
});

// Combates encerrados de quem instalou, arquivados ao encerrar e limpar o
// campo para o próximo confronto da próxima cena.
export const battleHistory = sqliteTable("battle_history", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  name: text("name").notNull(),
  scene: text("scene").notNull().default(""),
  scenario: text("scenario").notNull().default(""),
  result: text("result").notNull().default(""),
  rounds: integer("rounds").notNull().default(0),
  logJson: text("log_json").notNull().default("[]"),
  createdAt: integer("created_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
});
