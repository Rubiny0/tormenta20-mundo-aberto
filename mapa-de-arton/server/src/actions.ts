import { defineAction, z, type ActionsModule } from "@hatch/space-sdk";
import { and, asc, eq } from "drizzle-orm";
import * as schema from "./schema";

const ok = z.object({ ok: z.literal(true) });
const coord = z.number().min(0).max(1000);

const stateResponse = z.object({
  characterName: z.string(),
  currentPlaceId: z.string().nullable(),
  posX: z.number().nullable(),
  posY: z.number().nullable(),
  marks: z.array(z.object({
    placeId: z.string(), status: z.enum(["known", "visited"]),
    note: z.string(), danger: z.string(), services: z.string(), rumor: z.string(),
  })),
  pins: z.array(z.object({
    id: z.number(), title: z.string(),
    kind: z.enum(["missao", "aliado", "inimigo", "objetivo", "perigo"]),
    placeId: z.string().nullable(), x: z.number(), y: z.number(),
    status: z.enum(["ativa", "concluida", "falhou"]), note: z.string(),
    boardMissionId: z.string().nullable(),
  })),
  customPlaces: z.array(z.object({
    id: z.number(), name: z.string(), kind: z.string(),
    x: z.number(), y: z.number(), description: z.string(),
  })),
});

