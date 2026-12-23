// Painel de Personagens — Mundo Aberto (Tormenta 20).
// Começa vazio: o mestre cria o personagem principal e os aliados quando a
// campanha começar e atualiza as fichas durante o jogo pelas ações abaixo
// (criar/atualizar personagem, ajustar PV/PM/XP/TO, itens, habilidades,
// magias, perícias e conquistas). A tela usa as mesmas ações.

import { defineAction, z, type ActionsModule, type Ctx } from "@hatch/space-sdk";
import { and, asc, desc, eq } from "drizzle-orm";
import * as schema from "./schema";

const papelEnum = z.enum(["principal", "aliado"]);
const categoriaItemEnum = z.enum([
  "arma", "armadura", "escudo", "consumivel", "equipamento", "item", "tesouro",
]);
const tipoHabilidadeEnum = z.enum(["classe", "geral", "raca", "origem", "devocao", "outro"]);
const statusHabilidadeEnum = z.enum(["desbloqueada", "disponivel", "bloqueada"]);
const categoriaConquistaEnum = z.enum(["missao", "criatura", "nivel", "item", "reputacao", "outro"]);
const statusMissaoEnum = z.enum(["completa", "em_andamento", "falhada"]);
const resultadoBatalhaEnum = z.enum(["vitoria", "derrota", "fuga", "em_andamento", "interrompida"]);

const texto = (max: number) => z.string().trim().max(max);
const inteiro = (min: number, max: number) => z.number().int().min(min).max(max);

// Campos da ficha (todos opcionais além do nome na criação).
const camposPersonagem = {
  papel: papelEnum.optional(),
  raca: texto(80).optional(),
  classe: texto(80).optional(),
  origem: texto(120).optional(),
  devocao: texto(80).optional(),
  caminho: texto(120).optional(),
  alinhamento: texto(60).optional(),
  tamanho: texto(30).optional(),
  nivel: inteiro(1, 20).optional(),
  escolhasPoderPendentes: inteiro(0, 20).optional(),
  xp: inteiro(0, 10000000).optional(),
  xpProximoNivel: inteiro(0, 10000000).nullable().optional(),
  pvAtual: inteiro(-999, 9999).optional(),
  pvMax: inteiro(0, 9999).optional(),
  pmAtual: inteiro(-999, 9999).optional(),
  pmMax: inteiro(0, 9999).optional(),
  defesa: inteiro(-10, 60).optional(),
  deslocamento: texto(30).optional(),
  iniciativa: inteiro(-20, 60).optional(),
  fortitude: inteiro(-20, 60).optional(),
  reflexos: inteiro(-20, 60).optional(),
  vontade: inteiro(-20, 60).optional(),
  condicoes: texto(500).optional(),
  dinheiroTO: z.number().min(0).max(100000000).optional(),
  forca: inteiro(-10, 20).optional(),
  destreza: inteiro(-10, 20).optional(),
  constituicao: inteiro(-10, 20).optional(),
  inteligencia: inteiro(-10, 20).optional(),
  sabedoria: inteiro(-10, 20).optional(),
  carisma: inteiro(-10, 20).optional(),
  aparencia: texto(4000).optional(),
  personalidade: texto(4000).optional(),
  vinculo: texto(2000).optional(),
  objetivo: texto(2000).optional(),
  historia: texto(20000).optional(),
};

const periciaSchema = z.object({
  id: z.number(),
  nome: z.string(),
  atributo: z.string(),
  bonus: z.number(),
  treinada: z.boolean(),
});
const itemSchema = z.object({
  id: z.number(),
  nome: z.string(),
  categoria: categoriaItemEnum,
  quantidade: z.number(),
  peso: z.number(),
  valorTO: z.number(),
  equipado: z.boolean(),
  dano: z.string(),
  critico: z.string(),
  alcance: z.string(),
  descricao: z.string(),
});
const habilidadeSchema = z.object({
  id: z.number(),
  nome: z.string(),
  tipo: tipoHabilidadeEnum,
  descricao: z.string(),
  custoPM: z.number().nullable(),
  status: statusHabilidadeEnum,
  preRequisitos: z.string(),
  parentId: z.number().nullable(),
});
const magiaSchema = z.object({
  id: z.number(),
  nome: z.string(),
  circulo: z.number(),
  escola: z.string(),
  custoPM: z.number(),
  descricao: z.string(),
});
const conquistaSchema = z.object({
  id: z.number(),
  data: z.string(),
  titulo: z.string(),
  descricao: z.string(),
  categoria: categoriaConquistaEnum,
});
const criaturaDiarioSchema = z.object({
  id: z.number(), nome: z.string(), tipo: z.string(), nd: z.string(),
  local: z.string(), dataCampanha: z.string(), enfrentadas: z.number(),
  derrotadas: z.number(), notas: z.string(), imagemUrl: z.string().nullable(),
  teste: z.boolean(),
});
const missaoDiarioSchema = z.object({
  id: z.number(), titulo: z.string(), status: statusMissaoEnum,
  contratante: z.string(), lugar: z.string(), recompensa: z.string(),
  dataCampanha: z.string(), resumo: z.string(), momento: z.string(),
  imagemUrl: z.string().nullable(), teste: z.boolean(),
});
const batalhaDiarioSchema = z.object({
  id: z.number(), nome: z.string(), cenario: z.string(), participantes: z.string(),
  resultado: resultadoBatalhaEnum, rodadas: z.number().nullable(), xp: z.string(),
  loot: z.string(), dataCampanha: z.string(), resumo: z.string(),
  imagemUrl: z.string().nullable(), teste: z.boolean(),
});
const npcDiarioSchema = z.object({
  id: z.number(), nome: z.string(), quemE: z.string(), onde: z.string(),
  relacao: z.string(), ultimaVezVisto: z.string(), notas: z.string(),
  imagemUrl: z.string().nullable(), teste: z.boolean(),
});
const movimentacaoItemSchema = z.object({
  id: z.number(),
  tipo: z.enum(["venda", "descarte"]),
  itemNome: z.string(),
  quantidade: z.number(),
  valorTO: z.number(),
  criadoEm: z.string(),
});
const personagemSchema = z.object({
  id: z.number(),
  nome: z.string(),
  papel: papelEnum,
  raca: z.string(),
  classe: z.string(),
  origem: z.string(),
  devocao: z.string(),
  caminho: z.string(),
  alinhamento: z.string(),
  tamanho: z.string(),
  nivel: z.number(),
  escolhasPoderPendentes: z.number(),
  xp: z.number(),
  xpProximoNivel: z.number().nullable(),
  pvAtual: z.number(),
  pvMax: z.number(),
  pmAtual: z.number(),
  pmMax: z.number(),
  defesa: z.number(),
  deslocamento: z.string(),
  iniciativa: z.number(),
  fortitude: z.number(),
  reflexos: z.number(),
  vontade: z.number(),
  condicoes: z.string(),
  dinheiroTO: z.number(),
  forca: z.number(),
  destreza: z.number(),
  constituicao: z.number(),
  inteligencia: z.number(),
  sabedoria: z.number(),
  carisma: z.number(),
  aparencia: z.string(),
  personalidade: z.string(),
  vinculo: z.string(),
  objetivo: z.string(),
  historia: z.string(),
  retratoUrl: z.string().nullable(),
  retratoOrigem: z.string(),
  spriteUrl: z.string().nullable(),
  spriteOrigem: z.string(),
  pericias: z.array(periciaSchema),
  itens: z.array(itemSchema),
  habilidades: z.array(habilidadeSchema),
  magias: z.array(magiaSchema),
  conquistas: z.array(conquistaSchema),
  desejos: z.array(z.string()),
  movimentacoesItens: z.array(movimentacaoItemSchema),
});

const okId = z.object({ id: z.number() });
const ok = z.object({ ok: z.literal(true) });

async function buscarPersonagem(ctx: Ctx, id: number) {
  const db = ctx.db<typeof schema>();
  const [row] = await db.select().from(schema.characters).where(eq(schema.characters.id, id));
  if (!row) throw new Error("Personagem não encontrado no painel.");
  return row;
}

async function tocar(ctx: Ctx, characterId: number) {
  const db = ctx.db<typeof schema>();
  await db
    .update(schema.characters)
    .set({ updatedAt: new Date() })
    .where(eq(schema.characters.id, characterId));
}

function limpar<T extends Record<string, unknown>>(obj: T): Partial<T> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(obj)) {
    if (v !== undefined) out[k] = v;
  }
  return out as Partial<T>;
}

const imagemRetratoSchema = z.object({
  dataBase64: z.string().min(1).max(12000000),
  mimeType: z.enum(["image/jpeg", "image/png", "image/webp"]),
});

function decodificarBase64(dataBase64: string): Uint8Array {
  const limpo = dataBase64.replace(/^data:[^;]+;base64,/, "").replace(/\s/g, "");
  const binario = atob(limpo);
  const bytes = new Uint8Array(binario.length);
  for (let i = 0; i < binario.length; i++) bytes[i] = binario.charCodeAt(i);
  return bytes;
}

