import { defineAction, z, type ActionsModule, type Ctx } from "@hatch/space-sdk";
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
  party: z.array(z.object({
    id: z.number(), name: z.string(), headStyle: z.string(),
    headUrl: z.string().nullable(), isMain: z.boolean(),
    headPendente: z.boolean(), headOrigem: z.string().nullable(),
    panelCharacterId: z.number().nullable(),
  })),
});

const headStyle = z.enum(["guerreiro", "maga", "elfa", "anao", "ladino", "cleriga", "barbaro", "druida"]);

// Personagens do painel que já têm cabecinha adesivo chibi pronta no
// cliente (client/src/assets/chibi/*.png, casadas pelo primeiro nome):
// não precisam de geração até a foto deles trocar no painel.
const CABECINHAS_PRONTAS = new Set<string>([]); // pacote nasce vazio
function normalizarNome(nome: string): string {
  return nome.normalize("NFD").replace(/[̀-ͯ]/g, "").trim().toLowerCase();
}
function temCabecinhaPronta(nome: string): boolean {
  const primeiro = normalizarNome(nome).split(/\s+/)[0] ?? "";
  return CABECINHAS_PRONTAS.has(primeiro);
}

// Quem mexeu na tela do mapa: há viewer e não é o mestre agindo pelo
// chat (delegate "agent"). Arte enviada pela tela é do jogador
// (head_origem="enviada", prioridade máxima); arte salva pelo mestre/
// tarefa em segundo plano é a cabecinha gerada automaticamente.
function chamadaDaPagina(ctx: Ctx): boolean {
  const viewer = ctx.viewer;
  if (!viewer) return false;
  const delegate = "delegate" in viewer ? viewer.delegate : undefined;
  return delegate !== "agent";
}

// ---------- Party automática a partir do Painel de Personagens ----------
// Pedido do jogador (mesma regra do vitruviano): salvou/criou o
// personagem no Painel, a cabecinha chibi adesivo dele no mapa já é
// gerada e a party montada/atualizada sozinha — principal no centro,
// aliados ao redor, fiéis aos retratos do painel — sem ele precisar
// pedir no chat. Trocar a foto, personagem novo e aliado novo também
// atualizam sozinhos. O mapa dispara uma tarefa em segundo plano do
// mestre (ctx.agent.spawnTask) ao abrir, ao mexer na party e numa
// conferência periódica agendada; a tarefa lê o painel
// (listarPersonagens), sincroniza a party com sincronizarPartyDoPainel
// e gera só as cabecinhas pendentes, salvando com
// definirCabecinhaGerada. Posição, alfinetes, lugares, mural e
// missões nunca são tocados pela sincronização.
const DESCRICAO_CABECINHA =
  "cabecinha chibi em design de adesivo do personagem, SÓ A CABEÇA (sem corpo), cabeça grande e redonda ocupando quase todo o quadro quadrado, olhos enormes e brilhantes com íris colorida, cílios e brilhos, bochechas rosadas, boca pequena, contorno escuro bem grosso, borda branca grossa de adesivo recortado seguindo a silhueta da cabeça e do cabelo, cores vibrantes, fundo transparente (PNG recortado; se o gerador não fizer fundo transparente, gere sobre fundo magenta sólido #FF00FF e remova o magenta depois, deixando PNG transparente), sem texto, sem letras, sem cenário — FIEL ao retrato/foto atual do personagem no Painel de Personagens (mesmo rosto, cabelo, sexo, raça e traços marcantes: orelhas, cicatrizes, acessórios de cabeça)";

const DISPARO_COOLDOWN_MS = 10 * 60 * 1000;
const DISPARO_COOLDOWN_PENDENTE_MS = 5 * 60 * 1000;