export const Actions = {
  getState: defineAction({
    description: "Lê o estado da campanha no mapa: personagem, posição atual, lugares conhecidos/visitados, alfinetes de missão e lugares personalizados.",
    request: z.object({}),
    response: stateResponse,
    async handler(ctx): Promise<z.infer<typeof stateResponse>> {
      const db = ctx.db<typeof schema>();
      const [player] = await db.select().from(schema.playerState).where(eq(schema.playerState.id, 1));
      const marks = await db.select().from(schema.placeMarks);
      const pinRows = await db.select().from(schema.pins).orderBy(asc(schema.pins.id));
      const custom = await db.select().from(schema.customPlaces).orderBy(asc(schema.customPlaces.id));
      return {
        characterName: player?.characterName ?? "",
        currentPlaceId: player?.currentPlaceId ?? null,
        posX: player?.posX ?? null,
        posY: player?.posY ?? null,
        marks: marks.map((m) => ({ placeId: m.placeId, status: m.status, note: m.note, danger: m.danger, services: m.services, rumor: m.rumor })),
        pins: pinRows.map((p) => ({ id: p.id, title: p.title, kind: p.kind, placeId: p.placeId, x: p.x, y: p.y, status: p.status, note: p.note, boardMissionId: p.boardMissionId })),
        customPlaces: custom.map((c) => ({ id: c.id, name: c.name, kind: c.kind, x: c.x, y: c.y, description: c.description })),
      };
    },
  }),

  setCharacter: defineAction({
    description: "Define o nome do personagem do jogador exibido no marcador de posição do mapa.",
    request: z.object({ name: z.string().trim().max(60) }),
    response: ok,
    async handler(ctx, args): Promise<z.infer<typeof ok>> {
      const db = ctx.db<typeof schema>();
      await db.insert(schema.playerState).values({ id: 1, characterName: args.name, updatedAt: new Date() })
        .onConflictDoUpdate({ target: schema.playerState.id, set: { characterName: args.name, updatedAt: new Date() } });
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  setPosition: defineAction({
    description: "Move o marcador de posição atual do personagem para um lugar do mapa (placeId) ou coordenadas livres, marcando o lugar como visitado.",
    request: z.object({ placeId: z.string().max(80).nullable(), x: coord, y: coord }),
    response: ok,
    async handler(ctx, args): Promise<z.infer<typeof ok>> {
      const db = ctx.db<typeof schema>();
      await db.insert(schema.playerState)
        .values({ id: 1, currentPlaceId: args.placeId, posX: args.x, posY: args.y, updatedAt: new Date() })
        .onConflictDoUpdate({ target: schema.playerState.id, set: { currentPlaceId: args.placeId, posX: args.x, posY: args.y, updatedAt: new Date() } });
      if (args.placeId) {
        await db.insert(schema.placeMarks).values({ placeId: args.placeId, status: "visited", updatedAt: new Date() })
          .onConflictDoUpdate({ target: schema.placeMarks.placeId, set: { status: "visited", updatedAt: new Date() } });
      }
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  setMark: defineAction({
    description: "Atualiza o que o personagem sabe de um lugar: conhecido ou visitado, perigo típico, serviços, rumores e notas da campanha.",
    request: z.object({
      placeId: z.string().min(1).max(80),
      status: z.enum(["known", "visited"]),
      note: z.string().max(1000), danger: z.string().max(200),
      services: z.string().max(500), rumor: z.string().max(1000),
    }),
    response: ok,
    async handler(ctx, args): Promise<z.infer<typeof ok>> {
      const db = ctx.db<typeof schema>();
      const values = { placeId: args.placeId, status: args.status, note: args.note, danger: args.danger, services: args.services, rumor: args.rumor, updatedAt: new Date() };
      await db.insert(schema.placeMarks).values(values)
        .onConflictDoUpdate({ target: schema.placeMarks.placeId, set: values });
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  clearMark: defineAction({
    description: "Remove o registro de conhecimento de um lugar, devolvendo-o à névoa de guerra.",
    request: z.object({ placeId: z.string().min(1).max(80) }),
    response: ok,
    async handler(ctx, args): Promise<z.infer<typeof ok>> {
      const db = ctx.db<typeof schema>();
      await db.delete(schema.placeMarks).where(eq(schema.placeMarks.placeId, args.placeId));
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  addPin: defineAction({
    description: "Adiciona um alfinete ao mapa: missão (inclusive cartaz pegado no Mural de Missões, via boardMissionId), aliado, inimigo, objetivo pessoal ou perigo, num lugar ou coordenadas livres.",
    request: z.object({
      title: z.string().trim().min(1).max(120),
      kind: z.enum(["missao", "aliado", "inimigo", "objetivo", "perigo"]),
      placeId: z.string().max(80).nullable(), x: coord, y: coord,
      note: z.string().max(1000),
      boardMissionId: z.string().max(80).nullable().optional(),
    }),
    response: z.object({ id: z.number() }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      // Um cartaz do mural só pode estar pegado uma vez por vez.
      if (args.boardMissionId) {
        const [existing] = await db.select({ id: schema.pins.id }).from(schema.pins)
          .where(and(eq(schema.pins.boardMissionId, args.boardMissionId), eq(schema.pins.status, "ativa")));
        if (existing) return { id: existing.id };
      }
      const [row] = await db.insert(schema.pins)
        .values({ ...args, boardMissionId: args.boardMissionId ?? null })
        .returning({ id: schema.pins.id });
      if (!row) throw new Error("Não foi possível criar o alfinete.");
      ctx.invalidateQueries();
      return { id: row.id };
    },
  }),

  updatePin: defineAction({
    description: "Atualiza título, tipo, status (ativa, concluída ou falhou) e nota de um alfinete do mapa.",
    request: z.object({
      id: z.number().int().positive(),
      title: z.string().trim().min(1).max(120),
      kind: z.enum(["missao", "aliado", "inimigo", "objetivo", "perigo"]),
      status: z.enum(["ativa", "concluida", "falhou"]),
      note: z.string().max(1000),
    }),
    response: ok,
    async handler(ctx, args): Promise<z.infer<typeof ok>> {
      const db = ctx.db<typeof schema>();
      await db.update(schema.pins)
        .set({ title: args.title, kind: args.kind, status: args.status, note: args.note })
        .where(eq(schema.pins.id, args.id));
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  deletePin: defineAction({
    description: "Remove um alfinete do mapa.",
    request: z.object({ id: z.number().int().positive() }),
    response: ok,
    async handler(ctx, args): Promise<z.infer<typeof ok>> {
      const db = ctx.db<typeof schema>();
      await db.delete(schema.pins).where(eq(schema.pins.id, args.id));
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  addCustomPlace: defineAction({
    description: "Descobre um lugar novo no mapa (aldeia, ruína, masmorra, acampamento) nas coordenadas tocadas pelo jogador.",
    request: z.object({
      name: z.string().trim().min(1).max(80),
      kind: z.string().trim().min(1).max(40),
      x: coord, y: coord, description: z.string().max(1000),
    }),
    response: z.object({ id: z.number() }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const [row] = await db.insert(schema.customPlaces).values(args).returning({ id: schema.customPlaces.id });
      if (!row) throw new Error("Não foi possível criar o lugar.");
      ctx.invalidateQueries();
      return { id: row.id };
    },
  }),

  deleteCustomPlace: defineAction({
    description: "Remove um lugar personalizado descoberto pelo jogador.",
    request: z.object({ id: z.number().int().positive() }),
    response: ok,
    async handler(ctx, args): Promise<z.infer<typeof ok>> {
      const db = ctx.db<typeof schema>();
      await db.delete(schema.customPlaces).where(eq(schema.customPlaces.id, args.id));
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),
} satisfies ActionsModule;