async function salvarRetrato(
  ctx: Ctx, personagemId: number,
  imagem: z.infer<typeof imagemRetratoSchema> | null,
): Promise<string | null> {
  const db = ctx.db<typeof schema>();
  if (!imagem) {
    await db.update(schema.characters)
      .set({ retratoBlobKey: null, retratoOrigem: "", updatedAt: new Date() })
      .where(eq(schema.characters.id, personagemId));
    return null;
  }
  const bytes = decodificarBase64(imagem.dataBase64);
  if (bytes.length === 0 || bytes.length > 8 * 1024 * 1024) {
    throw new Error("A imagem do retrato precisa ter até 8 MB.");
  }
  const extensao = imagem.mimeType === "image/png" ? "png" : imagem.mimeType === "image/webp" ? "webp" : "jpg";
  const chave = `retratos/personagem-${personagemId}-${Date.now()}.${extensao}`;
  await ctx.blobs.put(chave, bytes, { contentType: imagem.mimeType });
  await db.update(schema.characters)
    .set({ retratoBlobKey: chave, retratoOrigem: "enviado", updatedAt: new Date() })
    .where(eq(schema.characters.id, personagemId));
  return ctx.blobs.getUrl(chave);
}

// Folha de sprite animado do token (grade 4 colunas x 5 linhas, fundo
// transparente: parado, andando, ataque, golpeado e caído) — o mesmo
// sprite usado no Campo de Batalha, salvo na ficha para o jogador ver o
// design. Sem folha enviada, o painel monta um sprite chibi a partir de
// raça, classe e aparência.
async function salvarSprite(
  ctx: Ctx, personagemId: number,
  imagem: z.infer<typeof imagemRetratoSchema> | null,
): Promise<string | null> {
  const db = ctx.db<typeof schema>();
  if (!imagem) {
    await db.update(schema.characters)
      .set({ spriteBlobKey: null, spriteOrigem: "", updatedAt: new Date() })
      .where(eq(schema.characters.id, personagemId));
    return null;
  }
  const bytes = decodificarBase64(imagem.dataBase64);
  if (bytes.length === 0 || bytes.length > 8 * 1024 * 1024) {
    throw new Error("A folha de sprite precisa ter até 8 MB.");
  }
  const extensao = imagem.mimeType === "image/png" ? "png" : imagem.mimeType === "image/webp" ? "webp" : "jpg";
  const chave = `sprites/personagem-${personagemId}-${Date.now()}.${extensao}`;
  await ctx.blobs.put(chave, bytes, { contentType: imagem.mimeType });
  await db.update(schema.characters)
    .set({ spriteBlobKey: chave, spriteOrigem: "enviado", updatedAt: new Date() })
    .where(eq(schema.characters.id, personagemId));
  return ctx.blobs.getUrl(chave);
}


// Imagem gerada de um registro do Diário da Campanha (criatura do bestiário,
// momento da missão ou retrato de NPC), enviada pelo mestre como
// {dataBase64, mimeType} e guardada em blob próprio. Sem imagem, a tela
// deriva arte condizente do registro — nunca placeholder genérico.
async function salvarImagemDiario(
  ctx: Ctx, pasta: string,
  imagem: z.infer<typeof imagemRetratoSchema>,
): Promise<string> {
  const bytes = decodificarBase64(imagem.dataBase64);
  if (bytes.length === 0 || bytes.length > 8 * 1024 * 1024) {
    throw new Error("A imagem do diário precisa ter até 8 MB.");
  }
  const extensao = imagem.mimeType === "image/png" ? "png" : imagem.mimeType === "image/webp" ? "webp" : "jpg";
  const chave = `diario/${pasta}-${Date.now()}-${Math.floor(Math.random() * 1e9)}.${extensao}`;
  await ctx.blobs.put(chave, bytes, { contentType: imagem.mimeType });
  return chave;
}

async function urlImagemDiario(ctx: Ctx, chave: string | null): Promise<string | null> {
  if (!chave) return null;
  try { return await ctx.blobs.getUrl(chave); } catch { return null; }
}

const DESCRICAO_ARTE_DIARIO =
  "imagem gerada no design clássico de Tormenta em versão bem simples e limpa (traço anime simples, poucas linhas, formas claras e legíveis de longe, cores chapadas/vibrantes com sombra simples de um ou dois tons, sem pintura detalhada, sem textura e sem excesso de ornamento), fiel à criatura/NPC/cena descrita, sem texto";

const DESCRICAO_SPRITE =
  "folha de sprite animado chibi pixel-art no design da referência do jogador (cabeçudo fofo, olhos grandes e expressivos, cores vibrantes saturadas, contorno escuro, corpo pequeno e arma/ferramenta da classe bem visível; personagem original nesse espírito, condizente com raça, classe e aparência — anão barbudo continua anão, elfa continua elfa de orelhas longas), em grade uniforme de 4 colunas x 5 linhas com fundo transparente e pés alinhados na mesma base em todos os quadros: linha 1 parado/idle (respirando, piscando num quadro), linha 2 andando (ciclo de passos), linha 3 ataque (preparando, golpeando com efeito, avançando, voltando à postura), linha 4 golpeado (recuando com dor e impacto, cambaleando, segurando o lado, recuperando o equilíbrio), linha 5 caído (caindo, sentado no chão, deitado com a arma ao lado, deitado imóvel com olhos em espiral), sem texto";