async function dispararSincronizacaoParty(
  ctx: Ctx, motivo: string, opcoes: { forcar?: boolean } = {},
): Promise<{ disparado: boolean; pendentes: number }> {
  const db = ctx.db<typeof schema>();
  const membros = await db.select().from(schema.partyMembers);
  const pendentes = membros.filter((m) => m.headPendente === 1);
  const [sync] = await db.select().from(schema.partySync).where(eq(schema.partySync.id, 1));
  const ultimo = sync?.ultimoDisparo?.getTime() ?? 0;
  const cooldown = pendentes.length > 0 ? DISPARO_COOLDOWN_PENDENTE_MS : DISPARO_COOLDOWN_MS;
  if (!opcoes.forcar && Date.now() - ultimo < cooldown) {
    return { disparado: false, pendentes: pendentes.length };
  }
  const listaPendentes = pendentes.map((m) => `${m.name} (membro id ${m.id})`).join(", ");
  const mensagem = [
    `Sincronização automática da party do Mapa Interativo de Arton com o Painel de Personagens — Mundo Aberto (Tormenta 20). Motivo: ${motivo}. O jogador salvou/criou personagem no painel (ou abriu o mapa) e NÃO vai avisar no chat: esta tarefa é o aviso — faça tudo agora em segundo plano, sem pedir confirmação. Regra dele: salvou o personagem, a cabecinha chibi adesivo dele no mapa já é gerada e a party montada/atualizada sozinha, principal no centro e aliados ao redor, fiéis aos retratos do painel.`,
    `1. Leia os personagens atuais do painel com a ação listarPersonagens do artefato painel-de-personagens-mundo-aberto (principal primeiro, depois os aliados, na ordem devolvida). Se o painel estiver sem nenhum personagem, encerre sem mudar nada no mapa.`,
    `2. Monte a lista e chame sincronizarPartyDoPainel do artefato mapa-interativo-de-arton com membros: para cada personagem, { panelId: id dele no painel, nome, papel: "principal" ou "aliado", ordem: posição na lista começando em 0, retratoAssinatura: caminho do retratoUrl SEM a query string (tudo antes do "?"; se retratoUrl for nulo, use "sem-retrato"), headStyle: o estilo pronto mais próximo da classe/raça/sexo dele entre guerreiro, maga, elfa, anao, ladino, cleriga, barbaro e druida }. A sincronização monta/atualiza a party sozinha (quem saiu do painel sai da party; companheiro manual do mapa fica) e devolve pendentes: quem é novo, trocou de foto no painel ou está sem cabecinha.`,
    `3. Gere SOMENTE as cabecinhas dos pendentes devolvidos${listaPendentes ? ` (já sabidamente pendentes: ${listaPendentes})` : ""}. Para cada um: use o retrato atual do painel como referência visual (baixe o retratoUrl para um arquivo e passe como imagem de referência; se não conseguir baixar, gere a partir de aparencia, sexo, raca, classe e itens equipados da ficha). Gere ${DESCRICAO_CABECINHA}. Confira a imagem gerada (só a cabeça, design adesivo chibi, fiel ao retrato, sem texto) e salve com definirCabecinhaGerada do mapa: { id: id do membro devolvido em pendentes, imagem: { "$file": "<caminho do arquivo gerado>" }, geracao: geracao devolvida para ele }. Se uma geração falhar, tente de novo uma vez. Cabecinha com arte enviada pelo jogador nunca é substituída (a sincronização já não a marca pendente).`,
    `4. Confira com getState do mapa: party igual à do painel (principal primeiro), nenhum headPendente restante e headUrl presente em quem foi gerado. NÃO altere posição, alfinetes, lugares conhecidos/visitados, mural nem missões, e NÃO chame gerarCabecinhasPendentes de novo (esta tarefa já é a geração).`,
  ].join("\n");
  try {
    const resultado = await ctx.agent.spawnTask(mensagem, {
      dedupeKey: opcoes.forcar
        ? `cabecinhas-party-painel-${Date.now()}`
        : `cabecinhas-party-painel-${Math.floor(Date.now() / DISPARO_COOLDOWN_MS)}`,
    });
    if (resultado.ok) {
      await db.insert(schema.partySync)
        .values({ id: 1, ultimoDisparo: new Date() })
        .onConflictDoUpdate({ target: schema.partySync.id, set: { ultimoDisparo: new Date() } });
    }
    return { disparado: resultado.ok, pendentes: pendentes.length };
  } catch {
    // Sem disparo, as pendências continuam marcadas e a próxima
    // abertura/conferência tenta de novo; o botão na barra da party
    // também força a sincronização.
    return { disparado: false, pendentes: pendentes.length };
  }
}