export const Actions = {
  listarPersonagens: defineAction({
    description:
      "Lista o personagem principal e os aliados da campanha em mundo aberto com as fichas completas (status, atributos, perícias, história, inventário, habilidades, magias e conquistas).",
    request: z.object({}),
    response: z.object({ personagens: z.array(personagemSchema) }),
    async handler(ctx) {
      const db = ctx.db<typeof schema>();
      const [chars, skills, items, abilities, spells, achievements, wishlist, movements] = await Promise.all([
        db.select().from(schema.characters).orderBy(asc(schema.characters.sortOrder), asc(schema.characters.id)),
        db.select().from(schema.skills).orderBy(asc(schema.skills.sortOrder), asc(schema.skills.id)),
        db.select().from(schema.items).orderBy(asc(schema.items.sortOrder), asc(schema.items.id)),
        db.select().from(schema.abilities).orderBy(asc(schema.abilities.sortOrder), asc(schema.abilities.id)),
        db.select().from(schema.spells).orderBy(asc(schema.spells.circulo), asc(schema.spells.sortOrder), asc(schema.spells.id)),
        db.select().from(schema.achievements).orderBy(asc(schema.achievements.id)),
        db.select().from(schema.wishlistItems).orderBy(asc(schema.wishlistItems.id)),
        db.select().from(schema.itemMovements).orderBy(desc(schema.itemMovements.id)),
      ]);
      // Principal primeiro; dentro do mesmo papel vale a ordem do grupo
      // (sort_order) e, em empate, o id.
      const ordenados = [...chars].sort((a, b) =>
        a.papel !== b.papel
          ? (a.papel === "principal" ? -1 : 1)
          : (a.sortOrder - b.sortOrder) || (a.id - b.id),
      );
      const retratoUrls = new Map<number, string | null>();
      const spriteUrls = new Map<number, string | null>();
      await Promise.all(ordenados.map(async (c) => {
        if (!c.retratoBlobKey) retratoUrls.set(c.id, null);
        else {
          try { retratoUrls.set(c.id, await ctx.blobs.getUrl(c.retratoBlobKey)); }
          catch { retratoUrls.set(c.id, null); }
        }
        if (!c.spriteBlobKey) spriteUrls.set(c.id, null);
        else {
          try { spriteUrls.set(c.id, await ctx.blobs.getUrl(c.spriteBlobKey)); }
          catch { spriteUrls.set(c.id, null); }
        }
      }));
      return {
        personagens: ordenados.map((c) => ({
          id: c.id,
          nome: c.nome,
          papel: c.papel,
          raca: c.raca,
          classe: c.classe,
          origem: c.origem,
          devocao: c.devocao,
          caminho: c.caminho,
          alinhamento: c.alinhamento,
          tamanho: c.tamanho,
          nivel: c.nivel,
          escolhasPoderPendentes: c.escolhasPoderPendentes,
          xp: c.xp,
          xpProximoNivel: c.xpProximoNivel,
          pvAtual: c.pvAtual,
          pvMax: c.pvMax,
          pmAtual: c.pmAtual,
          pmMax: c.pmMax,
          defesa: c.defesa,
          deslocamento: c.deslocamento,
          iniciativa: c.iniciativa,
          fortitude: c.fortitude,
          reflexos: c.reflexos,
          vontade: c.vontade,
          condicoes: c.condicoes,
          dinheiroTO: c.dinheiroTO,
          forca: c.forca,
          destreza: c.destreza,
          constituicao: c.constituicao,
          inteligencia: c.inteligencia,
          sabedoria: c.sabedoria,
          carisma: c.carisma,
          aparencia: c.aparencia,
          personalidade: c.personalidade,
          vinculo: c.vinculo,
          objetivo: c.objetivo,
          historia: c.historia,
          retratoUrl: retratoUrls.get(c.id) ?? null,
          retratoOrigem: c.retratoOrigem,
          spriteUrl: spriteUrls.get(c.id) ?? null,
          spriteOrigem: c.spriteOrigem,
          pericias: skills
            .filter((s) => s.characterId === c.id)
            .map((s) => ({ id: s.id, nome: s.nome, atributo: s.atributo, bonus: s.bonus, treinada: s.treinada === 1 })),
          itens: items
            .filter((i) => i.characterId === c.id)
            .map((i) => ({
              id: i.id, nome: i.nome, categoria: i.categoria, quantidade: i.quantidade,
              peso: i.peso, valorTO: i.valorTO, equipado: i.equipado === 1,
              dano: i.dano, critico: i.critico, alcance: i.alcance, descricao: i.descricao,
            })),
          habilidades: abilities
            .filter((a) => a.characterId === c.id)
            .map((a) => ({
              id: a.id, nome: a.nome, tipo: a.tipo, descricao: a.descricao,
              custoPM: a.custoPM, status: a.status, preRequisitos: a.preRequisitos,
              parentId: a.parentId,
            })),
          magias: spells
            .filter((m) => m.characterId === c.id)
            .map((m) => ({
              id: m.id, nome: m.nome, circulo: m.circulo, escola: m.escola,
              custoPM: m.custoPM, descricao: m.descricao,
            })),
          conquistas: achievements
            .filter((a) => a.characterId === c.id)
            .map((a) => ({
              id: a.id, data: a.data, titulo: a.titulo,
              descricao: a.descricao, categoria: a.categoria,
            })),
          desejos: wishlist.filter((w) => w.characterId === c.id).map((w) => w.nome),
          movimentacoesItens: movements
            .filter((m) => m.characterId === c.id)
            .slice(0, 30)
            .map((m) => ({
              id: m.id, tipo: m.tipo, itemNome: m.itemNome,
              quantidade: m.quantidade, valorTO: m.valorTO,
              criadoEm: m.createdAt.toISOString(),
            })),
        })),
      };
    },
  }),

  criarPersonagem: defineAction({
    description:
      "Cria o personagem principal (papel 'principal') ou um aliado (papel 'aliado') com a ficha de Tormenta 20; só o nome é obrigatório. Envie 'retrato' ({dataBase64, mimeType}) com a imagem gerada do aliado no design clássico de Tormenta em versão bem simples e limpa (traço anime simples, poucas linhas, formas claras e legíveis de longe, cores chapadas/vibrantes com sombra simples de um ou dois tons, sem pintura detalhada, sem textura e sem excesso de ornamento: nada de armadura cheia de dourados/gemas/fivelas, nada de capa/manto elaborado, nada de brilho/aura exagerada; roupa e equipamento simples e direto, cabelo com poucas mechas, olhos vivos no espírito das referências clássicas; personagem original nesse espírito, sem copiar personagens das referências), em composição de coluna alta de menu de grupo JRPG: personagem grande ocupando quase toda a altura do quadro, da cintura pra cima com o cinto visível, segurando a arma/ferramenta da classe dele de forma visível na mão, cabeça perto do topo e parte de baixo escurecendo para as informações sobrepostas, fundo mínimo sem cenário — só degradê escuro azul-petróleo limpo que se mistura com o painel —, sem texto; personagem condizente com raça, classe e aparência — anão barbudo continua anão, elfa continua elfa); sem imagem, o painel monta um retrato nesse mesmo design simples a partir de raça, classe e aparência. Envie também 'sprite' ({dataBase64, mimeType}) com a " + DESCRICAO_SPRITE + ", a mesma folha usada como token animado no Campo de Batalha; sem folha, o painel monta um sprite chibi nesse design a partir de raça, classe e aparência, então aliado novo nunca nasce sem sprite.",
    request: z.object({
      nome: texto(80).min(1), ...camposPersonagem,
      retrato: imagemRetratoSchema.optional(),
      sprite: imagemRetratoSchema.optional(),
    }),
    response: okId,
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const { nome, retrato, sprite, ...resto } = args;
      const [row] = await db
        .insert(schema.characters)
        .values({ nome, ...limpar(resto) })
        .returning({ id: schema.characters.id });
      if (!row) throw new Error("Não foi possível criar o personagem.");
      // Sem imagem enviada, a ficha mostra o retrato gerado a partir de
      // raça/classe/aparência — aliado do mestre nunca nasce sem retrato.
      if (retrato) await salvarRetrato(ctx, row.id, retrato);
      // Idem para o sprite do token: sem folha enviada, o painel monta o
      // sprite chibi a partir de raça/classe/aparência.
      if (sprite) await salvarSprite(ctx, row.id, sprite);
      ctx.invalidateQueries();
      return { id: row.id };
    },
  }),

  atualizarPersonagem: defineAction({
    description:
      "Atualiza qualquer campo da ficha de um personagem ou aliado (status, atributos, história, nível, condições etc.); envie só os campos que mudaram. Aumentar o nível concede 1 escolha de poder pendente por nível ganho (escolhasPoderPendentes), que o jogador consome ao escolher uma habilidade Disponível na árvore; envie escolhasPoderPendentes explicitamente só para corrigir esse contador.",
    request: z.object({ id: z.number().int().positive(), nome: texto(80).min(1).optional(), ...camposPersonagem }),
    response: ok,
    async handler(ctx, args): Promise<z.infer<typeof ok>> {
      const atual = await buscarPersonagem(ctx, args.id);
      const db = ctx.db<typeof schema>();
      const { id, ...resto } = args;
      // Subir de nível concede 1 escolha de poder pendente por nível ganho
      // (é ela que libera pegar uma habilidade Disponível na árvore); um
      // valor explícito de escolhasPoderPendentes vence, para correção do mestre.
      const niveisGanhos = Math.max(0, (args.nivel ?? atual.nivel) - atual.nivel);
      const escolhasPoderPendentes = args.escolhasPoderPendentes
        ?? atual.escolhasPoderPendentes + niveisGanhos;
      await db
        .update(schema.characters)
        .set({ ...limpar(resto), escolhasPoderPendentes, updatedAt: new Date() })
        .where(eq(schema.characters.id, id));
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  excluirPersonagem: defineAction({
    description: "Remove um personagem ou aliado do painel junto com perícias, itens, habilidades, magias e conquistas dele.",
    request: z.object({ id: z.number().int().positive() }),
    response: ok,
    async handler(ctx, args): Promise<z.infer<typeof ok>> {
      await buscarPersonagem(ctx, args.id);
      const db = ctx.db<typeof schema>();
      await db.batch([
        db.delete(schema.skills).where(eq(schema.skills.characterId, args.id)),
        db.delete(schema.items).where(eq(schema.items.characterId, args.id)),
        db.delete(schema.abilities).where(eq(schema.abilities.characterId, args.id)),
        db.delete(schema.spells).where(eq(schema.spells.characterId, args.id)),
        db.delete(schema.achievements).where(eq(schema.achievements.characterId, args.id)),
        db.delete(schema.wishlistItems).where(eq(schema.wishlistItems.characterId, args.id)),
        db.delete(schema.itemMovements).where(eq(schema.itemMovements.characterId, args.id)),
        db.delete(schema.characters).where(eq(schema.characters.id, args.id)),
      ]);
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  ajustarStatus: defineAction({
    description:
      "Ajusta PV, PM, XP, dinheiro (TO), nível e condições de um personagem durante o jogo, por variação (pvDelta, pmDelta, xpDelta, dinheiroDelta) ou valor direto (pvAtual, pmAtual, xp, dinheiroTO); PV/PM ficam entre 0 e o máximo. Aumentar o nível concede 1 escolha de poder pendente por nível ganho.",
    request: z.object({
      id: z.number().int().positive(),
      pvDelta: inteiro(-9999, 9999).optional(),
      pmDelta: inteiro(-9999, 9999).optional(),
      xpDelta: inteiro(-1000000, 1000000).optional(),
      dinheiroDelta: z.number().min(-100000000).max(100000000).optional(),
      pvAtual: inteiro(-999, 9999).optional(),
      pmAtual: inteiro(-999, 9999).optional(),
      xp: inteiro(0, 10000000).optional(),
      dinheiroTO: z.number().min(0).max(100000000).optional(),
      nivel: inteiro(1, 20).optional(),
      condicoes: texto(500).optional(),
    }),
    response: z.object({
      pvAtual: z.number(), pmAtual: z.number(), xp: z.number(),
      dinheiroTO: z.number(), nivel: z.number(), escolhasPoderPendentes: z.number(),
    }),
    async handler(ctx, args) {
      const atual = await buscarPersonagem(ctx, args.id);
      const clamp = (v: number, max: number) => Math.max(0, max > 0 ? Math.min(v, max) : v);
      const pvAtual = clamp((args.pvAtual ?? atual.pvAtual) + (args.pvDelta ?? 0), atual.pvMax);
      const pmAtual = clamp((args.pmAtual ?? atual.pmAtual) + (args.pmDelta ?? 0), atual.pmMax);
      const xp = Math.max(0, (args.xp ?? atual.xp) + (args.xpDelta ?? 0));
      const dinheiroTO = Math.max(
        0,
        Math.round(((args.dinheiroTO ?? atual.dinheiroTO) + (args.dinheiroDelta ?? 0)) * 100) / 100,
      );
      const nivel = args.nivel ?? atual.nivel;
      const escolhasPoderPendentes = atual.escolhasPoderPendentes
        + Math.max(0, nivel - atual.nivel);
      const db = ctx.db<typeof schema>();
      await db
        .update(schema.characters)
        .set({
          pvAtual, pmAtual, xp, dinheiroTO, nivel, escolhasPoderPendentes,
          ...(args.condicoes !== undefined ? { condicoes: args.condicoes } : {}),
          updatedAt: new Date(),
        })
        .where(eq(schema.characters.id, args.id));
      ctx.invalidateQueries();
      return { pvAtual, pmAtual, xp, dinheiroTO, nivel, escolhasPoderPendentes };
    },
  }),

  adicionarPericia: defineAction({
    description: "Adiciona uma perícia (treinada ou não, com bônus total e atributo) à ficha de um personagem.",
    request: z.object({
      personagemId: z.number().int().positive(),
      nome: texto(60).min(1),
      atributo: texto(10).optional(),
      bonus: inteiro(-20, 60).optional(),
      treinada: z.boolean().optional(),
    }),
    response: okId,
    async handler(ctx, args) {
      await buscarPersonagem(ctx, args.personagemId);
      const db = ctx.db<typeof schema>();
      const [row] = await db.insert(schema.skills).values({
        characterId: args.personagemId,
        nome: args.nome,
        atributo: args.atributo ?? "",
        bonus: args.bonus ?? 0,
        treinada: args.treinada === false ? 0 : 1,
      }).returning({ id: schema.skills.id });
      if (!row) throw new Error("Não foi possível adicionar a perícia.");
      await tocar(ctx, args.personagemId);
      ctx.invalidateQueries();
      return { id: row.id };
    },
  }),

  atualizarPericia: defineAction({
    description: "Atualiza nome, atributo, bônus ou estado de treinamento de uma perícia.",
    request: z.object({
      id: z.number().int().positive(),
      nome: texto(60).min(1).optional(),
      atributo: texto(10).optional(),
      bonus: inteiro(-20, 60).optional(),
      treinada: z.boolean().optional(),
    }),
    response: ok,
    async handler(ctx, args): Promise<z.infer<typeof ok>> {
      const db = ctx.db<typeof schema>();
      const { id, treinada, ...resto } = args;
      await db.update(schema.skills).set({
        ...limpar(resto),
        ...(treinada !== undefined ? { treinada: treinada ? 1 : 0 } : {}),
      }).where(eq(schema.skills.id, id));
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  excluirPericia: defineAction({
    description: "Remove uma perícia da ficha.",
    request: z.object({ id: z.number().int().positive() }),
    response: ok,
    async handler(ctx, args): Promise<z.infer<typeof ok>> {
      const db = ctx.db<typeof schema>();
      await db.delete(schema.skills).where(eq(schema.skills.id, args.id));
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  adicionarItem: defineAction({
    description:
      "Adiciona um item ao inventário de um personagem (arma/armadura com dano, crítico e alcance; quantidade, peso em espaços de carga do Livro Básico, valor em TO — preço em T$ dividido por 10 — e se está equipado).",
    request: z.object({
      personagemId: z.number().int().positive(),
      nome: texto(100).min(1),
      categoria: categoriaItemEnum.optional(),
      quantidade: inteiro(1, 9999).optional(),
      peso: z.number().min(0).max(10000).optional(),
      valorTO: z.number().min(0).max(100000000).optional(),
      equipado: z.boolean().optional(),
      dano: texto(40).optional(),
      critico: texto(40).optional(),
      alcance: texto(40).optional(),
      descricao: texto(2000).optional(),
    }),
    response: okId,
    async handler(ctx, args) {
      await buscarPersonagem(ctx, args.personagemId);
      const db = ctx.db<typeof schema>();
      const [row] = await db.insert(schema.items).values({
        characterId: args.personagemId,
        nome: args.nome,
        categoria: args.categoria ?? "item",
        quantidade: args.quantidade ?? 1,
        peso: args.peso ?? 0,
        valorTO: args.valorTO ?? 0,
        equipado: args.equipado ? 1 : 0,
        dano: args.dano ?? "",
        critico: args.critico ?? "",
        alcance: args.alcance ?? "",
        descricao: args.descricao ?? "",
      }).returning({ id: schema.items.id });
      if (!row) throw new Error("Não foi possível adicionar o item.");
      await tocar(ctx, args.personagemId);
      ctx.invalidateQueries();
      return { id: row.id };
    },
  }),

  atualizarItem: defineAction({
    description: "Atualiza um item do inventário (quantidade, equipado, peso em espaços de carga, valor em TO, dano, crítico, alcance, descrição etc.).",
    request: z.object({
      id: z.number().int().positive(),
      nome: texto(100).min(1).optional(),
      categoria: categoriaItemEnum.optional(),
      quantidade: inteiro(0, 9999).optional(),
      peso: z.number().min(0).max(10000).optional(),
      valorTO: z.number().min(0).max(100000000).optional(),
      equipado: z.boolean().optional(),
      dano: texto(40).optional(),
      critico: texto(40).optional(),
      alcance: texto(40).optional(),
      descricao: texto(2000).optional(),
    }),
    response: ok,
    async handler(ctx, args): Promise<z.infer<typeof ok>> {
      const db = ctx.db<typeof schema>();
      const { id, equipado, ...resto } = args;
      await db.update(schema.items).set({
        ...limpar(resto),
        ...(equipado !== undefined ? { equipado: equipado ? 1 : 0 } : {}),
      }).where(eq(schema.items.id, id));
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  removerItem: defineAction({
    description:
      "Remove um item do inventário; com 'quantidade', tira só aquela quantidade (ex.: gastou uma poção) e apaga o item se zerar.",
    request: z.object({
      id: z.number().int().positive(),
      quantidade: inteiro(1, 9999).optional(),
    }),
    response: z.object({ ok: z.literal(true), restante: z.number() }),
    async handler(ctx, args): Promise<{ ok: true; restante: number }> {
      const db = ctx.db<typeof schema>();
      const [item] = await db.select().from(schema.items).where(eq(schema.items.id, args.id));
      if (!item) throw new Error("Item não encontrado no inventário.");
      const restante = args.quantidade === undefined ? 0 : item.quantidade - args.quantidade;
      if (restante <= 0) {
        await db.delete(schema.items).where(eq(schema.items.id, args.id));
      } else {
        await db.update(schema.items).set({ quantidade: restante }).where(eq(schema.items.id, args.id));
      }
      await tocar(ctx, item.characterId);
      ctx.invalidateQueries();
      return { ok: true, restante: Math.max(0, restante) };
    },
  }),

  adicionarHabilidade: defineAction({
    description:
      "Registra um poder/habilidade na ficha pelo mestre ou na criação (automáticas de classe/raça, origem, devoção, poder concedido na história; tipo classe/geral/raça/origem/devoção, status desbloqueada/disponível/bloqueada, pré-requisitos, custo em PM e parentId). NÃO é o caminho do jogador na árvore: a escolha do jogador ao subir de nível é escolherPoderDaArvore, que exige e consome uma escolha pendente.",
    request: z.object({
      personagemId: z.number().int().positive(),
      nome: texto(100).min(1),
      tipo: tipoHabilidadeEnum.optional(),
      descricao: texto(4000).optional(),
      custoPM: inteiro(0, 99).nullable().optional(),
      status: statusHabilidadeEnum.optional(),
      preRequisitos: texto(500).optional(),
      parentId: z.number().int().positive().nullable().optional(),
    }),
    response: okId,
    async handler(ctx, args) {
      await buscarPersonagem(ctx, args.personagemId);
      const db = ctx.db<typeof schema>();
      if (args.parentId != null) {
        const [pai] = await db.select().from(schema.abilities).where(eq(schema.abilities.id, args.parentId));
        if (!pai || pai.characterId !== args.personagemId) {
          throw new Error("A habilidade anterior (parentId) não pertence a este personagem.");
        }
      }
      const [row] = await db.insert(schema.abilities).values({
        characterId: args.personagemId,
        nome: args.nome,
        tipo: args.tipo ?? "classe",
        descricao: args.descricao ?? "",
        custoPM: args.custoPM ?? null,
        status: args.status ?? "disponivel",
        preRequisitos: args.preRequisitos ?? "",
        parentId: args.parentId ?? null,
      }).returning({ id: schema.abilities.id });
      if (!row) throw new Error("Não foi possível adicionar a habilidade.");
      await tocar(ctx, args.personagemId);
      ctx.invalidateQueries();
      return { id: row.id };
    },
  }),

  atualizarHabilidade: defineAction({
    description: "Atualiza uma habilidade da árvore (nome, tipo, descrição, custo em PM, status, pré-requisitos ou nó anterior).",
    request: z.object({
      id: z.number().int().positive(),
      nome: texto(100).min(1).optional(),
      tipo: tipoHabilidadeEnum.optional(),
      descricao: texto(4000).optional(),
      custoPM: inteiro(0, 99).nullable().optional(),
      status: statusHabilidadeEnum.optional(),
      preRequisitos: texto(500).optional(),
      parentId: z.number().int().positive().nullable().optional(),
    }),
    response: ok,
    async handler(ctx, args): Promise<z.infer<typeof ok>> {
      const db = ctx.db<typeof schema>();
      const { id, ...resto } = args;
      if (resto.parentId != null && resto.parentId === id) {
        throw new Error("Uma habilidade não pode ser pré-requisito de si mesma.");
      }
      await db.update(schema.abilities).set(limpar(resto)).where(eq(schema.abilities.id, id));
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  desbloquearHabilidade: defineAction({
    description: "Marca uma habilidade já registrada na ficha como desbloqueada, pelo mestre (ex.: poder concedido na história). A escolha do jogador na árvore é escolherPoderDaArvore, que exige e consome uma escolha pendente.",
    request: z.object({ id: z.number().int().positive() }),
    response: ok,
    async handler(ctx, args): Promise<z.infer<typeof ok>> {
      const db = ctx.db<typeof schema>();
      const [hab] = await db.select().from(schema.abilities).where(eq(schema.abilities.id, args.id));
      if (!hab) throw new Error("Habilidade não encontrada na árvore.");
      await db.update(schema.abilities).set({ status: "desbloqueada" }).where(eq(schema.abilities.id, args.id));
      await tocar(ctx, hab.characterId);
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  escolherPoderDaArvore: defineAction({
    description:
      "Escolha do JOGADOR na árvore de habilidades: só funciona se o personagem tiver escolha de poder pendente (1 por nível ganho, ainda não usada) e consome uma ao registrar a habilidade Disponível escolhida como desbloqueada na ficha. Sem escolha pendente, cumprir os requisitos não dá a habilidade — ela só poderá ser escolhida ao subir de nível.",
    request: z.object({
      personagemId: z.number().int().positive(),
      nome: texto(100).min(1),
      tipo: tipoHabilidadeEnum.optional(),
      descricao: texto(4000).optional(),
      custoPM: inteiro(0, 99).nullable().optional(),
      preRequisitos: texto(500).optional(),
      parentId: z.number().int().positive().nullable().optional(),
      fichaId: z.number().int().positive().nullable().optional(),
      repetivel: z.boolean().optional(),
    }),
    response: z.object({ id: z.number(), escolhasPoderPendentes: z.number() }),
    async handler(ctx, args) {
      const personagem = await buscarPersonagem(ctx, args.personagemId);
      if (personagem.escolhasPoderPendentes <= 0) {
        throw new Error(
          "Sem escolha de poder pendente: você cumpre os requisitos, mas só poderá escolher esta habilidade ao subir de nível.",
        );
      }
      const db = ctx.db<typeof schema>();
      const existentes = await db.select().from(schema.abilities)
        .where(eq(schema.abilities.characterId, args.personagemId));
      const jaTem = existentes.some(
        (a) => a.nome === args.nome && a.status === "desbloqueada",
      );
      if (jaTem && !args.repetivel) {
        throw new Error("Você já tem esta habilidade na ficha.");
      }
      if (args.parentId != null) {
        const pai = existentes.find((a) => a.id === args.parentId);
        if (!pai) throw new Error("A habilidade anterior (parentId) não pertence a este personagem.");
      }
      const restantes = personagem.escolhasPoderPendentes - 1;
      const consumir = db.update(schema.characters)
        .set({ escolhasPoderPendentes: restantes, updatedAt: new Date() })
        .where(eq(schema.characters.id, args.personagemId));
      let id: number;
      const registrada = args.fichaId != null
        ? existentes.find((a) => a.id === args.fichaId)
        : undefined;
      if (registrada && registrada.status === "disponivel" && !jaTem) {
        id = registrada.id;
        await db.batch([
          db.update(schema.abilities).set({ status: "desbloqueada" })
            .where(eq(schema.abilities.id, registrada.id)),
          consumir,
        ]);
      } else {
        const [row] = await db.insert(schema.abilities).values({
          characterId: args.personagemId,
          nome: args.nome,
          tipo: args.tipo ?? "classe",
          descricao: args.descricao ?? "",
          custoPM: args.custoPM ?? null,
          status: "desbloqueada",
          preRequisitos: args.preRequisitos ?? "",
          parentId: args.parentId ?? null,
        }).returning({ id: schema.abilities.id });
        if (!row) throw new Error("Não foi possível registrar a habilidade escolhida.");
        id = row.id;
        await consumir;
      }
      ctx.invalidateQueries();
      return { id, escolhasPoderPendentes: restantes };
    },
  }),

  excluirHabilidade: defineAction({
    description: "Remove uma habilidade da árvore; os nós ligados a ela viram raízes da árvore.",
    request: z.object({ id: z.number().int().positive() }),
    response: ok,
    async handler(ctx, args): Promise<z.infer<typeof ok>> {
      const db = ctx.db<typeof schema>();
      await db.batch([
        db.update(schema.abilities).set({ parentId: null }).where(eq(schema.abilities.parentId, args.id)),
        db.delete(schema.abilities).where(eq(schema.abilities.id, args.id)),
      ]);
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  adicionarMagia: defineAction({
    description: "Adiciona uma magia conhecida ao personagem (círculo, escola, custo em PM e descrição).",
    request: z.object({
      personagemId: z.number().int().positive(),
      nome: texto(100).min(1),
      circulo: inteiro(1, 5).optional(),
      escola: texto(60).optional(),
      custoPM: inteiro(0, 99).optional(),
      descricao: texto(4000).optional(),
    }),
    response: okId,
    async handler(ctx, args) {
      await buscarPersonagem(ctx, args.personagemId);
      const db = ctx.db<typeof schema>();
      const [row] = await db.insert(schema.spells).values({
        characterId: args.personagemId,
        nome: args.nome,
        circulo: args.circulo ?? 1,
        escola: args.escola ?? "",
        custoPM: args.custoPM ?? 1,
        descricao: args.descricao ?? "",
      }).returning({ id: schema.spells.id });
      if (!row) throw new Error("Não foi possível adicionar a magia.");
      await tocar(ctx, args.personagemId);
      ctx.invalidateQueries();
      return { id: row.id };
    },
  }),

  atualizarMagia: defineAction({
    description: "Atualiza uma magia conhecida (nome, círculo, escola, custo em PM ou descrição).",
    request: z.object({
      id: z.number().int().positive(),
      nome: texto(100).min(1).optional(),
      circulo: inteiro(1, 5).optional(),
      escola: texto(60).optional(),
      custoPM: inteiro(0, 99).optional(),
      descricao: texto(4000).optional(),
    }),
    response: ok,
    async handler(ctx, args): Promise<z.infer<typeof ok>> {
      const db = ctx.db<typeof schema>();
      const { id, ...resto } = args;
      await db.update(schema.spells).set(limpar(resto)).where(eq(schema.spells.id, id));
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  excluirMagia: defineAction({
    description: "Remove uma magia conhecida da ficha.",
    request: z.object({ id: z.number().int().positive() }),
    response: ok,
    async handler(ctx, args): Promise<z.infer<typeof ok>> {
      const db = ctx.db<typeof schema>();
      await db.delete(schema.spells).where(eq(schema.spells.id, args.id));
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  registrarConquista: defineAction({
    description:
      "Registra uma conquista no histórico do personagem (missão concluída, criatura derrotada, nível alcançado, item lendário, reputação), com data do mundo de Arton, título e descrição.",
    request: z.object({
      personagemId: z.number().int().positive(),
      titulo: texto(140).min(1),
      data: texto(60).optional(),
      descricao: texto(4000).optional(),
      categoria: categoriaConquistaEnum.optional(),
    }),
    response: okId,
    async handler(ctx, args) {
      await buscarPersonagem(ctx, args.personagemId);
      const db = ctx.db<typeof schema>();
      const [row] = await db.insert(schema.achievements).values({
        characterId: args.personagemId,
        titulo: args.titulo,
        data: args.data ?? "",
        descricao: args.descricao ?? "",
        categoria: args.categoria ?? "outro",
      }).returning({ id: schema.achievements.id });
      if (!row) throw new Error("Não foi possível registrar a conquista.");
      await tocar(ctx, args.personagemId);
      ctx.invalidateQueries();
      return { id: row.id };
    },
  }),

  atualizarConquista: defineAction({
    description: "Atualiza uma conquista do histórico (data, título, descrição ou categoria).",
    request: z.object({
      id: z.number().int().positive(),
      titulo: texto(140).min(1).optional(),
      data: texto(60).optional(),
      descricao: texto(4000).optional(),
      categoria: categoriaConquistaEnum.optional(),
    }),
    response: ok,
    async handler(ctx, args): Promise<z.infer<typeof ok>> {
      const db = ctx.db<typeof schema>();
      const { id, ...resto } = args;
      await db.update(schema.achievements).set(limpar(resto)).where(eq(schema.achievements.id, id));
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  excluirConquista: defineAction({
    description: "Remove uma conquista do histórico.",
    request: z.object({ id: z.number().int().positive() }),
    response: ok,
    async handler(ctx, args): Promise<z.infer<typeof ok>> {
      const db = ctx.db<typeof schema>();
      await db.delete(schema.achievements).where(eq(schema.achievements.id, args.id));
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  definirRetrato: defineAction({
    description:
      "Define ou troca a foto/retrato de um personagem ou aliado a partir de uma imagem enviada ({dataBase64, mimeType}) — retrato gerado pelo mestre segue o design clássico de Tormenta em versão bem simples e limpa (traço anime simples, poucas linhas, formas claras e legíveis de longe, cores chapadas/vibrantes com sombra simples de um ou dois tons, sem pintura detalhada, sem textura e sem excesso de ornamento: nada de armadura cheia de dourados/gemas/fivelas, nada de capa/manto elaborado, nada de brilho/aura exagerada; roupa e equipamento simples e direto, cabelo com poucas mechas, olhos vivos no espírito das referências clássicas; personagem original nesse espírito, sem copiar personagens das referências), em composição de coluna alta de menu de grupo JRPG: personagem grande ocupando quase toda a altura do quadro, da cintura pra cima com o cinto visível, segurando a arma/ferramenta da classe dele de forma visível na mão, cabeça perto do topo e parte de baixo escurecendo para as informações sobrepostas, fundo mínimo sem cenário — só degradê escuro azul-petróleo limpo —, sem texto, personagem condizente com raça, classe e aparência); foto enviada pelo jogador tem prioridade e fica intocada; com imagem null, volta ao retrato simples gerado a partir de raça, classe e aparência.",
    request: z.object({
      id: z.number().int().positive(),
      imagem: imagemRetratoSchema.nullable(),
    }),
    response: z.object({ retratoUrl: z.string().nullable() }),
    async handler(ctx, args) {
      await buscarPersonagem(ctx, args.id);
      const retratoUrl = await salvarRetrato(ctx, args.id, args.imagem);
      ctx.invalidateQueries();
      return { retratoUrl };
    },
  }),

  definirSprite: defineAction({
    description:
      "Define ou troca a folha de sprite animado do token de um personagem ou aliado a partir de uma imagem enviada ({dataBase64, mimeType}) — " + DESCRICAO_SPRITE + ", a mesma folha usada como token no Campo de Batalha e exibida animada na ficha (parado, andando, ataque, golpeado e caído); com imagem null, volta ao sprite chibi montado a partir de raça, classe e aparência. Não mexe no retrato grande nem na foto do jogador.",
    request: z.object({
      id: z.number().int().positive(),
      imagem: imagemRetratoSchema.nullable(),
    }),
    response: z.object({ spriteUrl: z.string().nullable() }),
    async handler(ctx, args) {
      await buscarPersonagem(ctx, args.id);
      const spriteUrl = await salvarSprite(ctx, args.id, args.imagem);
      ctx.invalidateQueries();
      return { spriteUrl };
    },
  }),

  alternarDesejoItem: defineAction({
    description:
      "Marca ou desmarca um item da Wiki na lista de desejos/planejamento do personagem; não adiciona ao inventário nem altera dinheiro.",
    request: z.object({
      personagemId: z.number().int().positive(),
      nome: texto(100).min(1),
    }),
    response: z.object({ planejado: z.boolean() }),
    async handler(ctx, args) {
      await buscarPersonagem(ctx, args.personagemId);
      const db = ctx.db<typeof schema>();
      const [existente] = await db.select().from(schema.wishlistItems).where(and(
        eq(schema.wishlistItems.characterId, args.personagemId),
        eq(schema.wishlistItems.nome, args.nome),
      ));
      if (existente) {
        await db.delete(schema.wishlistItems).where(eq(schema.wishlistItems.id, existente.id));
        ctx.invalidateQueries();
        return { planejado: false };
      }
      await db.insert(schema.wishlistItems).values({
        characterId: args.personagemId,
        nome: args.nome,
      });
      ctx.invalidateQueries();
      return { planejado: true };
    },
  }),

  venderItem: defineAction({
    description:
      "Vende uma quantidade de um item que já está no inventário pela metade do valor registrado, credita o dinheiro e registra a venda; não cria itens novos.",
    request: z.object({
      id: z.number().int().positive(),
      quantidade: inteiro(1, 9999).optional(),
    }),
    response: z.object({
      ok: z.literal(true), restante: z.number(), recebidoTO: z.number(), dinheiroTO: z.number(),
    }),
    async handler(ctx, args): Promise<{ ok: true; restante: number; recebidoTO: number; dinheiroTO: number }> {
      const db = ctx.db<typeof schema>();
      const [item] = await db.select().from(schema.items).where(eq(schema.items.id, args.id));
      if (!item) throw new Error("Item não encontrado no inventário.");
      const quantidade = args.quantidade ?? 1;
      if (quantidade > item.quantidade) throw new Error("Quantidade maior do que a que está no inventário.");
      const personagem = await buscarPersonagem(ctx, item.characterId);
      const recebidoTO = Math.round((item.valorTO * quantidade / 2) * 100) / 100;
      const dinheiroTO = Math.round((personagem.dinheiroTO + recebidoTO) * 100) / 100;
      const restante = item.quantidade - quantidade;
      const itemStmt = restante <= 0
        ? db.delete(schema.items).where(eq(schema.items.id, args.id))
        : db.update(schema.items).set({ quantidade: restante }).where(eq(schema.items.id, args.id));
      await db.batch([
        itemStmt,
        db.update(schema.characters)
          .set({ dinheiroTO, updatedAt: new Date() })
          .where(eq(schema.characters.id, item.characterId)),
        db.insert(schema.itemMovements).values({
          characterId: item.characterId, tipo: "venda", itemNome: item.nome,
          quantidade, valorTO: recebidoTO,
        }),
      ]);
      ctx.invalidateQueries();
      return { ok: true, restante: Math.max(0, restante), recebidoTO, dinheiroTO };
    },
  }),

  descartarItem: defineAction({
    description:
      "Descarta uma quantidade de um item que já está no inventário, sem creditar dinheiro, e registra o descarte.",
    request: z.object({
      id: z.number().int().positive(),
      quantidade: inteiro(1, 9999).optional(),
    }),
    response: z.object({ ok: z.literal(true), restante: z.number() }),
    async handler(ctx, args): Promise<{ ok: true; restante: number }> {
      const db = ctx.db<typeof schema>();
      const [item] = await db.select().from(schema.items).where(eq(schema.items.id, args.id));
      if (!item) throw new Error("Item não encontrado no inventário.");
      const quantidade = args.quantidade ?? 1;
      if (quantidade > item.quantidade) throw new Error("Quantidade maior do que a que está no inventário.");
      const restante = item.quantidade - quantidade;
      const itemStmt = restante <= 0
        ? db.delete(schema.items).where(eq(schema.items.id, args.id))
        : db.update(schema.items).set({ quantidade: restante }).where(eq(schema.items.id, args.id));
      await db.batch([
        itemStmt,
        db.insert(schema.itemMovements).values({
          characterId: item.characterId, tipo: "descarte", itemNome: item.nome,
          quantidade, valorTO: 0,
        }),
      ]);
      await tocar(ctx, item.characterId);
      ctx.invalidateQueries();
      return { ok: true, restante: Math.max(0, restante) };
    },
  }),

  listarDiario: defineAction({
    description:
      "Lista o Diário da Campanha do grupo: criaturas encontradas (bestiário), missões (completas, em andamento e falhadas, com imagem do momento), histórico de batalhas e NPCs encontrados. Somente leitura na tela; o mestre registra pelas ações registrarCriatura, registrarMissao, registrarBatalha e registrarNpc.",
    request: z.object({}),
    response: z.object({
      criaturas: z.array(criaturaDiarioSchema),
      missoes: z.array(missaoDiarioSchema),
      batalhas: z.array(batalhaDiarioSchema),
      npcs: z.array(npcDiarioSchema),
    }),
    async handler(ctx) {
      const db = ctx.db<typeof schema>();
      const [criaturas, missoes, batalhas, npcs] = await Promise.all([
        db.select().from(schema.diaryCreatures)
          .orderBy(asc(schema.diaryCreatures.sortOrder), asc(schema.diaryCreatures.id)),
        db.select().from(schema.diaryMissions)
          .orderBy(asc(schema.diaryMissions.sortOrder), asc(schema.diaryMissions.id)),
        db.select().from(schema.diaryBattles)
          .orderBy(asc(schema.diaryBattles.sortOrder), asc(schema.diaryBattles.id)),
        db.select().from(schema.diaryNpcs)
          .orderBy(asc(schema.diaryNpcs.sortOrder), asc(schema.diaryNpcs.id)),
      ]);
      return {
        criaturas: await Promise.all(criaturas.map(async (c) => ({
          id: c.id, nome: c.nome, tipo: c.tipo, nd: c.nd, local: c.local,
          dataCampanha: c.dataCampanha, enfrentadas: c.enfrentadas,
          derrotadas: c.derrotadas, notas: c.notas,
          imagemUrl: await urlImagemDiario(ctx, c.imagemBlobKey), teste: c.teste === 1,
        }))),
        missoes: await Promise.all(missoes.map(async (m) => ({
          id: m.id, titulo: m.titulo, status: m.status, contratante: m.contratante,
          lugar: m.lugar, recompensa: m.recompensa, dataCampanha: m.dataCampanha,
          resumo: m.resumo, momento: m.momento,
          imagemUrl: await urlImagemDiario(ctx, m.imagemBlobKey), teste: m.teste === 1,
        }))),
        batalhas: await Promise.all(batalhas.map(async (b) => ({
          id: b.id, nome: b.nome, cenario: b.cenario, participantes: b.participantes,
          resultado: b.resultado, rodadas: b.rodadas, xp: b.xp, loot: b.loot,
          dataCampanha: b.dataCampanha, resumo: b.resumo,
          imagemUrl: await urlImagemDiario(ctx, b.imagemBlobKey), teste: b.teste === 1,
        }))),
        npcs: await Promise.all(npcs.map(async (n) => ({
          id: n.id, nome: n.nome, quemE: n.quemE, onde: n.onde, relacao: n.relacao,
          ultimaVezVisto: n.ultimaVezVisto, notas: n.notas,
          imagemUrl: await urlImagemDiario(ctx, n.imagemBlobKey), teste: n.teste === 1,
        }))),
      };
    },
  }),

  registrarCriatura: defineAction({
    description:
      "Registra no bestiário do Diário da Campanha uma criatura que o grupo encontrou: nome, tipo, ND, onde e quando (data da campanha) foi encontrada, quantas foram enfrentadas/derrotadas e notas só do que o grupo aprendeu vendo/lutando (sem spoiler do que não viram). Envie 'imagem' ({dataBase64, mimeType}) com a " + DESCRICAO_ARTE_DIARIO + " — retrato/sprite do combate serve; sem imagem, a tela deriva arte condizente com nome e tipo. Se a criatura já estiver no bestiário, use atualizarCriatura somando enfrentadas/derrotadas em vez de duplicar.",
    request: z.object({
      nome: texto(100).min(1),
      tipo: texto(80).optional(),
      nd: texto(20).optional(),
      local: texto(160).optional(),
      dataCampanha: texto(80).optional(),
      enfrentadas: inteiro(0, 9999).optional(),
      derrotadas: inteiro(0, 9999).optional(),
      notas: texto(4000).optional(),
      teste: z.boolean().optional(),
      imagem: imagemRetratoSchema.optional(),
    }),
    response: okId,
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const imagemBlobKey = args.imagem ? await salvarImagemDiario(ctx, "criatura", args.imagem) : null;
      const [ultimo] = await db.select({ sortOrder: schema.diaryCreatures.sortOrder })
        .from(schema.diaryCreatures).orderBy(desc(schema.diaryCreatures.sortOrder));
      const [row] = await db.insert(schema.diaryCreatures).values({
        nome: args.nome, tipo: args.tipo ?? "", nd: args.nd ?? "",
        local: args.local ?? "", dataCampanha: args.dataCampanha ?? "",
        enfrentadas: args.enfrentadas ?? 1, derrotadas: args.derrotadas ?? 0,
        notas: args.notas ?? "", imagemBlobKey, teste: args.teste ? 1 : 0,
        sortOrder: (ultimo?.sortOrder ?? 0) + 1,
      }).returning({ id: schema.diaryCreatures.id });
      if (!row) throw new Error("Não foi possível registrar a criatura no bestiário.");
      ctx.invalidateQueries();
      return { id: row.id };
    },
  }),

  atualizarCriatura: defineAction({
    description:
      "Atualiza uma criatura do bestiário (tipo, ND, local, data, enfrentadas, derrotadas ou notas do que o grupo aprendeu); 'imagem' troca a arte e imagem null volta à arte derivada.",
    request: z.object({
      id: z.number().int().positive(),
      nome: texto(100).min(1).optional(),
      tipo: texto(80).optional(),
      nd: texto(20).optional(),
      local: texto(160).optional(),
      dataCampanha: texto(80).optional(),
      enfrentadas: inteiro(0, 9999).optional(),
      derrotadas: inteiro(0, 9999).optional(),
      notas: texto(4000).optional(),
      teste: z.boolean().optional(),
      imagem: imagemRetratoSchema.nullable().optional(),
    }),
    response: ok,
    async handler(ctx, args): Promise<z.infer<typeof ok>> {
      const db = ctx.db<typeof schema>();
      const { id, imagem, teste, ...resto } = args;
      await db.update(schema.diaryCreatures).set({
        ...limpar(resto),
        ...(teste !== undefined ? { teste: teste ? 1 : 0 } : {}),
        ...(imagem !== undefined
          ? { imagemBlobKey: imagem ? await salvarImagemDiario(ctx, "criatura", imagem) : null }
          : {}),
        updatedAt: new Date(),
      }).where(eq(schema.diaryCreatures.id, id));
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  excluirCriatura: defineAction({
    description: "Remove uma criatura do bestiário do Diário da Campanha.",
    request: z.object({ id: z.number().int().positive() }),
    response: ok,
    async handler(ctx, args): Promise<z.infer<typeof ok>> {
      const db = ctx.db<typeof schema>();
      await db.delete(schema.diaryCreatures).where(eq(schema.diaryCreatures.id, args.id));
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  registrarMissao: defineAction({
    description:
      "Registra uma missão no Diário da Campanha (status completa/em_andamento/falhada, contratante, lugar, recompensa, data da campanha, resumo e 'momento', a legenda da cena marcante). Envie 'imagem' ({dataBase64, mimeType}) com a " + DESCRICAO_ARTE_DIARIO + " de um momento marcante da missão, com os personagens do grupo fiéis às artes do painel; sem imagem, a tela deriva uma cena condizente com o lugar. Ao concluir uma missão em andamento, use atualizarMissao mudando o status e enviando a imagem do momento final.",
    request: z.object({
      titulo: texto(160).min(1),
      status: statusMissaoEnum.optional(),
      contratante: texto(160).optional(),
      lugar: texto(160).optional(),
      recompensa: texto(300).optional(),
      dataCampanha: texto(80).optional(),
      resumo: texto(6000).optional(),
      momento: texto(500).optional(),
      teste: z.boolean().optional(),
      imagem: imagemRetratoSchema.optional(),
    }),
    response: okId,
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const imagemBlobKey = args.imagem ? await salvarImagemDiario(ctx, "missao", args.imagem) : null;
      const [ultimo] = await db.select({ sortOrder: schema.diaryMissions.sortOrder })
        .from(schema.diaryMissions).orderBy(desc(schema.diaryMissions.sortOrder));
      const [row] = await db.insert(schema.diaryMissions).values({
        titulo: args.titulo, status: args.status ?? "em_andamento",
        contratante: args.contratante ?? "", lugar: args.lugar ?? "",
        recompensa: args.recompensa ?? "", dataCampanha: args.dataCampanha ?? "",
        resumo: args.resumo ?? "", momento: args.momento ?? "",
        imagemBlobKey, teste: args.teste ? 1 : 0,
        sortOrder: (ultimo?.sortOrder ?? 0) + 1,
      }).returning({ id: schema.diaryMissions.id });
      if (!row) throw new Error("Não foi possível registrar a missão no diário.");
      ctx.invalidateQueries();
      return { id: row.id };
    },
  }),

  atualizarMissao: defineAction({
    description:
      "Atualiza uma missão do Diário da Campanha (status, contratante, lugar, recompensa, data, resumo ou legenda do momento); 'imagem' troca a imagem do momento e imagem null volta à cena derivada.",
    request: z.object({
      id: z.number().int().positive(),
      titulo: texto(160).min(1).optional(),
      status: statusMissaoEnum.optional(),
      contratante: texto(160).optional(),
      lugar: texto(160).optional(),
      recompensa: texto(300).optional(),
      dataCampanha: texto(80).optional(),
      resumo: texto(6000).optional(),
      momento: texto(500).optional(),
      teste: z.boolean().optional(),
      imagem: imagemRetratoSchema.nullable().optional(),
    }),
    response: ok,
    async handler(ctx, args): Promise<z.infer<typeof ok>> {
      const db = ctx.db<typeof schema>();
      const { id, imagem, teste, ...resto } = args;
      await db.update(schema.diaryMissions).set({
        ...limpar(resto),
        ...(teste !== undefined ? { teste: teste ? 1 : 0 } : {}),
        ...(imagem !== undefined
          ? { imagemBlobKey: imagem ? await salvarImagemDiario(ctx, "missao", imagem) : null }
          : {}),
        updatedAt: new Date(),
      }).where(eq(schema.diaryMissions.id, id));
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  excluirMissao: defineAction({
    description: "Remove uma missão do Diário da Campanha.",
    request: z.object({ id: z.number().int().positive() }),
    response: ok,
    async handler(ctx, args): Promise<z.infer<typeof ok>> {
      const db = ctx.db<typeof schema>();
      await db.delete(schema.diaryMissions).where(eq(schema.diaryMissions.id, args.id));
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  registrarBatalha: defineAction({
    description:
      "Registra uma batalha no histórico do Diário da Campanha: nome, cenário, participantes, resultado (vitoria/derrota/fuga/em_andamento/interrompida), rodadas, XP e loot ganhos, data da campanha e resumo do que aconteceu. Envie 'imagem' ({dataBase64, mimeType}) com a capa/arte da cena da batalha (" + DESCRICAO_ARTE_DIARIO + "); sem imagem, a tela deriva arte condizente com o nome. Ao montar um confronto, registre como em_andamento e feche com atualizarBatalha quando terminar.",
    request: z.object({
      nome: texto(160).min(1),
      cenario: texto(200).optional(),
      participantes: texto(500).optional(),
      resultado: resultadoBatalhaEnum.optional(),
      rodadas: inteiro(0, 999).nullable().optional(),
      xp: texto(120).optional(),
      loot: texto(500).optional(),
      dataCampanha: texto(80).optional(),
      resumo: texto(4000).optional(),
      teste: z.boolean().optional(),
      imagem: imagemRetratoSchema.optional(),
    }),
    response: okId,
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const imagemBlobKey = args.imagem ? await salvarImagemDiario(ctx, "batalha", args.imagem) : null;
      const [ultimo] = await db.select({ sortOrder: schema.diaryBattles.sortOrder })
        .from(schema.diaryBattles).orderBy(desc(schema.diaryBattles.sortOrder));
      const [row] = await db.insert(schema.diaryBattles).values({
        nome: args.nome, cenario: args.cenario ?? "",
        participantes: args.participantes ?? "",
        resultado: args.resultado ?? "em_andamento",
        rodadas: args.rodadas ?? null, xp: args.xp ?? "", loot: args.loot ?? "",
        dataCampanha: args.dataCampanha ?? "", resumo: args.resumo ?? "",
        imagemBlobKey, teste: args.teste ? 1 : 0,
        sortOrder: (ultimo?.sortOrder ?? 0) + 1,
      }).returning({ id: schema.diaryBattles.id });
      if (!row) throw new Error("Não foi possível registrar a batalha no diário.");
      ctx.invalidateQueries();
      return { id: row.id };
    },
  }),

  atualizarBatalha: defineAction({
    description:
      "Atualiza uma batalha do histórico (resultado ao terminar o confronto, rodadas, XP, loot, cenário, participantes, data ou resumo); 'imagem' troca a capa/arte da batalha e imagem null volta à arte derivada.",
    request: z.object({
      id: z.number().int().positive(),
      nome: texto(160).min(1).optional(),
      cenario: texto(200).optional(),
      participantes: texto(500).optional(),
      resultado: resultadoBatalhaEnum.optional(),
      rodadas: inteiro(0, 999).nullable().optional(),
      xp: texto(120).optional(),
      loot: texto(500).optional(),
      dataCampanha: texto(80).optional(),
      resumo: texto(4000).optional(),
      teste: z.boolean().optional(),
      imagem: imagemRetratoSchema.nullable().optional(),
    }),
    response: ok,
    async handler(ctx, args): Promise<z.infer<typeof ok>> {
      const db = ctx.db<typeof schema>();
      const { id, teste, imagem, ...resto } = args;
      await db.update(schema.diaryBattles).set({
        ...limpar(resto),
        ...(teste !== undefined ? { teste: teste ? 1 : 0 } : {}),
        ...(imagem !== undefined
          ? { imagemBlobKey: imagem ? await salvarImagemDiario(ctx, "batalha", imagem) : null }
          : {}),
        updatedAt: new Date(),
      }).where(eq(schema.diaryBattles.id, id));
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  excluirBatalha: defineAction({
    description: "Remove uma batalha do histórico do Diário da Campanha.",
    request: z.object({ id: z.number().int().positive() }),
    response: ok,
    async handler(ctx, args): Promise<z.infer<typeof ok>> {
      const db = ctx.db<typeof schema>();
      await db.delete(schema.diaryBattles).where(eq(schema.diaryBattles.id, args.id));
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  registrarNpc: defineAction({
    description:
      "Registra um NPC encontrado pelo grupo no Diário da Campanha: nome, quem é, onde foi encontrado, relação/reputação com o grupo, última vez visto e notas só do que o grupo sabe (sem spoiler). Envie 'imagem' ({dataBase64, mimeType}) com a " + DESCRICAO_ARTE_DIARIO + " como retrato distinto dele (da cintura pra cima, fundo escuro limpo); sem imagem, a tela deriva um retrato condizente com quem ele é.",
    request: z.object({
      nome: texto(100).min(1),
      quemE: texto(300).optional(),
      onde: texto(200).optional(),
      relacao: texto(200).optional(),
      ultimaVezVisto: texto(160).optional(),
      notas: texto(4000).optional(),
      teste: z.boolean().optional(),
      imagem: imagemRetratoSchema.optional(),
    }),
    response: okId,
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const imagemBlobKey = args.imagem ? await salvarImagemDiario(ctx, "npc", args.imagem) : null;
      const [ultimo] = await db.select({ sortOrder: schema.diaryNpcs.sortOrder })
        .from(schema.diaryNpcs).orderBy(desc(schema.diaryNpcs.sortOrder));
      const [row] = await db.insert(schema.diaryNpcs).values({
        nome: args.nome, quemE: args.quemE ?? "", onde: args.onde ?? "",
        relacao: args.relacao ?? "", ultimaVezVisto: args.ultimaVezVisto ?? "",
        notas: args.notas ?? "", imagemBlobKey, teste: args.teste ? 1 : 0,
        sortOrder: (ultimo?.sortOrder ?? 0) + 1,
      }).returning({ id: schema.diaryNpcs.id });
      if (!row) throw new Error("Não foi possível registrar o NPC no diário.");
      ctx.invalidateQueries();
      return { id: row.id };
    },
  }),

  atualizarNpc: defineAction({
    description:
      "Atualiza um NPC do Diário da Campanha (quem é, onde, relação/reputação com o grupo, última vez visto ou notas); 'imagem' troca o retrato e imagem null volta ao retrato derivado.",
    request: z.object({
      id: z.number().int().positive(),
      nome: texto(100).min(1).optional(),
      quemE: texto(300).optional(),
      onde: texto(200).optional(),
      relacao: texto(200).optional(),
      ultimaVezVisto: texto(160).optional(),
      notas: texto(4000).optional(),
      teste: z.boolean().optional(),
      imagem: imagemRetratoSchema.nullable().optional(),
    }),
    response: ok,
    async handler(ctx, args): Promise<z.infer<typeof ok>> {
      const db = ctx.db<typeof schema>();
      const { id, imagem, teste, ...resto } = args;
      await db.update(schema.diaryNpcs).set({
        ...limpar(resto),
        ...(teste !== undefined ? { teste: teste ? 1 : 0 } : {}),
        ...(imagem !== undefined
          ? { imagemBlobKey: imagem ? await salvarImagemDiario(ctx, "npc", imagem) : null }
          : {}),
        updatedAt: new Date(),
      }).where(eq(schema.diaryNpcs.id, id));
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  excluirNpc: defineAction({
    description: "Remove um NPC do Diário da Campanha.",
    request: z.object({ id: z.number().int().positive() }),
    response: ok,
    async handler(ctx, args): Promise<z.infer<typeof ok>> {
      const db = ctx.db<typeof schema>();
      await db.delete(schema.diaryNpcs).where(eq(schema.diaryNpcs.id, args.id));
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),
} satisfies ActionsModule;