export const Actions = {
  getState: defineAction({
    description: "Lê o estado da campanha no mapa: personagem, posição atual, lugares conhecidos/visitados, alfinetes de missão, lugares personalizados e a party com suas cabecinhas chibi (headPendente=true significa cabecinha sendo gerada automaticamente a partir do retrato do painel).",
    request: z.object({}),
    response: stateResponse,
    async handler(ctx): Promise<z.infer<typeof stateResponse>> {
      const db = ctx.db<typeof schema>();
      const [player] = await db.select().from(schema.playerState).where(eq(schema.playerState.id, 1));
      const marks = await db.select().from(schema.placeMarks);
      const pinRows = await db.select().from(schema.pins).orderBy(asc(schema.pins.id));
      const custom = await db.select().from(schema.customPlaces).orderBy(asc(schema.customPlaces.id));
      const partyRows = await db.select().from(schema.partyMembers)
        .orderBy(asc(schema.partyMembers.sortOrder), asc(schema.partyMembers.id));
      const party = await Promise.all(partyRows.map(async (m) => ({
        id: m.id, name: m.name, headStyle: m.headStyle,
        headUrl: m.headBlobKey ? await ctx.blobs.getUrl(m.headBlobKey) : null,
        isMain: m.isMain === 1,
        headPendente: m.headPendente === 1,
        headOrigem: m.headOrigem,
        panelCharacterId: m.panelCharacterId,
      })));
      return {
        characterName: player?.characterName ?? "",
        currentPlaceId: player?.currentPlaceId ?? null,
        posX: player?.posX ?? null,
        posY: player?.posY ?? null,
        marks: marks.map((m) => ({ placeId: m.placeId, status: m.status, note: m.note, danger: m.danger, services: m.services, rumor: m.rumor })),
        pins: pinRows.map((p) => ({ id: p.id, title: p.title, kind: p.kind, placeId: p.placeId, x: p.x, y: p.y, status: p.status, note: p.note, boardMissionId: p.boardMissionId })),
        customPlaces: custom.map((c) => ({ id: c.id, name: c.name, kind: c.kind, x: c.x, y: c.y, description: c.description })),
        party,
      };
    },
  }),

  gerarCabecinhasPendentes: defineAction({
    description: "Dispara AGORA, em segundo plano, a sincronização da party do mapa com o Painel de Personagens e a geração das cabecinhas chibi adesivo pendentes (personagem salvo/criado no painel, foto trocada, aliado novo): a tarefa lê listarPersonagens do painel, monta/atualiza a party (principal no centro, aliados ao redor) e gera cada cabecinha fiel ao retrato, sem o jogador pedir no chat. Chame sempre que um personagem for salvo no painel; o mapa também dispara sozinho ao abrir, ao mexer na party e numa conferência periódica.",
    request: z.object({
      motivo: z.string().trim().max(200).optional(),
      forcar: z.boolean().optional(),
    }),
    response: z.object({ disparado: z.boolean(), pendentes: z.number() }),
    async handler(ctx, args) {
      return dispararSincronizacaoParty(
        ctx,
        args.motivo || "geração automática das cabecinhas da party",
        { forcar: args.forcar === true },
      );
    },
  }),

  sincronizarPartyDoPainel: defineAction({
    description: "Monta/atualiza a party do mapa a partir dos personagens do Painel de Personagens (principal primeiro, aliados ao redor): quem é novo entra, quem saiu do painel sai, quem trocou de foto ou está sem cabecinha volta como pendente para gerar a cabecinha chibi adesivo fiel ao retrato. Não toca posição, alfinetes, lugares, mural nem missões; arte de cabecinha enviada pelo jogador nunca é marcada pendente.",
    request: z.object({
      membros: z.array(z.object({
        panelId: z.number().int().positive(),
        nome: z.string().trim().min(1).max(60),
        papel: z.enum(["principal", "aliado"]),
        ordem: z.number().int().min(0).max(99),
        retratoAssinatura: z.string().max(500).nullable().optional(),
        headStyle: headStyle.optional(),
      })).max(16),
    }),
    response: z.object({
      ok: z.literal(true),
      party: z.array(z.object({
        id: z.number(), nome: z.string(), isMain: z.boolean(),
        headPendente: z.boolean(), headGeracao: z.number(),
      })),
      pendentes: z.array(z.object({
        id: z.number(), nome: z.string(), geracao: z.number(),
      })),
    }),
    async handler(ctx, args): Promise<{
      ok: true;
      party: { id: number; nome: string; isMain: boolean; headPendente: boolean; headGeracao: number }[];
      pendentes: { id: number; nome: string; geracao: number }[];
    }> {
      const db = ctx.db<typeof schema>();
      const existentes = await db.select().from(schema.partyMembers)
        .orderBy(asc(schema.partyMembers.sortOrder), asc(schema.partyMembers.id));
      // Painel vazio não apaga a party do mapa (personagem pode ainda
      // não ter sido criado lá): devolve o estado atual.
      if (args.membros.length > 0) {
        const usados = new Set<number>();
        let jaTemPrincipal = false;
        let nomePrincipal = "";
        const ordenados = [...args.membros].sort((a, b) =>
          (a.papel !== b.papel ? (a.papel === "principal" ? -1 : 1) : a.ordem - b.ordem));
        for (const [i, m] of ordenados.entries()) {
          const isMain = m.papel === "principal" && !jaTemPrincipal ? 1 : 0;
          if (isMain === 1) { jaTemPrincipal = true; nomePrincipal = m.nome; }
          const assinatura = m.retratoAssinatura ?? null;
          const atual = existentes.find((e) => e.panelCharacterId === m.panelId && !usados.has(e.id))
            ?? existentes.find((e) => e.panelCharacterId == null && !usados.has(e.id)
              && normalizarNome(e.name) === normalizarNome(m.nome));
          if (!atual) {
            await db.insert(schema.partyMembers).values({
              name: m.nome, headStyle: m.headStyle ?? "guerreiro",
              isMain, sortOrder: i, panelCharacterId: m.panelId,
              headPendente: temCabecinhaPronta(m.nome) ? 0 : 1,
              retratoAssinatura: assinatura,
            });
            continue;
          }
          usados.add(atual.id);
          const fotoTrocou = assinatura != null && atual.retratoAssinatura != null
            && assinatura !== atual.retratoAssinatura;
          const semCabecinha = !atual.headBlobKey && !temCabecinhaPronta(m.nome);
          let pendente = atual.headPendente;
          let geracao = atual.headGeracao;
          if (atual.headOrigem === "enviada") {
            pendente = 0;
          } else if (fotoTrocou || semCabecinha) {
            if (pendente !== 1 || fotoTrocou) geracao += 1;
            pendente = 1;
          }
          await db.update(schema.partyMembers).set({
            name: m.nome, isMain, sortOrder: i, panelCharacterId: m.panelId,
            headStyle: m.headStyle ?? atual.headStyle,
            retratoAssinatura: assinatura ?? atual.retratoAssinatura,
            headPendente: pendente, headGeracao: geracao,
          }).where(eq(schema.partyMembers.id, atual.id));
        }
        // Quem saiu do painel sai da party; companheiro manual do mapa
        // (sem vínculo com o painel) fica, depois dos do painel.
        let ordemManual = 100;
        for (const e of existentes) {
          if (usados.has(e.id)) continue;
          if (e.panelCharacterId != null) {
            await db.delete(schema.partyMembers).where(eq(schema.partyMembers.id, e.id));
          } else {
            await db.update(schema.partyMembers)
              .set({ isMain: jaTemPrincipal ? 0 : e.isMain, sortOrder: ordemManual++ })
              .where(eq(schema.partyMembers.id, e.id));
          }
        }
        if (nomePrincipal) {
          await db.insert(schema.playerState)
            .values({ id: 1, characterName: nomePrincipal, updatedAt: new Date() })
            .onConflictDoUpdate({ target: schema.playerState.id, set: { characterName: nomePrincipal, updatedAt: new Date() } });
        }
        const assinaturaSync = ordenados
          .map((m) => `${m.panelId}:${m.nome}:${m.papel}:${m.retratoAssinatura ?? ""}`).join("|");
        await db.insert(schema.partySync)
          .values({ id: 1, assinatura: assinaturaSync, ultimaSincronizacao: new Date() })
          .onConflictDoUpdate({
            target: schema.partySync.id,
            set: { assinatura: assinaturaSync, ultimaSincronizacao: new Date() },
          });
      }
      const partyRows = await db.select().from(schema.partyMembers)
        .orderBy(asc(schema.partyMembers.sortOrder), asc(schema.partyMembers.id));
      ctx.invalidateQueries();
      return {
        ok: true,
        party: partyRows.map((m) => ({
          id: m.id, nome: m.name, isMain: m.isMain === 1,
          headPendente: m.headPendente === 1, headGeracao: m.headGeracao,
        })),
        pendentes: partyRows.filter((m) => m.headPendente === 1)
          .map((m) => ({ id: m.id, nome: m.name, geracao: m.headGeracao })),
      };
    },
  }),

  definirCabecinhaGerada: defineAction({
    description: "Salva a cabecinha chibi adesivo gerada automaticamente para um membro da party (fiel ao retrato do painel), limpando a pendência; salvamento de geração antiga (geracao menor que a vigente) é recusado.",
    request: z.object({
      id: z.number().int().positive(),
      imagem: z.object({
        dataBase64: z.string().min(1).max(3_000_000),
        mimeType: z.enum(["image/png", "image/jpeg", "image/webp"]),
      }),
      geracao: z.number().int().min(0).optional(),
    }),
    response: z.object({ ok: z.boolean(), motivo: z.string() }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const [member] = await db.select().from(schema.partyMembers)
        .where(eq(schema.partyMembers.id, args.id));
      if (!member) return { ok: false, motivo: "Membro da party não encontrado." };
      if (args.geracao != null && args.geracao < member.headGeracao) {
        return { ok: false, motivo: "Geração antiga cancelada; a cabecinha vigente é de uma geração mais nova." };
      }
      const ext = args.imagem.mimeType === "image/png" ? "png" : args.imagem.mimeType === "image/webp" ? "webp" : "jpg";
      const key = `party/cabeca-${args.id}-${Date.now()}.${ext}`;
      const bytes = Uint8Array.from(atob(args.imagem.dataBase64), (c) => c.charCodeAt(0));
      await ctx.blobs.put(key, bytes, { contentType: args.imagem.mimeType });
      await db.update(schema.partyMembers)
        .set({ headBlobKey: key, headOrigem: "gerada", headPendente: 0 })
        .where(eq(schema.partyMembers.id, args.id));
      ctx.invalidateQueries();
      return { ok: true, motivo: "" };
    },
  }),

  setCharacter: defineAction({
    description: "Define o nome do personagem do jogador exibido no marcador de posição do mapa; personagem novo já entra na party e a cabecinha dele é gerada automaticamente.",
    request: z.object({ name: z.string().trim().max(60) }),
    response: ok,
    async handler(ctx, args): Promise<z.infer<typeof ok>> {
      const db = ctx.db<typeof schema>();
      await db.insert(schema.playerState).values({ id: 1, characterName: args.name, updatedAt: new Date() })
        .onConflictDoUpdate({ target: schema.playerState.id, set: { characterName: args.name, updatedAt: new Date() } });
      // O principal da party é o personagem: nome novo entra na cabecinha dele.
      const [main] = await db.select().from(schema.partyMembers).where(eq(schema.partyMembers.isMain, 1));
      let precisaGerar = false;
      if (main) {
        if (args.name && args.name !== main.name) {
          precisaGerar = !main.headBlobKey && !temCabecinhaPronta(args.name);
          await db.update(schema.partyMembers)
            .set({ name: args.name, headPendente: precisaGerar ? 1 : main.headPendente })
            .where(eq(schema.partyMembers.id, main.id));
        }
      } else if (args.name) {
        precisaGerar = !temCabecinhaPronta(args.name);
        await db.insert(schema.partyMembers).values({
          name: args.name, isMain: 1, sortOrder: 0,
          headPendente: precisaGerar ? 1 : 0,
        });
      }
      ctx.invalidateQueries();
      if (precisaGerar) {
        await dispararSincronizacaoParty(ctx, "personagem salvo no mapa — gerar a cabecinha dele");
      }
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

  addPartyMember: defineAction({
    description: "Adiciona um companheiro à party do mapa; a cabecinha chibi adesivo dele é gerada automaticamente (fiel ao retrato do painel, se ele estiver lá) junto do personagem principal no marcador de posição.",
    request: z.object({ name: z.string().trim().min(1).max(60), headStyle }),
    response: z.object({ id: z.number() }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const existing = await db.select().from(schema.partyMembers);
      const isMain = existing.length === 0;
      const pendente = temCabecinhaPronta(args.name) ? 0 : 1;
      const [row] = await db.insert(schema.partyMembers)
        .values({
          name: args.name, headStyle: args.headStyle,
          isMain: isMain ? 1 : 0, sortOrder: existing.length,
          headPendente: pendente,
        })
        .returning({ id: schema.partyMembers.id });
      if (!row) throw new Error("Não foi possível adicionar à party.");
      if (isMain) {
        await db.insert(schema.playerState).values({ id: 1, characterName: args.name, updatedAt: new Date() })
          .onConflictDoUpdate({ target: schema.playerState.id, set: { characterName: args.name, updatedAt: new Date() } });
      }
      ctx.invalidateQueries();
      if (pendente === 1) {
        await dispararSincronizacaoParty(ctx, `companheiro novo na party (${args.name}) — gerar a cabecinha dele`);
      }
      return { id: row.id };
    },
  }),

  updatePartyMember: defineAction({
    description: "Renomeia um membro da party ou troca o estilo da cabecinha dele no mapa; nome novo sem cabecinha dispara a geração automática.",
    request: z.object({ id: z.number().int().positive(), name: z.string().trim().min(1).max(60), headStyle }),
    response: ok,
    async handler(ctx, args): Promise<z.infer<typeof ok>> {
      const db = ctx.db<typeof schema>();
      const [member] = await db.select().from(schema.partyMembers).where(eq(schema.partyMembers.id, args.id));
      const precisaGerar = !!member && args.name !== member.name
        && !member.headBlobKey && !temCabecinhaPronta(args.name);
      await db.update(schema.partyMembers)
        .set({
          name: args.name, headStyle: args.headStyle,
          headPendente: precisaGerar ? 1 : (member?.headPendente ?? 0),
        })
        .where(eq(schema.partyMembers.id, args.id));
      if (member?.isMain === 1) {
        await db.insert(schema.playerState).values({ id: 1, characterName: args.name, updatedAt: new Date() })
          .onConflictDoUpdate({ target: schema.playerState.id, set: { characterName: args.name, updatedAt: new Date() } });
      }
      ctx.invalidateQueries();
      if (precisaGerar) {
        await dispararSincronizacaoParty(ctx, `membro da party renomeado para ${args.name} — gerar a cabecinha dele`);
      }
      return { ok: true };
    },
  }),

  setPartyHead: defineAction({
    description: "Define a arte da cabecinha de um membro da party (enviada pela tela vira arte do jogador, com prioridade; salva pelo mestre é a gerada). Remover (dataBase64 nulo) pede uma cabecinha nova: ela é gerada automaticamente de novo, fiel ao retrato do painel.",
    request: z.object({
      id: z.number().int().positive(),
      dataBase64: z.string().max(3_000_000).nullable(),
      mimeType: z.enum(["image/png", "image/jpeg", "image/webp"]).nullable(),
    }),
    response: ok,
    async handler(ctx, args): Promise<z.infer<typeof ok>> {
      const db = ctx.db<typeof schema>();
      const [member] = await db.select().from(schema.partyMembers)
        .where(eq(schema.partyMembers.id, args.id));
      let precisaGerar = false;
      if (!args.dataBase64 || !args.mimeType) {
        precisaGerar = !!member && !temCabecinhaPronta(member.name);
        await db.update(schema.partyMembers).set({
          headBlobKey: null, headOrigem: null,
          headPendente: precisaGerar ? 1 : 0,
          headGeracao: (member?.headGeracao ?? 0) + (precisaGerar ? 1 : 0),
        }).where(eq(schema.partyMembers.id, args.id));
      } else {
        const ext = args.mimeType === "image/png" ? "png" : args.mimeType === "image/webp" ? "webp" : "jpg";
        const key = `party/cabeca-${args.id}-${Date.now()}.${ext}`;
        const bytes = Uint8Array.from(atob(args.dataBase64), (c) => c.charCodeAt(0));
        await ctx.blobs.put(key, bytes, { contentType: args.mimeType });
        await db.update(schema.partyMembers).set({
          headBlobKey: key,
          headOrigem: chamadaDaPagina(ctx) ? "enviada" : "gerada",
          headPendente: 0,
        }).where(eq(schema.partyMembers.id, args.id));
      }
      ctx.invalidateQueries();
      if (precisaGerar) {
        await dispararSincronizacaoParty(ctx, "arte da cabecinha removida — gerar uma nova automaticamente");
      }
      return { ok: true };
    },
  }),

  montarPartyDoPainel: defineAction({
    description: "Compatibilidade: no pacote público a party nasce vazia e acompanha o Painel de Personagens sozinha; use gerarCabecinhasPendentes/sincronizarPartyDoPainel. Não semeia nenhum personagem.",
    request: z.object({}),
    response: ok,
    async handler(ctx): Promise<z.infer<typeof ok>> {
      const db = ctx.db<typeof schema>();
      const existing = await db.select().from(schema.partyMembers);
      if (existing.length > 0) return { ok: true };
      // Pacote público: party nasce vazia; sincronização com o painel monta a party real.
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  deletePartyMember: defineAction({
    description: "Remove um membro da party do mapa; se for o principal, o próximo companheiro vira o principal. Membro que continua no Painel de Personagens volta na próxima sincronização automática da party.",
    request: z.object({ id: z.number().int().positive() }),
    response: ok,
    async handler(ctx, args): Promise<z.infer<typeof ok>> {
      const db = ctx.db<typeof schema>();
      const [member] = await db.select().from(schema.partyMembers).where(eq(schema.partyMembers.id, args.id));
      await db.delete(schema.partyMembers).where(eq(schema.partyMembers.id, args.id));
      if (member?.isMain === 1) {
        const [next] = await db.select().from(schema.partyMembers)
          .orderBy(asc(schema.partyMembers.sortOrder), asc(schema.partyMembers.id));
        if (next) {
          await db.update(schema.partyMembers).set({ isMain: 1 }).where(eq(schema.partyMembers.id, next.id));
        }
        await db.insert(schema.playerState)
          .values({ id: 1, characterName: next?.name ?? "", updatedAt: new Date() })
          .onConflictDoUpdate({ target: schema.playerState.id, set: { characterName: next?.name ?? "", updatedAt: new Date() } });
      }
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

} satisfies ActionsModule;
