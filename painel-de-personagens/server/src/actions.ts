// Painel de Personagens — Mundo Aberto (Tormenta 20).
// Começa vazio: o mestre cria o personagem principal e os aliados quando a
// campanha começar e atualiza as fichas durante o jogo pelas ações abaixo
// (criar/atualizar personagem, ajustar PV/PM/XP/TO, itens, habilidades,
// magias, perícias e conquistas). A tela usa as mesmas ações.

import { defineAction, z, type ActionsModule, type Ctx } from "@hatch/space-sdk";
import { and, asc, desc, eq, inArray } from "drizzle-orm";
import type { BatchItem } from "drizzle-orm/batch";
import * as schema from "./schema";
import {
  montarItensCatalogoCriacao, montarPlanoCriacao, normalizarTexto,
  type DadosItensBrutos, type DadosRegrasCriacao,
  type EntradaCriacaoPersonagem,
} from "./criacao-regras";
import {
  efeitoDoCatalogo, efeitoPorNome,
  type CategoriaEfeito, type DuracaoTipo, type EfeitoCatalogo,
} from "./efeitos-catalogo";
import { gerarEstoqueLoja, ROTULO_TIPO_LOJA } from "./loja";
import regrasCatalogoJson from "../../client/src/dados/catalogo-regras.json" with { type: "json" };
import itensCatalogoJson from "../../client/src/dados/catalogo-itens.json" with { type: "json" };

const REGRAS_CRIACAO = regrasCatalogoJson as unknown as DadosRegrasCriacao;
const ITENS_CRIACAO = montarItensCatalogoCriacao(
  itensCatalogoJson as unknown as DadosItensBrutos,
);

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
  sexo: texto(60).optional(),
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

// Criação estruturada e validada pelas regras do livro. É obrigatória em
// criarPersonagem: sem ela não há como provar compra de atributos por
// pontos, perícias por fonte, poderes/magias legais e equipamento inicial
// dentro das proficiências e do dinheiro.
const listaTextoCriacao = (maxItens: number, maxTexto = 120) =>
  z.array(texto(maxTexto)).max(maxItens);
const escolhasCriacao = z.record(texto(120), listaTextoCriacao(10));
const criacaoPersonagemSchema = z.object({
  nome: texto(80).min(1),
  papel: papelEnum,
  sexo: texto(60).min(1),
  raca: texto(80).min(1),
  classe: texto(80).min(1),
  origem: texto(120),
  devocao: texto(80),
  alinhamento: texto(60).min(1),
  nivel: inteiro(1, 20),
  atributosBase: z.object({
    forca: inteiro(-1, 4),
    destreza: inteiro(-1, 4),
    constituicao: inteiro(-1, 4),
    inteligencia: inteiro(-1, 4),
    sabedoria: inteiro(-1, 4),
    carisma: inteiro(-1, 4),
  }),
  atributosRacaEscolhidos: listaTextoCriacao(6, 30),
  escolhasRaca: escolhasCriacao,
  escolhasClasse: escolhasCriacao,
  beneficiosOrigem: listaTextoCriacao(4),
  poderOrigemEscolhido: texto(120).optional(),
  poderesGeraisRaca: listaTextoCriacao(2),
  poderTormentaRaca: texto(120).optional(),
  modoPericiaRaca: z.enum([
    "duas-pericias", "pericia-e-poder", "uma-pericia", "poder", "nenhuma",
  ]).optional(),
  poderesConcedidos: listaTextoCriacao(4),
  escolasMagia: listaTextoCriacao(8, 60),
  magiasClasse: listaTextoCriacao(40),
  magiasExtras: listaTextoCriacao(10),
  periciaFixaClasseEscolhida: texto(80).optional(),
  periciasClasse: listaTextoCriacao(20, 80),
  periciasInteligencia: listaTextoCriacao(10, 80),
  periciasRaca: listaTextoCriacao(4, 80),
  periciasSubstitutas: listaTextoCriacao(10, 80),
  equipamento: z.object({
    armaSimples: texto(100).min(1),
    armaProficiencia: texto(100).optional(),
    armadura: texto(100).optional(),
    escudo: z.boolean(),
    proficienciaExtra: texto(40).optional(),
    pacoteEscolhas: z.record(texto(10), texto(100)),
    compras: z.array(z.object({
      nome: texto(100).min(1),
      quantidade: inteiro(1, 99),
    })).max(100),
    dadosDinheiroInicial: z.array(inteiro(1, 6)).max(4),
    itemClasseInicial: texto(100).optional(),
  }),
  incluirHabilidadesFuturas: z.boolean().optional(),
  aparencia: texto(4000).min(1),
  personalidade: texto(4000).optional(),
  vinculo: texto(2000).optional(),
  objetivo: texto(2000).optional(),
  historia: texto(20000).optional(),
});

const periciaSchema = z.object({
  id: z.number(),
  nome: z.string(),
  atributo: z.string(),
  bonus: z.number(),
  treinada: z.boolean(),
  novo: z.boolean(),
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
  novo: z.boolean(),
});
const habilidadeSchema = z.object({
  id: z.number(),
  nome: z.string(),
  tipo: tipoHabilidadeEnum,
  descricao: z.string(),
  custoPM: z.number().nullable(),
  status: statusHabilidadeEnum,
  preRequisitos: z.string(),
  // Cut-in (composição Grand Chase/Elsword, estilo Record of Lodoss
  // War) exibido na habilidade; pendente
  // quando a habilidade está desbloqueada e ainda não tem arte.
  cutinUrl: z.string().nullable(),
  cutinPendente: z.boolean(),
  parentId: z.number().nullable(),
  novo: z.boolean(),
});
const magiaSchema = z.object({
  id: z.number(),
  nome: z.string(),
  circulo: z.number(),
  escola: z.string(),
  custoPM: z.number(),
  descricao: z.string(),
  cutinUrl: z.string().nullable(),
  cutinPendente: z.boolean(),
  novo: z.boolean(),
});
const categoriaEfeitoEnum = z.enum([
  "condicao", "buff", "debuff", "doenca", "veneno", "ambiente",
]);
const duracaoEfeitoEnum = z.enum([
  "rodadas", "cena", "sustentada", "minutos", "horas", "dias",
  "permanente", "descanso",
]);
const efeitoSchema = z.object({
  id: z.number(),
  catalogoId: z.string(),
  nome: z.string(),
  categoria: categoriaEfeitoEnum,
  fonte: z.string(),
  descricao: z.string(),
  modificadores: z.record(z.string(), z.number()),
  duracaoTipo: duracaoEfeitoEnum,
  duracaoRestante: z.number().nullable(),
  duracaoTotal: z.number().nullable(),
  pvTemporarios: z.number(),
  danoRecorrente: z.string(),
  encerramento: z.string(),
  notas: z.string(),
  novo: z.boolean(),
});
const conquistaSchema = z.object({
  id: z.number(),
  data: z.string(),
  titulo: z.string(),
  descricao: z.string(),
  categoria: categoriaConquistaEnum,
  novo: z.boolean(),
  imagemUrl: z.string().nullable(),
});
const criaturaDiarioSchema = z.object({
  id: z.number(), nome: z.string(), tipo: z.string(), nd: z.string(),
  local: z.string(), dataCampanha: z.string(), enfrentadas: z.number(),
  derrotadas: z.number(), notas: z.string(), imagemUrl: z.string().nullable(),
  teste: z.boolean(), novo: z.boolean(),
});
const missaoDiarioSchema = z.object({
  id: z.number(), titulo: z.string(), status: statusMissaoEnum,
  contratante: z.string(), lugar: z.string(), recompensa: z.string(),
  dataCampanha: z.string(), resumo: z.string(), momento: z.string(),
  imagemUrl: z.string().nullable(), teste: z.boolean(), novo: z.boolean(),
});
const batalhaDiarioSchema = z.object({
  id: z.number(), nome: z.string(), cenario: z.string(), participantes: z.string(),
  resultado: resultadoBatalhaEnum, rodadas: z.number().nullable(), xp: z.string(),
  loot: z.string(), dataCampanha: z.string(), resumo: z.string(),
  imagemUrl: z.string().nullable(), teste: z.boolean(), novo: z.boolean(),
});
const npcDiarioSchema = z.object({
  id: z.number(), nome: z.string(), quemE: z.string(), onde: z.string(),
  relacao: z.string(), ultimaVezVisto: z.string(), notas: z.string(),
  imagemUrl: z.string().nullable(), teste: z.boolean(), novo: z.boolean(),
});
const movimentacaoItemSchema = z.object({
  id: z.number(),
  tipo: z.enum(["compra", "venda", "descarte"]),
  itemNome: z.string(),
  quantidade: z.number(),
  valorTO: z.number(),
  criadoEm: z.string(),
});
// Loja imersiva: só existe na tela com mercador/loja presente na cena
// (mestre abre com abrirLoja e fecha com fecharLoja ao sair). Sem loja
// aberta, `loja` vai nula — o estoque nem é exposto, porque o jogador
// não sabe de antemão o que cada mercador vai ter.
const tipoLojaEnum = z.enum([
  "geral", "ferreiro", "alquimista", "feira", "mercado", "magica",
  "templo", "contrabandista", "viajante",
]);
const tamanhoLugarEnum = z.enum(["aldeia", "vila", "cidade", "metropole"]);
const raridadeEstoqueEnum = z.enum(["comum", "incomum", "raro", "muito_raro"]);
const itemEstoqueSchema = z.object({
  id: z.number(),
  nome: z.string(),
  categoria: categoriaItemEnum,
  grupo: z.string(),
  raridade: raridadeEstoqueEnum,
  quantidade: z.number(),
  precoTO: z.number(),
  valorTO: z.number(),
  peso: z.number(),
  dano: z.string(),
  critico: z.string(),
  alcance: z.string(),
  descricao: z.string(),
  novo: z.boolean(),
});
const lojaSchema = z.object({
  id: z.number(),
  nome: z.string(),
  tipo: tipoLojaEnum,
  tipoRotulo: z.string(),
  local: z.string(),
  tamanho: tamanhoLugarEnum,
  descricao: z.string(),
  aceitaVenda: z.boolean(),
  recompraPercentual: z.number(),
  // Arte do vendedor e da sua loja, gerada automaticamente ao abrir
  // (estilo Record of Lodoss War), exibida no topo da aba com os itens
  // abaixo. artePendente=true enquanto ela não foi definida — a loja
  // funciona normalmente sem ela se a geração falhar.
  arteUrl: z.string().nullable(),
  artePendente: z.boolean(),
  estoque: z.array(itemEstoqueSchema),
});
const personagemSchema = z.object({
  id: z.number(),
  nome: z.string(),
  papel: papelEnum,
  sexo: z.string(),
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
  artePendente: z.boolean(),
  spritePendente: z.boolean(),
  novaArtePedida: z.boolean(),
  vitruvianoUrl: z.string().nullable(),
  vitruvianoPendente: z.boolean(),
  vitruvianoMosaico: z.boolean(),
  vitruvianoGeracao: z.number(),
  novo: z.boolean(),
  efeitos: z.array(efeitoSchema),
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

// --- Efeitos, condições e buffs -------------------------------------------
// O catálogo completo (35 condições, buffs de magia/classe/item, debuffs,
// doenças, venenos e ambiente) vive em efeitos-catalogo.ts. Aqui ficam a
// gravação dos efeitos ativos e a sincronização do texto `condicoes` da
// ficha, que o resto do painel continua lendo.

function parseModificadores(json: string): Record<string, number> {
  try {
    const parsed = JSON.parse(json) as unknown;
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
      const out: Record<string, number> = {};
      for (const [k, v] of Object.entries(parsed)) {
        if (typeof v === "number" && Number.isFinite(v) && v !== 0) out[k] = v;
      }
      return out;
    }
  } catch { /* JSON antigo/corrompido vira sem modificadores */ }
  return {};
}

async function efeitosDoPersonagem(ctx: Ctx, personagemId: number) {
  const db = ctx.db<typeof schema>();
  return db.select().from(schema.characterEffects)
    .where(eq(schema.characterEffects.characterId, personagemId))
    .orderBy(asc(schema.characterEffects.sortOrder), asc(schema.characterEffects.id));
}

/** Reescreve characters.condicoes a partir das condições ativas. */
async function sincronizarCondicoes(ctx: Ctx, personagemId: number) {
  const db = ctx.db<typeof schema>();
  const efeitos = await efeitosDoPersonagem(ctx, personagemId);
  const condicoes = efeitos
    .filter((e) => e.categoria === "condicao")
    .map((e) => e.nome)
    .join(", ");
  await db.update(schema.characters)
    .set({ condicoes, updatedAt: new Date() })
    .where(eq(schema.characters.id, personagemId));
}

interface DadosEfeito {
  catalogoId: string;
  nome: string;
  categoria: CategoriaEfeito;
  fonte: string;
  descricao: string;
  modificadores: Record<string, number>;
  duracaoTipo: DuracaoTipo;
  duracaoQuantidade: number | null;
  pvTemporarios: number;
  danoRecorrente: string;
  encerramento: string;
  notas: string;
}

function dadosDoCatalogo(
  entrada: EfeitoCatalogo,
  ajustes: {
    intensidade?: number;
    duracaoTipo?: DuracaoTipo;
    duracaoQuantidade?: number | null;
    pvTemporarios?: number;
    fonte?: string;
    notas?: string;
  },
): DadosEfeito {
  const intensidade = Math.max(1, Math.min(10, ajustes.intensidade ?? 1));
  const modificadores: Record<string, number> = {};
  for (const [chave, valor] of Object.entries(entrada.modificadores ?? {})) {
    modificadores[chave] = entrada.escalavel ? valor * intensidade : valor;
  }
  const duracaoTipo = ajustes.duracaoTipo ?? entrada.duracaoPadrao;
  const contavel = ["rodadas", "minutos", "horas", "dias"].includes(duracaoTipo);
  return {
    catalogoId: entrada.id,
    nome: entrada.nome,
    categoria: entrada.categoria,
    fonte: ajustes.fonte?.trim() || entrada.fonte,
    descricao: entrada.descricao,
    modificadores,
    duracaoTipo,
    duracaoQuantidade: contavel
      ? (ajustes.duracaoQuantidade ?? entrada.duracaoQuantidade ?? 1)
      : null,
    pvTemporarios: ajustes.pvTemporarios ?? entrada.pvTemporarios ?? 0,
    danoRecorrente: entrada.danoRecorrente ?? "",
    encerramento: entrada.encerramento ?? "",
    notas: ajustes.notas ?? "",
  };
}

/**
 * Aplica um efeito seguindo o livro: reaplicar a mesma condição que escala
 * (abalado, fraco, frustrado, fatigado, debilitado, exausto) piora para a
 * forma severa; reaplicar o mesmo efeito só renova a duração (não acumula);
 * Bênção e Perdição se anulam.
 */
async function aplicarEfeitoInterno(
  ctx: Ctx, personagemId: number, dados: DadosEfeito,
): Promise<{ id: number; nome: string; escalouPara: string | null; removeu: string | null }> {
  const db = ctx.db<typeof schema>();
  const ativos = await efeitosDoPersonagem(ctx, personagemId);
  let escalouPara: string | null = null;
  let removeu: string | null = null;
  let final = dados;

  const entrada = dados.catalogoId ? efeitoDoCatalogo(dados.catalogoId) : undefined;
  const mesmoAtivo = ativos.find((e) =>
    (dados.catalogoId && e.catalogoId === dados.catalogoId)
    || (!dados.catalogoId && e.nome.toLowerCase() === dados.nome.toLowerCase()));

  if (mesmoAtivo && entrada?.escalaPara) {
    const severa = efeitoDoCatalogo(entrada.escalaPara);
    if (severa) {
      await db.delete(schema.characterEffects)
        .where(eq(schema.characterEffects.id, mesmoAtivo.id));
      final = dadosDoCatalogo(severa, {
        duracaoTipo: dados.duracaoTipo,
        duracaoQuantidade: dados.duracaoQuantidade,
        fonte: dados.fonte,
        notas: dados.notas,
      });
      escalouPara = severa.nome;
    }
  }

  const entradaFinal = final.catalogoId ? efeitoDoCatalogo(final.catalogoId) : undefined;
  if (entradaFinal?.anula) {
    const anulado = ativos.find((e) => e.catalogoId === entradaFinal.anula);
    if (anulado) {
      await db.delete(schema.characterEffects)
        .where(eq(schema.characterEffects.id, anulado.id));
      removeu = anulado.nome;
    }
  }

  const existente = (await efeitosDoPersonagem(ctx, personagemId)).find((e) =>
    (final.catalogoId && e.catalogoId === final.catalogoId)
    || (!final.catalogoId && e.nome.toLowerCase() === final.nome.toLowerCase()));
  const valores = {
    catalogoId: final.catalogoId,
    nome: final.nome,
    categoria: final.categoria,
    fonte: final.fonte,
    descricao: final.descricao,
    modificadores: JSON.stringify(final.modificadores),
    duracaoTipo: final.duracaoTipo,
    duracaoRestante: final.duracaoQuantidade,
    duracaoTotal: final.duracaoQuantidade,
    pvTemporarios: final.pvTemporarios,
    danoRecorrente: final.danoRecorrente,
    encerramento: final.encerramento,
    notas: final.notas,
    updatedAt: new Date(),
  };
  let id: number;
  if (existente) {
    await db.update(schema.characterEffects).set({ ...valores, novo: 1 })
      .where(eq(schema.characterEffects.id, existente.id));
    id = existente.id;
  } else {
    const [row] = await db.insert(schema.characterEffects)
      .values({ characterId: personagemId, ...valores })
      .returning({ id: schema.characterEffects.id });
    if (!row) throw new Error("Não foi possível aplicar o efeito.");
    id = row.id;
  }
  await sincronizarCondicoes(ctx, personagemId);
  return { id, nome: final.nome, escalouPara, removeu };
}

/** Texto livre de condições (ações antigas) vira efeitos ativos. */
async function definirCondicoesPorTexto(ctx: Ctx, personagemId: number, textoCondicoes: string) {
  const db = ctx.db<typeof schema>();
  const nomes = textoCondicoes.split(",").map((c) => c.trim()).filter(Boolean);
  const atuais = await efeitosDoPersonagem(ctx, personagemId);
  for (const e of atuais.filter((a) => a.categoria === "condicao")) {
    await db.delete(schema.characterEffects).where(eq(schema.characterEffects.id, e.id));
  }
  for (const nome of nomes) {
    const entrada = efeitoPorNome(nome);
    const dados: DadosEfeito = entrada
      ? { ...dadosDoCatalogo(entrada, {}), categoria: "condicao" }
      : {
          catalogoId: "", nome, categoria: "condicao", fonte: "Registrado na ficha",
          descricao: "", modificadores: {}, duracaoTipo: "cena",
          duracaoQuantidade: null, pvTemporarios: 0, danoRecorrente: "",
          encerramento: "", notas: "",
        };
    await db.insert(schema.characterEffects).values({
      characterId: personagemId,
      novo: atuais.some((a) => a.nome.toLowerCase() === dados.nome.toLowerCase()) ? 0 : 1,
      catalogoId: dados.catalogoId, nome: dados.nome, categoria: dados.categoria,
      fonte: dados.fonte, descricao: dados.descricao,
      modificadores: JSON.stringify(dados.modificadores),
      duracaoTipo: dados.duracaoTipo, duracaoRestante: dados.duracaoQuantidade,
      duracaoTotal: dados.duracaoQuantidade, pvTemporarios: dados.pvTemporarios,
      danoRecorrente: dados.danoRecorrente, encerramento: dados.encerramento,
      notas: dados.notas,
    });
  }
  await sincronizarCondicoes(ctx, personagemId);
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

// Regra fixa do jogador: sempre que a foto/retrato muda, o sprite segue.
// Trocar (ou remover) a foto de quem já tinha retrato marca o sprite como
// desatualizado (spritePendente=1 e artePendente=1) — o sprite antigo não
// conta mais como arte final até o mestre regenerá-lo fiel à foto nova e
// salvá-lo com definirSprite. O primeiro retrato de quem não tinha nenhum
// não desatualiza nada (criação com retrato+sprite nasce sem pendência).
async function salvarRetrato(
  ctx: Ctx, personagemId: number,
  imagem: z.infer<typeof imagemRetratoSchema> | null,
): Promise<{ url: string | null; spritePendente: boolean; novaArtePedida: boolean }> {
  const db = ctx.db<typeof schema>();
  const atual = await buscarPersonagem(ctx, personagemId);
  const tinhaRetrato = !!atual.retratoBlobKey;
  // Regra do jogador: trocou a foto, sprite E cut-ins seguem a foto nova.
  if (tinhaRetrato) await marcarCutInsPendentes(ctx, personagemId);
  if (!imagem) {
    const spritePendente = tinhaRetrato && !!atual.spriteBlobKey
      ? 1
      : atual.spritePendente;
    await db.update(schema.characters)
      .set({
        retratoBlobKey: null, retratoOrigem: "",
        artePendente: 1, spritePendente, updatedAt: new Date(),
      })
      .where(eq(schema.characters.id, personagemId));
    return {
      url: null, spritePendente: spritePendente === 1,
      novaArtePedida: atual.novaArtePedida > 0,
    };
  }
  const bytes = decodificarBase64(imagem.dataBase64);
  if (bytes.length === 0 || bytes.length > 8 * 1024 * 1024) {
    throw new Error("A imagem do retrato precisa ter até 8 MB.");
  }
  const extensao = imagem.mimeType === "image/png" ? "png" : imagem.mimeType === "image/webp" ? "webp" : "jpg";
  const chave = `retratos/personagem-${personagemId}-${Date.now()}.${extensao}`;
  await ctx.blobs.put(chave, bytes, { contentType: imagem.mimeType });
  const spritePendente = tinhaRetrato ? 1 : atual.spritePendente;
  // Nova arte pedida: retrato novo cumpre a primeira metade do pedido
  // (1→2); a pendência só some quando o sprite novo também for definido.
  const novaArtePedida = atual.novaArtePedida === 1 ? 2 : atual.novaArtePedida;
  await db.update(schema.characters)
    .set({
      retratoBlobKey: chave, retratoOrigem: "enviado",
      spritePendente, novaArtePedida,
      artePendente: atual.spriteBlobKey && spritePendente !== 1 && novaArtePedida === 0 ? 0 : 1,
      updatedAt: new Date(),
    })
    .where(eq(schema.characters.id, personagemId));
  return {
    url: await ctx.blobs.getUrl(chave), spritePendente: spritePendente === 1,
    novaArtePedida: novaArtePedida > 0,
  };
}

// Folha de sprite animado do token (grade 4 colunas x 5 linhas, fundo
// transparente: parado, andando, ataque, golpeado e caído ajoelhado) — o
// mesmo sprite usado no Campo de Batalha, salvo na ficha para o jogador
// ver o design. Sem folha enviada, o painel monta um sprite chibi a
// partir de raça, classe e aparência. Salvar um sprite novo é o que limpa
// o spritePendente deixado por uma troca de foto.
async function salvarSprite(
  ctx: Ctx, personagemId: number,
  imagem: z.infer<typeof imagemRetratoSchema> | null,
): Promise<{ url: string | null; spritePendente: boolean; novaArtePedida: boolean }> {
  const db = ctx.db<typeof schema>();
  const atual = await buscarPersonagem(ctx, personagemId);
  if (!imagem) {
    await db.update(schema.characters)
      .set({
        spriteBlobKey: null, spriteOrigem: "",
        artePendente: 1, spritePendente: 0, updatedAt: new Date(),
      })
      .where(eq(schema.characters.id, personagemId));
    return { url: null, spritePendente: false, novaArtePedida: atual.novaArtePedida > 0 };
  }
  const bytes = decodificarBase64(imagem.dataBase64);
  if (bytes.length === 0 || bytes.length > 8 * 1024 * 1024) {
    throw new Error("A folha de sprite precisa ter até 8 MB.");
  }
  const extensao = imagem.mimeType === "image/png" ? "png" : imagem.mimeType === "image/webp" ? "webp" : "jpg";
  const chave = `sprites/personagem-${personagemId}-${Date.now()}.${extensao}`;
  await ctx.blobs.put(chave, bytes, { contentType: imagem.mimeType });
  // Nova arte pedida: sprite novo só encerra o pedido se o retrato novo
  // já tiver sido definido (2→0). Com pedido ainda em 1, o retrato novo
  // continua pendente e a troca dele vai marcar o sprite de novo.
  const novaArtePedida = atual.novaArtePedida === 2 ? 0 : atual.novaArtePedida;
  await db.update(schema.characters)
    .set({
      spriteBlobKey: chave, spriteOrigem: "enviado",
      spritePendente: 0, novaArtePedida,
      artePendente: atual.retratoBlobKey && novaArtePedida === 0 ? 0 : 1,
      updatedAt: new Date(),
    })
    .where(eq(schema.characters.id, personagemId));
  return {
    url: await ctx.blobs.getUrl(chave), spritePendente: false,
    novaArtePedida: novaArtePedida > 0,
  };
}


// Novo padrão de TODAS as artes do painel, pedido pelo jogador com o
// pôster de referência: estilo Record of Lodoss War, substituindo o
// design clássico de Tormenta simples e limpo (e o cut-in Grand
// Chase/Elsword vira só a composição dinâmica, desenhada nesse estilo).
// Arte antiga em outro estilo não conta mais como arte final: a
// migração 0012 marca retrato/sprite/vitruviano/cut-ins de todos como
// pendentes (arte atual visível até a nova entrar) e a geração
// automática refaz tudo nesse molde.
// ESCOPO CONFIRMADO na correção do jogador ("Desculpa, volte apenas as
// artes do mapa interativo", depois de um "desfaz" que ele mesmo
// corrigiu): a volta ao estilo anterior vale SOMENTE para as
// cabecinhas chibi em design de adesivo do Mapa Interativo de Arton
// (outro programa). O painel NÃO volta e o vitruviano NÃO é o único em
// Lodoss: retrato, sprite, vitruviano, cut-ins e Diário continuam
// todos nesse estilo.
const ESTILO_LODOSS =
  "estilo Record of Lodoss War DE VERDADE (OVA clássico de fantasia medieval de 1990, design de personagens de Yutaka Izubuchi, como no pôster de referência do jogador): anime clássico dos anos 90 desenhado à mão, traço fino e detalhado, rostos adultos expressivos com olhos marcantes sem exagero moe e sobrancelhas bem desenhadas, cabelo em mechas longas e bem definidas, proporções heroicas elegantes e maduras, armaduras e roupas medievais detalhadas e verossímeis (placas de metal, couro gasto, tecidos pesados, fivelas e bordados discretos), pintura cel-shading de OVA antigo com sombras suaves em dois ou três tons, cores profundas levemente dessaturadas e grão leve de filme antigo; NADA de anime moderno brilhante/digital, nada de olhos gigantes de personagem infantil, nada de rejuvenecer o personagem, nada de cores saturadas de jogo atual (o sprite continua chibi, mas com esse mesmo cel-shading antigo); personagem original nesse espírito, sem copiar nenhum personagem de Record of Lodoss War";

// Correção de escopo do jogador, repetida nas instruções ao mestre e na
// tarefa de geração para ninguém reverter o painel por engano: só as
// artes do Mapa Interativo voltam (cabecinhas chibi de adesivo); as do
// painel ficam todas em Record of Lodoss War.
const ESCOPO_ESTILO_ARTES =
  "ESCOPO CONFIRMADO PELO JOGADOR: a volta ao estilo anterior vale SOMENTE para as cabecinhas chibi em design de adesivo do Mapa Interativo de Arton (outro programa) — o Painel de Personagens NÃO volta ao estilo antigo e o vitruviano do inventário NÃO é o único em Record of Lodoss War: retrato, sprite chibi, arte vitruviana, cut-ins e imagens do Diário continuam TODOS no estilo Record of Lodoss War.";

// Arte vitruviana personalizada do inventário: cada personagem imitando
// O Homem Vitruviano no lugar do boneco genérico de equipamentos — o
// próprio personagem, fiel ao retrato atual, SEMINU apenas com panos de
// tecido cobrindo as partes íntimas (pedido mais recente do jogador,
// substituindo o padrão anterior de personagem 100% nu com mosaico de
// reserva), no círculo e quadrado. REGRA FIXA: sempre que o personagem
// for salvo/criado, essa imagem é gerada automaticamente em segundo
// plano, junto de retrato/sprite/cut-ins, sem precisar pedir no chat.
const DESCRICAO_VITRUVIANO =
  "arte personalizada do personagem imitando O Homem Vitruviano de Leonardo da Vinci para o boneco de equipamentos do inventário: o PRÓPRIO personagem ADULTO de corpo inteiro, de frente, da cabeça aos pés descalços, centrado dentro de um grande círculo e um quadrado geométricos de linhas finas douradas/ciano sobre fundo azul-marinho escuro (o mesmo fundo do inventário), gravura clássica de estudo de anatomia com traço fino e brilho suave, desenhada no " + ESTILO_LODOSS + "; pose vitruviana clássica — braços estendidos na diagonal para baixo e para fora, palmas abertas, pernas retas e juntas, pés na base do quadro; personagem SEMINU, apenas com panos cobrindo as partes: somente faixas de pano simples (tecido cru/linho, bem presas ao corpo) cobrindo as partes íntimas — faixa de pano no quadril cobrindo a região genital e, nas personagens femininas, faixa de pano cobrindo os seios — e todo o resto do corpo descoberto e visível (tronco, barriga, braços e pernas), anatomia de estudo condizente com o sexo e a raça do personagem, SEM roupa, túnica, vestido ou armadura, SEM nudez integral nem partes íntimas expostas, SEM corpo de manequim liso, SEM mosaico, tarja ou censura pixelizada, em pose clássica não erótica; sem armas e sem armadura (os espaços de equipamento da tela ficam por cima, transparentes); FIEL ao retrato/foto atual do personagem (mesmo rosto ADULTO e maduro do retrato, sem rejuvenecer nem trocar por rosto de anime moderno de olhos gigantes, mesmo cabelo, sexo, raça e traços marcantes — orelhas de gato/lobo, serpentes no lugar do cabelo, tatuagens arcanas nos braços, cor da pele e dos olhos: quem é anão continua anão, quem é elfa continua elfa de orelhas longas), personagem original nesse espírito, sem texto nem letras. Se o resultado sair em anime moderno, com rosto infantil/moe ou fora do Record of Lodoss War de 1990, NÃO salve como arte final: gere de novo no estilo certo";

// Padrão novo pedido pelo jogador: vitruviano SEMINU, só panos cobrindo
// as partes — substitui o antigo personagem 100% nu e o mosaico de
// reserva. Entra nas instruções ao mestre/tarefa em segundo plano para
// nenhuma geração voltar ao padrão antigo.
const INSTRUCAO_VITRUVIANO_SEMINUO =
  "PADRÃO NOVO DO JOGADOR (vitruviano seminua com panos): a arte é o personagem SEMINU, apenas com panos de tecido cobrindo as partes íntimas (faixa de pano no quadril cobrindo a região genital e, nas personagens femininas, faixa de pano cobrindo os seios), com todo o resto do corpo descoberto e visível — este padrão SUBSTITUI o antigo personagem 100% nu e o mosaico de reserva: NÃO gere nudez integral, NÃO use mosaico, tarja ou censura pixelizada. Se o resultado voltar 100% nu ou com partes íntimas expostas, com mosaico/tarja, ou vestido demais (roupa, túnica, vestido, armadura ou corpo de manequim liso), NÃO salve essa versão como arte final, NÃO desista e NÃO deixe a pendência aberta: gere de novo a MESMA arte vitruviana seminua com os panos cobrindo só as partes e salve com definirVitruviano({ id, imagem: { \"$file\": \"<caminho do arquivo gerado>\" } }), sempre SEM mosaico (campo mosaico omitido ou false).";

// Salvar a arte vitruviana nova limpa a pendência dela (inclusive a
// deixada por troca de foto ou pedido de nova arte). `mosaico` é só
// legado das artes antigas do padrão 100% nu: arte nova é seminua com
// panos cobrindo as partes e salva sempre sem mosaico.
async function salvarVitruviano(
  ctx: Ctx, personagemId: number,
  imagem: z.infer<typeof imagemRetratoSchema> | null,
  mosaico = false,
  geracao?: number,
): Promise<{ url: string | null; vitruvianoPendente: boolean; vitruvianoMosaico: boolean }> {
  const db = ctx.db<typeof schema>();
  const personagem = await buscarPersonagem(ctx, personagemId);
  // Geração cancelada pelo jogador ("cancela a que você está fazendo e
  // começa uma nova"): a tarefa antiga pode até terminar de gerar, mas
  // o salvamento dela é recusado e não sobrescreve a geração nova.
  if (imagem && geracao !== undefined && geracao !== personagem.vitruvianoGeracao) {
    throw new Error(
      "Esta geração da arte vitruviana foi cancelada pelo jogador e substituída por uma nova; não salve esta arte.",
    );
  }
  if (!imagem) {
    await db.update(schema.characters)
      .set({ vitruvianoBlobKey: null, vitruvianoPendente: 1, vitruvianoMosaico: 0, updatedAt: new Date() })
      .where(eq(schema.characters.id, personagemId));
    return { url: null, vitruvianoPendente: true, vitruvianoMosaico: false };
  }
  const bytes = decodificarBase64(imagem.dataBase64);
  if (bytes.length === 0 || bytes.length > 8 * 1024 * 1024) {
    throw new Error("A arte vitruviana precisa ter até 8 MB.");
  }
  // Formato conferido nos bytes, não só no mimeType declarado: arte
  // salva com formato trocado é a que aparece em branco na tela do
  // jogador mesmo com a URL presente na ficha.
  const formatoConfere =
    imagem.mimeType === "image/jpeg"
      ? bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff
      : imagem.mimeType === "image/png"
        ? bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47
        : bytes[0] === 0x52 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x46
          && bytes[8] === 0x57 && bytes[9] === 0x45 && bytes[10] === 0x42 && bytes[11] === 0x50;
  if (!formatoConfere) {
    throw new Error(
      "A arte vitruviana veio com o formato trocado (os bytes não são do tipo declarado) e apareceria em branco no inventário; envie a imagem de novo no formato certo.",
    );
  }
  const extensao = imagem.mimeType === "image/png" ? "png" : imagem.mimeType === "image/webp" ? "webp" : "jpg";
  const chave = `vitruvianos/personagem-${personagemId}-${Date.now()}.${extensao}`;
  await ctx.blobs.put(chave, bytes, { contentType: imagem.mimeType });
  // Só marca como definida depois de confirmar que o blob existe de
  // verdade no armazenamento — URL presente com blob ausente é arte
  // em branco no inventário.
  const gravado = await ctx.blobs.head(chave).catch(() => null);
  if (!gravado || gravado.size === 0) {
    throw new Error("A arte vitruviana não gravou no armazenamento; tente salvar de novo.");
  }
  await db.update(schema.characters)
    .set({
      vitruvianoBlobKey: chave, vitruvianoPendente: 0,
      vitruvianoMosaico: mosaico ? 1 : 0, updatedAt: new Date(),
    })
    .where(eq(schema.characters.id, personagemId));
  return {
    url: await ctx.blobs.getUrl(chave), vitruvianoPendente: false,
    vitruvianoMosaico: mosaico,
  };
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

// Cut-in de habilidade/magia (composição dinâmica tipo Grand
// Chase/Elsword, desenhada no estilo Record of Lodoss War): o personagem
// grande no canto/diagonal lançando a habilidade, com flash e efeito,
// em exibição na parte das Habilidades. A arte é do mestre, fiel ao
// retrato atual; sem arte, habilidade desbloqueada e magia conhecida
// ficam com cutinPendente=true e aviso visível na ficha.
const DESCRICAO_CUTIN =
  "arte de cut-in de habilidade em composição dinâmica tipo Grand Chase/Elsword, desenhada no " + ESTILO_LODOSS + ": o personagem GRANDE ocupando um canto da imagem em diagonal dinâmica, no instante de lançar a habilidade/magia (pose de conjuração ou golpe especial, expressão determinada, arma/ferramenta e itens equipados visíveis), com flash de luz, faíscas/efeito da habilidade e linhas de velocidade cortando o fundo, em banner largo cinematográfico, FIEL ao retrato/foto atual do personagem (mesmo rosto, cabelo, sexo, raça, roupa e equipamento — anão barbudo continua anão, elfa continua elfa de orelhas longas), fundo escuro com o efeito da habilidade em destaque e SEM texto (o nome da habilidade a tela mostra por cima)";

async function salvarCutIn(
  ctx: Ctx, tipo: "habilidade" | "magia", id: number,
  imagem: z.infer<typeof imagemRetratoSchema> | null,
): Promise<string | null> {
  const db = ctx.db<typeof schema>();
  if (!imagem) {
    if (tipo === "habilidade") {
      await db.update(schema.abilities).set({ cutinBlobKey: null, cutinPendente: 1 })
        .where(eq(schema.abilities.id, id));
    } else {
      await db.update(schema.spells).set({ cutinBlobKey: null, cutinPendente: 1 })
        .where(eq(schema.spells.id, id));
    }
    return null;
  }
  const bytes = decodificarBase64(imagem.dataBase64);
  if (bytes.length === 0 || bytes.length > 8 * 1024 * 1024) {
    throw new Error("A arte do cut-in precisa ter até 8 MB.");
  }
  const extensao = imagem.mimeType === "image/png" ? "png" : imagem.mimeType === "image/webp" ? "webp" : "jpg";
  const chave = `cutins/${tipo}-${id}-${Date.now()}.${extensao}`;
  await ctx.blobs.put(chave, bytes, { contentType: imagem.mimeType });
  if (tipo === "habilidade") {
    await db.update(schema.abilities).set({ cutinBlobKey: chave, cutinPendente: 0 })
      .where(eq(schema.abilities.id, id));
  } else {
    await db.update(schema.spells).set({ cutinBlobKey: chave, cutinPendente: 0 })
      .where(eq(schema.spells.id, id));
  }
  return ctx.blobs.getUrl(chave);
}

const DESCRICAO_ARTE_DIARIO =
  "imagem gerada no " + ESTILO_LODOSS + ", fiel à criatura/NPC/cena descrita, sem texto";

// Pedido do jogador: as artes das conquistas e das missões são geradas no
// estilo Record of Lodoss War — cena do momento marcante, personagens do
// grupo fiéis aos retratos do painel, sem texto.
const DESCRICAO_ARTE_CONQUISTA_MISSAO =
  "arte gerada no " + ESTILO_LODOSS + " da cena/momento marcante da conquista ou missão, com os personagens do grupo fiéis aos retratos do painel (mesmo rosto, cabelo, sexo, raça, roupa/armadura e arma de cada um), composição cinematográfica de OVA clássico, sem texto nem letras";

const DESCRICAO_SPRITE =
  "folha de sprite animado chibi bem polida no " + ESTILO_LODOSS + ", adaptado para chibi (cabeçudo fofo, olhos grandes e expressivos, contorno escuro, corpo pequeno e arma/ferramenta da classe bem visível, mas com o traço fino, a armadura/roupa medieval detalhada em miniatura e o cel-shading de OVA antigo com cores profundas levemente dessaturadas desse estilo, sem cores vibrantes saturadas de jogo moderno; fiel à foto/retrato atual e condizente com sexo, raça, classe e aparência — anão barbudo continua anão, elfa continua elfa de orelhas longas), SEMPRE em vista três-quartos dinâmica voltada para a direita em todos os quadros — SEM costas, SEM perfil puro, SEM vista de cima e SEM nenhuma pose deitada na horizontal —, em grade uniforme de 4 colunas x 5 linhas com fundo transparente, quadros alinhados e pés/joelhos na mesma base em todos os quadros, limpa e polida para recortar certinho no Campo de Batalha: linha 1 parado/idle (respirando, piscando num quadro), linha 2 andando (ciclo de passos), linha 3 ataque (preparando, golpeando com efeito, avançando, voltando à postura), linha 4 golpeado (recuando com dor e impacto, cambaleando, segurando o lado, recuperando o equilíbrio), linha 5 caído AJOELHADO apoiado na arma/ferramenta (caindo de joelhos, ajoelhado cabisbaixo apoiado na arma, ajoelhado exausto, ajoelhado imóvel com olhos em espiral — nunca deitado), sem texto";

// ---------- Geração automática das artes pendentes ----------
// O jogador não precisa avisar no chat: SEMPRE que o personagem é
// salvo/criado (na tela ou pelo mestre no chat), a ficha é salva, a foto
// troca, outra arte é pedida ou um poder é escolhido na árvore, o
// próprio painel dispara uma tarefa em segundo plano do mestre
// (ctx.agent.spawnTask) para gerar retrato/sprite/vitruviano/cut-ins
// pendentes no molde dele e salvá-los com
// definirRetrato/definirSprite/definirVitruviano/definirCutIn.
// A tarefa relê a ficha antes de gerar (se outra já completou, não gera
// de novo) e a chave de deduplicação é a assinatura das pendências: o
// mesmo pedido não dispara duas vezes enquanto está em andamento, mas
// um pedido novo (a foto trocou de novo) dispara outra vez.
//
// MESMA COISA NO MAPA (pedido do jogador): salvou o personagem, a
// cabecinha chibi adesivo dele no Mapa Interativo de Arton já é gerada
// na hora e a party montada/atualizada sozinha, sem esperar abrir o
// mapa nem a conferência periódica dele. O mapa já tem a ação
// gerarCabecinhasPendentes (sincroniza a party com este painel e
// dispara a geração das cabecinhas pendentes fiéis ao retrato); o
// painel chama essa geração no fim da mesma tarefa das outras artes —
// depois do retrato novo definido, para a cabecinha seguir a foto
// ATUAL — e, quando não há arte do painel pendente mas o salvamento
// mexe na party (personagem/aliado novo, foto trocada/removida, nome
// ou papel mudados, personagem excluído, pedido explícito de gerar),
// dispara uma tarefa curta só para chamar o mapa na hora.
const DESCRICAO_RETRATO =
  "retrato no " + ESTILO_LODOSS + ", em composição de coluna alta de menu de grupo JRPG: personagem grande ocupando quase toda a altura do quadro, da cintura pra cima com o cinto visível, segurando a arma/ferramenta da classe dele de forma visível na mão, cabeça perto do topo e parte de baixo escurecendo para as informações sobrepostas, fundo mínimo sem cenário — só degradê escuro azul-petróleo limpo, como o céu azul profundo do pôster de referência —, sem texto, condizente com sexo, raça, classe, aparência e itens equipados (arma e armadura equipadas visíveis)";

// Quem mexeu na tela do painel: há viewer e não é o mestre agindo pelo
// chat (delegate "agent" — nesse caso ele mesmo gera no turno ou chama
// gerarArtesPendentes). A tarefa em segundo plano roda sem viewer e
// nunca dispara outra tarefa.
function chamadaDaPagina(ctx: Ctx): boolean {
  const viewer = ctx.viewer;
  if (!viewer) return false;
  const delegate = "delegate" in viewer ? viewer.delegate : undefined;
  return delegate !== "agent";
}

// Efeitos acontecem espontaneamente no jogo (pedido do jogador): quem põe,
// tira, ajusta e avança o tempo deles é o mestre, pelo que acontece na
// história — nunca o jogador por botão na tela. A Wiki de Efeitos é só
// consulta e os ativos aparecem no Status. Chamada vinda da página do
// painel é recusada; mestre no chat (delegate "agent") e tarefa em segundo
// plano (sem viewer) seguem podendo registrar.
function exigirPeloMestre(ctx: Ctx, mensagem: string): void {
  if (chamadaDaPagina(ctx)) throw new Error(mensagem);
}

function exigirEfeitoPeloMestre(ctx: Ctx): void {
  exigirPeloMestre(
    ctx,
    "Efeitos não se ativam pela tela: eles acontecem espontaneamente no jogo e quem registra é o mestre, pelo que acontece na história. A Wiki de Efeitos é só para consultar.",
  );
}

// --- Loja do mercador presente ------------------------------------------
// Nada de comprar pela Wiki (só consulta). A aba Loja fica bloqueada e
// só desbloqueia com mercador/loja/feira/ferreiro/alquimista presente
// na cena: quem abre/fecha é o mestre, pelo que acontece na história —
// nunca o jogador por botão na tela. O estoque é próprio de cada
// mercador e imprevisível (gerarEstoqueLoja): o jogador só descobre o
// que tem ao entrar, pode esgotar e muda entre visitas/mercadores.
async function lojaAbertaAtual(ctx: Ctx) {
  const db = ctx.db<typeof schema>();
  const [loja] = await db.select().from(schema.shopSessions)
    .where(eq(schema.shopSessions.aberta, 1))
    .orderBy(desc(schema.shopSessions.id));
  return loja ?? null;
}

async function exigirLojaAberta(ctx: Ctx) {
  const loja = await lojaAbertaAtual(ctx);
  if (!loja) {
    throw new Error(
      "Nenhum mercador presente: a Loja está bloqueada. Comprar e vender só acontece diante de um mercador, loja, feira, ferreiro, alquimista etc. na cena — a Wiki de Itens é só para consultar e planejar.",
    );
  }
  return loja;
}

// Arte do vendedor e da sua loja (pedido do jogador): ao abrir a loja,
// o painel dispara sozinho, em segundo plano, a geração da arte no
// estilo Record of Lodoss War — o mercador no seu estabelecimento,
// condizente com nome, tipo de loja, local e tamanho do lugar — para
// exibição no topo da aba Loja, com os itens do estoque abaixo. Uma
// arte por sessão/mercador: loja nova gera arte nova. Se a geração
// falhar, a loja aparece normalmente e comprar/vender não trava; a
// pendência continua marcada e o disparo se repete em janelas de 15
// minutos enquanto a loja estiver aberta (ou na hora, com
// gerarArteLoja). A chave de deduplicação por janela evita acordar
// uma tarefa a cada atualização da tela.
const DESCRICAO_ARTE_LOJA =
  "arte em banner largo cinematográfico do vendedor/mercador e da sua loja, desenhada no " + ESTILO_LODOSS + ": o vendedor em destaque atrás do balcão, banca ou tenda do seu estabelecimento, em pose acolhedora de quem recebe o cliente (gesticulando para as mercadorias, segurando um item ou apoiado no balcão), com a loja ao redor cheia de prateleiras, barris, caixas e mercadorias condizentes com o tipo de comércio e com alguns itens do estoque visíveis nas prateleiras/balcão, iluminação quente de lamparina/tocha ou luz do dia conforme o lugar, composição de cena de OVA clássico com profundidade, SEM texto, sem letras, sem placas legíveis e sem preços escritos";

async function dispararGeracaoArteLoja(
  ctx: Ctx,
  loja: { id: number; nome: string; tipo: keyof typeof ROTULO_TIPO_LOJA; local: string; tamanho: string; descricao: string; arteBlobKey: string | null },
  opcoes: { forcar?: boolean } = {},
): Promise<boolean> {
  if (loja.arteBlobKey && !opcoes.forcar) return false;
  const db = ctx.db<typeof schema>();
  const estoque = await db.select({ nome: schema.shopStock.nome })
    .from(schema.shopStock)
    .where(eq(schema.shopStock.sessionId, loja.id))
    .orderBy(asc(schema.shopStock.sortOrder), asc(schema.shopStock.id));
  const mercadorias = estoque.slice(0, 10).map((i) => i.nome).join(", ");
  const mensagem = [
    `Geração automática da arte do vendedor da loja — Painel de Personagens — Mundo Aberto (Tormenta 20). A loja "${loja.nome}" (sessão id ${loja.id}) foi aberta na cena e o jogador pediu: ao abrir uma loja, gerar automaticamente uma arte do vendedor e da sua loja, exibida no topo da aba Loja com os itens do estoque abaixo. Faça agora em segundo plano, sem pedir confirmação.`,
    `1. Confira com a ação listarPersonagens deste painel se a loja aberta continua sendo a sessão id ${loja.id} ("${loja.nome}") e se loja.arteUrl ainda está nula${opcoes.forcar ? " (ou se esta é a regeneração pedida, mesmo com arte antiga visível)" : ""}. Se a loja já fechou, trocou de mercador ou a arte já foi definida, encerre sem gerar nada.`,
    `2. Gere ${DESCRICAO_ARTE_LOJA}. Dados desta loja: nome do vendedor/loja: ${loja.nome}; tipo: ${ROTULO_TIPO_LOJA[loja.tipo]}; local: ${loja.local || "não informado"}; tamanho do lugar: ${loja.tamanho}${loja.descricao ? `; descrição da cena: ${loja.descricao}` : ""}. O vendedor e o estabelecimento devem ser condizentes com esses dados (ferreiro junto à forja e bigorna, alquimista entre frascos e ervas, feira em banca ao ar livre, contrabandista em canto discreto, templo com símbolos sagrados discretos etc.).${mercadorias ? ` Mercadorias deste estoque para inspirar as prateleiras (sem texto nem preços na imagem): ${mercadorias}.` : ""}`,
    `3. Salve com definirArteLoja({ sessaoId: ${loja.id}, imagem: { "$file": "<caminho do arquivo gerado>" } }). Se a geração falhar, tente de novo uma vez; se ainda assim falhar, encerre sem travar nada — a loja funciona sem a arte e a pendência continua marcada. Não altere estoque, preços, dinheiro nem nenhuma ficha.`,
  ].join("\n");
  try {
    const resultado = await ctx.agent.spawnTask(mensagem, {
      dedupeKey: opcoes.forcar
        ? `arte-loja-${loja.id}-${Date.now()}`
        : `arte-loja-${loja.id}-${Math.floor(Date.now() / 900000)}`,
    });
    return resultado.ok;
  } catch {
    // Sem disparo, a loja segue aberta e vendendo normalmente; a
    // pendência fica marcada e o próximo ciclo tenta de novo.
    return false;
  }
}

// Salva a arte do vendedor na sessão da loja. Só vale para a loja
// aberta: arte de sessão fechada/trocada é recusada para a tarefa de
// um mercador antigo nunca sobrescrever a do mercador atual.
async function salvarArteLoja(
  ctx: Ctx, sessaoId: number,
  imagem: z.infer<typeof imagemRetratoSchema> | null,
): Promise<string | null> {
  const db = ctx.db<typeof schema>();
  const [loja] = await db.select().from(schema.shopSessions)
    .where(eq(schema.shopSessions.id, sessaoId));
  if (!loja) throw new Error("Esta loja não existe mais.");
  if (!imagem) {
    await db.update(schema.shopSessions)
      .set({ arteBlobKey: null, artePendente: 1, updatedAt: new Date() })
      .where(eq(schema.shopSessions.id, sessaoId));
    return null;
  }
  if (loja.aberta !== 1) {
    throw new Error(
      "Esta loja já fechou ou trocou de mercador; a arte dela não é mais salva. A loja atual gera a sua própria arte.",
    );
  }
  const bytes = decodificarBase64(imagem.dataBase64);
  if (bytes.length === 0 || bytes.length > 8 * 1024 * 1024) {
    throw new Error("A arte da loja precisa ter até 8 MB.");
  }
  const extensao = imagem.mimeType === "image/png" ? "png" : imagem.mimeType === "image/webp" ? "webp" : "jpg";
  const chave = `lojas/sessao-${sessaoId}-${Date.now()}.${extensao}`;
  await ctx.blobs.put(chave, bytes, { contentType: imagem.mimeType });
  const gravado = await ctx.blobs.head(chave).catch(() => null);
  if (!gravado || gravado.size === 0) {
    throw new Error("A arte da loja não gravou no armazenamento; tente salvar de novo.");
  }
  await db.update(schema.shopSessions)
    .set({ arteBlobKey: chave, artePendente: 0, updatedAt: new Date() })
    .where(eq(schema.shopSessions.id, sessaoId));
  return ctx.blobs.getUrl(chave);
}

async function lojaParaTela(ctx: Ctx) {
  const loja = await lojaAbertaAtual(ctx);
  if (!loja) return null;
  const db = ctx.db<typeof schema>();
  const estoque = await db.select().from(schema.shopStock)
    .where(eq(schema.shopStock.sessionId, loja.id))
    .orderBy(asc(schema.shopStock.sortOrder), asc(schema.shopStock.id));
  // Loja aberta sem arte: dispara a geração automática (na abertura,
  // ao abrir o painel com loja já aberta e, se falhar, de novo a cada
  // janela de 15 minutos — deduplicado, sem travar a tela nem a compra).
  if (loja.artePendente === 1 && !loja.arteBlobKey) {
    await dispararGeracaoArteLoja(ctx, loja);
  }
  let arteUrl: string | null = null;
  if (loja.arteBlobKey) {
    try { arteUrl = await ctx.blobs.getUrl(loja.arteBlobKey); } catch { arteUrl = null; }
  }
  return {
    id: loja.id,
    nome: loja.nome,
    tipo: loja.tipo,
    tipoRotulo: ROTULO_TIPO_LOJA[loja.tipo],
    local: loja.local,
    tamanho: loja.tamanho,
    descricao: loja.descricao,
    aceitaVenda: loja.aceitaVenda === 1,
    recompraPercentual: loja.recompraPercentual,
    arteUrl,
    artePendente: loja.artePendente === 1,
    estoque: estoque.map((i) => ({
      id: i.id, nome: i.nome, categoria: i.categoria, grupo: i.grupo,
      raridade: i.raridade, quantidade: i.quantidade, precoTO: i.precoTO,
      valorTO: i.valorTO, peso: i.peso, dano: i.dano, critico: i.critico,
      alcance: i.alcance, descricao: i.descricao, novo: i.novo === 1,
    })),
  };
}

// Trocar a foto/retrato (ou pedir nova arte) desatualiza os cut-ins e a
// arte vitruviana do inventário: a arte atual fica visível, marcada
// pendente, até a arte nova seguindo a foto nova ser definida.
async function marcarCutInsPendentes(ctx: Ctx, personagemId: number) {
  const db = ctx.db<typeof schema>();
  await db.batch([
    db.update(schema.characters).set({ vitruvianoPendente: 1 })
      .where(eq(schema.characters.id, personagemId)),
    db.update(schema.abilities).set({ cutinPendente: 1 })
      .where(and(
        eq(schema.abilities.characterId, personagemId),
        eq(schema.abilities.status, "desbloqueada"),
      )),
    db.update(schema.spells).set({ cutinPendente: 1 })
      .where(eq(schema.spells.characterId, personagemId)),
  ]);
}

async function pendenciasArte(ctx: Ctx, personagemId: number) {
  const db = ctx.db<typeof schema>();
  const personagem = await buscarPersonagem(ctx, personagemId);
  const [habilidades, magias] = await Promise.all([
    db.select().from(schema.abilities)
      .where(eq(schema.abilities.characterId, personagemId)),
    db.select().from(schema.spells)
      .where(eq(schema.spells.characterId, personagemId)),
  ]);
  // Blob do vitruviano ausente/vazio no armazenamento conta como
  // pendente mesmo com a chave na ficha: é a arte em branco que o
  // jogador vê no inventário, e ela precisa ser refeita.
  let vitruvianoQuebrado = false;
  if (personagem.vitruvianoBlobKey && personagem.vitruvianoPendente !== 1) {
    const meta = await ctx.blobs.head(personagem.vitruvianoBlobKey).catch(() => null);
    vitruvianoQuebrado = !meta || meta.size === 0 || !meta.contentType.startsWith("image/");
  }
  return {
    personagem,
    // Retrato só é gerado se falta ou se o jogador pediu outra arte
    // (novaArtePedida=1; em 2 o retrato novo já entrou). Foto enviada
    // pelo jogador nunca é substituída pela geração automática.
    retrato: !personagem.retratoBlobKey || personagem.novaArtePedida === 1,
    sprite: !personagem.spriteBlobKey
      || personagem.spritePendente === 1
      || personagem.novaArtePedida > 0,
    // Arte vitruviana personalizada do inventário: pendente se nunca
    // foi definida, se a foto trocou / nova arte foi pedida, se saiu
    // fora do estilo Record of Lodoss War ou se o blob quebrou.
    vitruviano: !personagem.vitruvianoBlobKey
      || personagem.vitruvianoPendente === 1
      || vitruvianoQuebrado,
    cutinsHabilidade: habilidades
      .filter((a) => a.status === "desbloqueada" && (!a.cutinBlobKey || a.cutinPendente === 1))
      .map((a) => ({ id: a.id, nome: a.nome })),
    cutinsMagia: magias
      .filter((m) => !m.cutinBlobKey || m.cutinPendente === 1)
      .map((m) => ({ id: m.id, nome: m.nome })),
  };
}

// Passo final da tarefa de artes: gerar a cabecinha do mapa na hora,
// já com o retrato atual definido. Quem sincroniza a party e gera a
// cabecinha é o próprio mapa (gerarCabecinhasPendentes com forcar,
// para não ficar preso no cooldown da sincronização periódica dele);
// esta tarefa só chama, sem gerar cabecinha na mão nem tocar em
// posição, alfinetes, lugares, mural ou missões do mapa.
function instrucaoCabecinhaMapa(motivo: string): string {
  return `4. CABECINHA DO MAPA — MESMA REGRA DO JOGADOR ("mesma coisa no mapa, já gere quando eu salvar o personagem"): depois de definir as artes do painel acima (para a cabecinha seguir o retrato ATUAL, já com a foto nova; mesmo se alguma arte do painel falhar depois da nova tentativa, chame assim mesmo), chame a ação gerarCabecinhasPendentes do artefato mapa-interativo-de-arton com { motivo: ${JSON.stringify(motivo)}, forcar: true }. Ela sincroniza a party do Mapa Interativo de Arton com este painel na hora (principal no centro, aliados ao redor; personagem/aliado novo entra, quem saiu do painel sai, foto trocada marca a cabecinha pendente) e dispara em segundo plano a geração das cabecinhas chibi adesivo pendentes, fiéis aos retratos do painel — a party nasce completa sem o jogador abrir o mapa nem esperar a conferência periódica. NÃO gere a cabecinha você mesmo nesta tarefa e NÃO mexa em posição, alfinetes, lugares, mural nem missões do mapa. Se a chamada voltar disparado=false, tente de novo uma vez.`;
}

// Disparo instantâneo só do mapa, para salvamento que mexe na party
// sem deixar arte do painel pendente (ex.: primeiro retrato definido
// com o resto já pronto, nome/papel mudados, personagem excluído):
// tarefa curta que chama gerarCabecinhasPendentes do mapa na hora.
async function dispararCabecinhaMapa(
  ctx: Ctx, motivo: string, dedupeKey: string,
): Promise<boolean> {
  const mensagem = [
    `Cabecinha do mapa na hora — Painel de Personagens — Mundo Aberto (Tormenta 20). Motivo: ${motivo}. Regra do jogador: salvou/criou o personagem no painel, a cabecinha chibi adesivo dele no Mapa Interativo de Arton já é gerada e a party montada/atualizada sozinha, sem ele precisar avisar no chat nem abrir o mapa. Faça agora em segundo plano, sem pedir confirmação.`,
    `1. Chame a ação gerarCabecinhasPendentes do artefato mapa-interativo-de-arton com { motivo: ${JSON.stringify(motivo)}, forcar: true }. Ela sincroniza a party do mapa com os personagens atuais deste painel (principal no centro, aliados ao redor; novo entra, quem saiu sai, foto trocada marca pendente) e dispara em segundo plano a geração das cabecinhas chibi adesivo pendentes, fiéis aos retratos do painel.`,
    `2. Se a chamada voltar disparado=false, tente de novo uma vez. NÃO gere cabecinha você mesmo nesta tarefa, NÃO altere nenhuma ficha do painel e NÃO mexa em posição, alfinetes, lugares, mural nem missões do mapa.`,
  ].join("\n");
  try {
    const resultado = await ctx.agent.spawnTask(mensagem, { dedupeKey });
    return resultado.ok;
  } catch {
    // Sem disparo, o mapa ainda sincroniza ao abrir e na conferência
    // periódica; o salvamento no painel já está feito.
    return false;
  }
}

async function dispararGeracaoArte(
  ctx: Ctx, personagemId: number, motivo: string,
  opcoes: {
    novaGeracao?: boolean;
    // Salvamento que mexe na party do mapa (criar, trocar/remover
    // foto, mudar nome/papel, gerar agora): mesmo sem arte do painel
    // pendente, a cabecinha do mapa é chamada na hora.
    mapaSemPendencia?: boolean;
    // Nas gerações do grupo todo, só a última tarefa chama o mapa
    // (uma sincronização cobre a party inteira).
    semMapa?: boolean;
  } = {},
) {
  const pendencias = await pendenciasArte(ctx, personagemId);
  const totalCutins = pendencias.cutinsHabilidade.length + pendencias.cutinsMagia.length;
  const resumo = {
    disparado: false,
    retratoPendente: pendencias.retrato,
    spritePendente: pendencias.sprite,
    vitruvianoPendente: pendencias.vitruviano,
    cutinsPendentes: totalCutins,
  };
  if (!pendencias.retrato && !pendencias.sprite && !pendencias.vitruviano && totalCutins === 0) {
    if (pendencias.personagem.artePendente === 1) {
      const db = ctx.db<typeof schema>();
      await db.update(schema.characters)
        .set({ artePendente: 0, updatedAt: new Date() })
        .where(eq(schema.characters.id, personagemId));
    }
    // Sem arte do painel pendente, mas o salvamento mexe na party
    // (personagem novo, foto trocada, nome/papel mudados): a
    // cabecinha do mapa ainda é chamada na hora. Pedido explícito de
    // gerar de novo usa chave única; salvamento comum deduplica em
    // janelas de 10 minutos para não acordar tarefa a cada save.
    if (opcoes.mapaSemPendencia && !opcoes.semMapa) {
      resumo.disparado = await dispararCabecinhaMapa(
        ctx, motivo,
        opcoes.novaGeracao
          ? `cabecinha-mapa-personagem-${personagemId}-${Date.now()}`
          : `cabecinha-mapa-personagem-${personagemId}-${Math.floor(Date.now() / 600000)}`,
      );
    }
    return resumo;
  }
  const assinatura = [
    pendencias.retrato ? "retrato" : "",
    pendencias.sprite ? "sprite" : "",
    pendencias.vitruviano ? "vitruviano-lodoss-ova1990-seminua-panos" : "",
    ...pendencias.cutinsHabilidade.map((c) => `h${c.id}`),
    ...pendencias.cutinsMagia.map((c) => `m${c.id}`),
    // A tarefa também chama a cabecinha do mapa no fim; a assinatura
    // marca isso para não colidir com tarefa antiga sem esse passo.
    opcoes.semMapa ? "" : "cabecinha-mapa",
  ].filter(Boolean).join("-");
  // Pedido explícito de gerar de novo cancela a tentativa anterior e
  // começa uma nova: sobe a geração vigente (a tarefa antiga, se ainda
  // estiver rodando, tem o salvamento do vitruviano recusado) e usa
  // chave de deduplicação única, para o disparo nunca ser engolido
  // como "já em andamento" pela tentativa cancelada.
  let geracao = pendencias.personagem.vitruvianoGeracao;
  if (opcoes.novaGeracao) {
    geracao += 1;
    const db = ctx.db<typeof schema>();
    await db.update(schema.characters)
      .set({ vitruvianoGeracao: geracao, updatedAt: new Date() })
      .where(eq(schema.characters.id, personagemId));
  }
  const listaCutins = [
    ...pendencias.cutinsHabilidade.map((c) => `habilidade id ${c.id} (${c.nome})`),
    ...pendencias.cutinsMagia.map((c) => `magia id ${c.id} (${c.nome})`),
  ].join("; ");
  const mensagem = [
    `Geração automática de artes pendentes do Painel de Personagens — Mundo Aberto (Tormenta 20). Motivo: ${motivo}. Personagem id ${personagemId}. O personagem foi salvo/mexido no painel e o jogador NÃO vai avisar no chat: esta tarefa é o aviso — faça tudo agora em segundo plano, sem pedir confirmação.`,
    opcoes.novaGeracao
      ? `CANCELAMENTO E NOVA GERAÇÃO: o jogador cancelou a geração anterior e pediu para começar uma nova — esta tarefa É a geração nova (geração ${geracao} da arte vitruviana deste personagem) e substitui qualquer tentativa anterior ainda em andamento. Ignore o que a tentativa anterior possa ter feito; gere do zero o que estiver pendente e salve a arte vitruviana com definirVitruviano({ id: ${personagemId}, imagem: { "$file": "<caminho do arquivo gerado>" }, geracao: ${geracao} }) — o número da geração confirma que este salvamento é o da geração vigente (salvamento de geração antiga é recusado).`
      : "",
    `1. Leia a ficha atual com a ação listarPersonagens deste painel e confira as pendências do personagem id ${personagemId}: artePendente, spritePendente, novaArtePedida, vitruvianoPendente, vitruvianoGeracao e cutinPendente das habilidades desbloqueadas e magias conhecidas. Se vitruvianoGeracao estiver maior que ${geracao}, esta geração foi cancelada e substituída por outra mais nova: encerre sem gerar nem salvar nada. Se já estiver tudo definido (outra tarefa completou antes), encerre sem gerar nada.`,
    `2. NOVO PADRÃO DO JOGADOR: TODAS as artes do painel agora são no estilo Record of Lodoss War (OVA clássico de 1990, design de Yutaka Izubuchi, como no pôster de referência dele) — retrato, sprite chibi, arte vitruviana do inventário, cut-ins e imagens do Diário; arte antiga no design clássico de Tormenta simples e limpo ou em qualquer outro estilo NÃO conta mais como arte final e é refeita nesse molde, mantendo rosto, cabelo, sexo, raça, roupa e equipamento do personagem. Gere SOMENTE o que estiver pendente, nesta ordem: retrato, depois sprite, depois a arte vitruviana do inventário, depois cut-ins. Use a descrição/aparência, sexo, raça/classe e itens equipados da ficha; sprite, vitruviano e cut-ins seguem a foto/retrato ATUAL como referência visual (mesmo rosto, cabelo, sexo, raça, roupa e equipamento). ${ESCOPO_ESTILO_ARTES}`,
    pendencias.retrato
      ? `- RETRATO pendente: gere ${DESCRICAO_RETRATO} e salve com definirRetrato({ id: ${personagemId}, imagem: { "$file": "<caminho do arquivo gerado>" } }).`
      : `- Retrato já definido: NÃO substitua a foto/retrato atual (foto enviada pelo jogador tem prioridade e fica intocada).`,
    pendencias.sprite
      ? `- SPRITE pendente: gere ${DESCRICAO_SPRITE} e salve com definirSprite({ id: ${personagemId}, imagem: { "$file": "<caminho do arquivo gerado>" } }).`
      : "",
    pendencias.vitruviano
      ? `- VITRUVIANO DO INVENTÁRIO pendente: gere ${DESCRICAO_VITRUVIANO} e salve com definirVitruviano({ id: ${personagemId}, imagem: { "$file": "<caminho do arquivo gerado>" }, geracao: ${geracao} }). É a arte personalizada deste personagem imitando O Homem Vitruviano no boneco de equipamentos do inventário dele, no NOVO padrão pedido pelo jogador (personagem SEMINU, apenas com panos de tecido cobrindo as partes íntimas, resto do corpo visível — substitui o antigo 100% nu e o mosaico de reserva) — não use o boneco genérico nem a arte de outro personagem. ${INSTRUCAO_VITRUVIANO_SEMINUO} No salvamento desta arte, inclua geracao: ${geracao}.`
      : "",
    totalCutins > 0
      ? `- CUT-INS pendentes (${listaCutins}): para cada um, gere ${DESCRICAO_CUTIN}, com efeito condizente com aquela habilidade/magia específica, e salve com definirCutIn({ tipo: "habilidade" ou "magia", id: <id da habilidade/magia>, imagem: { "$file": "<caminho do arquivo gerado>" } }).`
      : "",
    `3. Confira de novo com listarPersonagens: artePendente, spritePendente, novaArtePedida e vitruvianoPendente falsos e nenhum cutinPendente restante. Se uma geração falhar, tente de novo uma vez. Não altere nenhum outro dado da ficha.`,
    opcoes.semMapa ? "" : instrucaoCabecinhaMapa(motivo),
  ].filter(Boolean).join("\n");
  try {
    const resultado = await ctx.agent.spawnTask(mensagem, {
      dedupeKey: opcoes.novaGeracao
        ? `artes-lodoss-personagem-${personagemId}-${assinatura}-geracao-${geracao}-${Date.now()}`
        : `artes-lodoss-personagem-${personagemId}-${assinatura}`,
    });
    return { ...resumo, disparado: resultado.ok };
  } catch {
    // A ficha já foi salva; sem disparo, o aviso continua na tela com o
    // botão de gerar agora (gerarArtesPendentes).
    return resumo;
  }
}

export const Actions = {
  listarPersonagens: defineAction({
    description:
      "Lista o personagem principal e os aliados da campanha em mundo aberto com as fichas completas (status, atributos, perícias, história, inventário, habilidades, magias e conquistas). Confira artePendente/spritePendente/novaArtePedida de cada um no início do turno: spritePendente=true significa que a foto/retrato mudou e o sprite ficou desatualizado — o mestre regenera o sprite fiel à foto nova e salva com definirSprite no mesmo turno, sem esperar o jogador pedir; novaArtePedida=true significa que o jogador clicou em gerar outra arte — o mestre gera retrato novo no estilo Record of Lodoss War (OVA clássico de 1990, design de Yutaka Izubuchi — NOVO padrão de TODAS as artes do painel pedido pelo jogador com o pôster de referência, substituindo o design clássico de Tormenta simples e limpo; retrato, sprite chibi, arte vitruviana do inventário, cut-ins e imagens do Diário seguem esse estilo, e arte antiga em outro estilo não conta mais como arte final; correção de escopo do jogador: a volta ao estilo anterior vale SOMENTE para as cabecinhas chibi de adesivo do Mapa Interativo de Arton, outro programa — o painel NÃO volta e o vitruviano não é o único em Lodoss) seguindo a descrição, aparência, sexo, raça/classe e itens equipados (arma/armadura equipadas visíveis), salva com definirRetrato e depois gera sprite novo seguindo a foto nova e salva com definirSprite, tudo no mesmo turno; a arte atual fica visível até a nova ser definida. CUT-IN DE HABILIDADE: habilidade desbloqueada ou magia conhecida com cutinPendente=true está sem a arte de cut-in ou com o cut-in desatualizado pela troca de foto (a arte antiga continua visível até a nova entrar) em composição dinâmica tipo Grand Chase/Elsword desenhada no estilo Record of Lodoss War, que o jogador pediu em exibição na parte das Habilidades — o mestre gera o cut-in fiel ao retrato atual e salva com definirCutIn (se forem muitas, priorize habilidades ativas/com custo de PM e as magias mais usadas, completando o restante nos turnos seguintes sem o jogador precisar cobrar). VITRUVIANO DO INVENTÁRIO: cada personagem tem a SUA arte personalizada imitando O Homem Vitruviano no boneco de equipamentos do inventário (vitruvianoUrl); vitruvianoPendente=true significa que ela ainda não existe ou ficou desatualizada (troca de foto, pedido de outra arte ou o NOVO padrão de estilo Record of Lodoss War de todas as artes) — o mestre gera a arte fiel ao retrato atual (personagem SEMINU, apenas com panos de tecido cobrindo as partes íntimas — faixa no quadril e, nas femininas, faixa cobrindo os seios — resto do corpo visível, no círculo e quadrado; padrão novo do jogador que substitui o antigo 100% nu e o mosaico de reserva: nada de nudez integral nem mosaico/tarja) e salva com definirVitruviano no mesmo turno, sem esperar o jogador pedir; para completar o grupo todo de uma vez, chame gerarVitruvianosPendentes. Se o resultado voltar 100% nu/partes expostas, com mosaico/tarja ou vestido demais (roupa/armadura/manequim liso), não salve como final: gere de novo seminua com os panos e salve sempre sem mosaico. vitruvianoMosaico=true é só legado de artes antigas (a tela ainda aplica o efeito sobre elas); arte nova nunca leva mosaico. GERAÇÃO AUTOMÁTICA: SEMPRE que o personagem é salvo/criado (na tela ou pelo mestre no chat), a ficha é salva, a foto é trocada, outra arte é pedida ou um poder é escolhido na árvore, o próprio painel dispara uma tarefa em segundo plano do mestre para gerar retrato/sprite/vitruviano/cut-ins pendentes E, no fim dela, chama gerarCabecinhasPendentes do Mapa Interativo de Arton (mapa-interativo-de-arton, forcar=true): MESMA COISA NO MAPA — salvou o personagem, a cabecinha chibi adesivo dele já é gerada na hora e a party montada/atualizada sozinha (principal no centro, aliados ao redor, fiéis ao retrato atual), sem esperar abrir o mapa nem a conferência periódica; foto trocada/removida, outra arte pedida, nome/papel mudados e personagem excluído também sincronizam a party na hora. O jogador não precisa avisar no chat nem pedir a imagem. Se você (mestre) encontrar pendência fora dessa tarefa, gere no mesmo turno ou chame gerarArtesPendentes para disparar a geração em segundo plano. EFEITOS, CONDIÇÕES E BUFFS: cada ficha traz `efeitos` ativos (condições, buffs, debuffs, doenças, venenos e ambiente dos PDFs do jogador, com modificadores, duração e PV temporários). Em combate e fora dele, o mestre registra tudo com aplicarEfeito (pelo catalogoId do catálogo — ex.: 'abalado', 'bencao', 'em-chamas', 'peconha-potente', 'fome-e-sede' — ou personalizado), avança o tempo com avancarEfeitos (rodada/cena/dia/descanso) e remove com removerEfeito quando a causa termina; os modificadores efetivos já aparecem somados no Status da ficha (chips, duração e detalhe somente leitura), sem alterar os valores-base. O jogador NÃO ativa, remove nem avança efeito nenhum pela tela: a antiga aba de efeitos virou Wiki de Efeitos somente leitura/consulta (catálogo completo com busca e descrições, sem aplicar), porque efeito deve ser espontâneo como num jogo — só entra/sai pelo que acontece na história, registrado por você (mestre) com estas ações; chamada vinda da página do painel é recusada pelo servidor. Os efeitos são linkados às fontes que os aplicam (habilidades, armas/itens, magias, armadilhas e situações/ambiente, com gatilho, resistência/CD e duração na Wiki de Efeitos e chips 'pode aplicar' em cada habilidade/arma/magia): quando o gatilho acontecer na cena, aplique com aplicarEfeito nomeando a fonte em `fonte`. LOJA IMERSIVA (pedido do jogador): NADA de comprar itens pela Wiki — a Wiki de Itens é só consulta/planejamento, sem botão de compra e sem adicionar item por ela. Comprar e vender só acontece na aba Loja, que fica BLOQUEADA por padrão e só desbloqueia na presença de mercadores, lojas, feiras, ferreiros, alquimistas etc. na cena: quando o personagem estiver diante de um mercador/loja, VOCÊ (mestre) chama abrirLoja com nome do mercador/local, tipo e tamanho do lugar; quando o grupo sair, chama fecharLoja e ela volta a bloquear. O estoque NÃO é conhecido de antemão pelo jogador: cada mercador/loja tem itens próprios e imprevisíveis, sorteados na abertura conforme tipo de loja, local, tamanho do lugar e raridade, com preços em TO e quantidades limitadas — nem todo item da Wiki aparece, pode esgotar e muda entre visitas/mercadores; não revele o estoque antes de abrir nem prometa item específico da Wiki numa loja qualquer (se a história pedir um item certo, monte o estoque na mão em abrirLoja/atualizarEstoqueLoja). Sem mercador presente, nenhuma compra é possível: o servidor recusa comprarItemLoja/venderItem com a loja fechada, e item novo fora da loja só entra pelo mestre na história (saque, recompensa, fabricação) com adicionarItem. `loja` nesta listagem vem nula quando bloqueada e com o estoque quando aberta. ARTE DO VENDEDOR (pedido do jogador): enquanto a loja estiver disponível, a aba Loja fica piscando e brilhando em dourado chamando atenção (para ao fechar/bloquear); ao abrir uma loja, o painel gera AUTOMATICAMENTE em segundo plano uma arte do vendedor e da sua loja no estilo Record of Lodoss War, condizente com nome, tipo, local e tamanho, exibida no topo da aba com os itens do estoque abaixo — uma por sessão/mercador (`loja.arteUrl`), loja nova gera arte nova. Se `loja.artePendente=true` persistir (geração falhou), gere a arte no turno e salve com definirArteLoja ou redisparar com gerarArteLoja; a loja funciona normalmente sem a arte enquanto isso.",
    request: z.object({}),
    response: z.object({
      personagens: z.array(personagemSchema),
      novidadesDiario: z.object({
        criaturas: z.number(), missoes: z.number(),
        batalhas: z.number(), npcs: z.number(),
      }),
      loja: lojaSchema.nullable(),
    }),
    async handler(ctx) {
      const db = ctx.db<typeof schema>();
      const [chars, skills, items, abilities, spells, achievements, wishlist, movements, effects,
        novosCriaturas, novosMissoes, novosBatalhas, novosNpcs] = await Promise.all([
        db.select().from(schema.characters).orderBy(asc(schema.characters.sortOrder), asc(schema.characters.id)),
        db.select().from(schema.skills).orderBy(asc(schema.skills.sortOrder), asc(schema.skills.id)),
        db.select().from(schema.items).orderBy(asc(schema.items.sortOrder), asc(schema.items.id)),
        db.select().from(schema.abilities).orderBy(asc(schema.abilities.sortOrder), asc(schema.abilities.id)),
        db.select().from(schema.spells).orderBy(asc(schema.spells.circulo), asc(schema.spells.sortOrder), asc(schema.spells.id)),
        db.select().from(schema.achievements).orderBy(asc(schema.achievements.id)),
        db.select().from(schema.wishlistItems).orderBy(asc(schema.wishlistItems.id)),
        db.select().from(schema.itemMovements).orderBy(desc(schema.itemMovements.id)),
        db.select().from(schema.characterEffects).orderBy(asc(schema.characterEffects.sortOrder), asc(schema.characterEffects.id)),
        db.select({ novo: schema.diaryCreatures.novo }).from(schema.diaryCreatures),
        db.select({ novo: schema.diaryMissions.novo }).from(schema.diaryMissions),
        db.select({ novo: schema.diaryBattles.novo }).from(schema.diaryBattles),
        db.select({ novo: schema.diaryNpcs.novo }).from(schema.diaryNpcs),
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
      const vitruvianoUrls = new Map<number, string | null>();
      // Vitruviano com chave na ficha mas blob ausente/vazio/não-imagem
      // no armazenamento: a tela receberia uma URL que carrega em
      // branco. Nesse caso a URL vai nula (boneco genérico aparece) e
      // a arte volta a contar como pendente para ser refeita.
      const vitruvianoQuebrado = new Set<number>();
      const conquistaUrls = new Map<number, string | null>();
      const cutinHabilidadeUrls = new Map<number, string | null>();
      const cutinMagiaUrls = new Map<number, string | null>();
      await Promise.all([
        ...achievements.map(async (a) => {
          conquistaUrls.set(a.id, await urlImagemDiario(ctx, a.imagemBlobKey));
        }),
        ...abilities.map(async (a) => {
          if (!a.cutinBlobKey) cutinHabilidadeUrls.set(a.id, null);
          else {
            try { cutinHabilidadeUrls.set(a.id, await ctx.blobs.getUrl(a.cutinBlobKey)); }
            catch { cutinHabilidadeUrls.set(a.id, null); }
          }
        }),
        ...spells.map(async (m) => {
          if (!m.cutinBlobKey) cutinMagiaUrls.set(m.id, null);
          else {
            try { cutinMagiaUrls.set(m.id, await ctx.blobs.getUrl(m.cutinBlobKey)); }
            catch { cutinMagiaUrls.set(m.id, null); }
          }
        }),
      ]);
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
        if (!c.vitruvianoBlobKey) vitruvianoUrls.set(c.id, null);
        else {
          try {
            const meta = await ctx.blobs.head(c.vitruvianoBlobKey);
            if (!meta || meta.size === 0 || !meta.contentType.startsWith("image/")) {
              vitruvianoQuebrado.add(c.id);
              vitruvianoUrls.set(c.id, null);
            } else {
              vitruvianoUrls.set(c.id, await ctx.blobs.getUrl(c.vitruvianoBlobKey));
            }
          } catch {
            vitruvianoQuebrado.add(c.id);
            vitruvianoUrls.set(c.id, null);
          }
        }
      }));
      return {
        novidadesDiario: {
          criaturas: novosCriaturas.filter((r) => r.novo === 1).length,
          missoes: novosMissoes.filter((r) => r.novo === 1).length,
          batalhas: novosBatalhas.filter((r) => r.novo === 1).length,
          npcs: novosNpcs.filter((r) => r.novo === 1).length,
        },
        // Loja bloqueada = null (estoque nem aparece: o jogador não
        // sabe de antemão o que o próximo mercador vai ter).
        loja: await lojaParaTela(ctx),
        personagens: ordenados.map((c) => ({
          id: c.id,
          nome: c.nome,
          papel: c.papel,
          sexo: c.sexo,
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
          // Derivado das pendências reais: flag antiga com retrato,
          // sprite e cut-ins já definidos não mostra aviso eterno.
          artePendente: c.artePendente === 1
            && (!c.retratoBlobKey || !c.spriteBlobKey
              || c.spritePendente === 1 || c.novaArtePedida > 0),
          spritePendente: c.spritePendente === 1,
          novaArtePedida: c.novaArtePedida > 0,
          vitruvianoUrl: vitruvianoUrls.get(c.id) ?? null,
          vitruvianoPendente: !c.vitruvianoBlobKey || c.vitruvianoPendente === 1
            || vitruvianoQuebrado.has(c.id),
          vitruvianoMosaico: c.vitruvianoMosaico === 1,
          vitruvianoGeracao: c.vitruvianoGeracao,
          novo: c.novo === 1,
          efeitos: effects
            .filter((e) => e.characterId === c.id)
            .map((e) => ({
              id: e.id, catalogoId: e.catalogoId, nome: e.nome,
              categoria: e.categoria, fonte: e.fonte, descricao: e.descricao,
              modificadores: parseModificadores(e.modificadores),
              duracaoTipo: e.duracaoTipo, duracaoRestante: e.duracaoRestante,
              duracaoTotal: e.duracaoTotal, pvTemporarios: e.pvTemporarios,
              danoRecorrente: e.danoRecorrente, encerramento: e.encerramento,
              notas: e.notas, novo: e.novo === 1,
            })),
          pericias: skills
            .filter((s) => s.characterId === c.id)
            .map((s) => ({ id: s.id, nome: s.nome, atributo: s.atributo, bonus: s.bonus, treinada: s.treinada === 1, novo: s.novo === 1 })),
          itens: items
            .filter((i) => i.characterId === c.id)
            .map((i) => ({
              id: i.id, nome: i.nome, categoria: i.categoria, quantidade: i.quantidade,
              peso: i.peso, valorTO: i.valorTO, equipado: i.equipado === 1,
              dano: i.dano, critico: i.critico, alcance: i.alcance, descricao: i.descricao,
              novo: i.novo === 1,
            })),
          habilidades: abilities
            .filter((a) => a.characterId === c.id)
            .map((a) => ({
              id: a.id, nome: a.nome, tipo: a.tipo, descricao: a.descricao,
              custoPM: a.custoPM, status: a.status, preRequisitos: a.preRequisitos,
              cutinUrl: cutinHabilidadeUrls.get(a.id) ?? null,
              cutinPendente: a.status === "desbloqueada" && (!a.cutinBlobKey || a.cutinPendente === 1),
              parentId: a.parentId, novo: a.novo === 1,
            })),
          magias: spells
            .filter((m) => m.characterId === c.id)
            .map((m) => ({
              id: m.id, nome: m.nome, circulo: m.circulo, escola: m.escola,
              custoPM: m.custoPM, descricao: m.descricao,
              cutinUrl: cutinMagiaUrls.get(m.id) ?? null,
              cutinPendente: !m.cutinBlobKey || m.cutinPendente === 1,
              novo: m.novo === 1,
            })),
          conquistas: achievements
            .filter((a) => a.characterId === c.id)
            .map((a) => ({
              id: a.id, data: a.data, titulo: a.titulo,
              descricao: a.descricao, categoria: a.categoria, novo: a.novo === 1,
              imagemUrl: conquistaUrls.get(a.id) ?? null,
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

  marcarNovidadesVistas: defineAction({
    description:
      "Marca novidades como já vistas pelo jogador (personagem, perícia, item, habilidade, magia, efeito, conquista, criatura, missão, batalha ou NPC): o quadro amarelo de 'novo' aparece uma única vez, quando ele ganha algo novo, e some assim que ele vê — a tela chama esta ação ao exibir a seção da novidade. Não usar para esconder novidade que o jogador ainda não viu na tela.",
    request: z.object({
      tipo: z.enum(["personagem", "pericia", "item", "habilidade", "magia", "efeito", "conquista", "criatura", "missao", "batalha", "npc"]),
      ids: z.array(z.number().int().positive()).max(500),
    }),
    response: ok,
    async handler(ctx, args): Promise<z.infer<typeof ok>> {
      if (args.ids.length === 0) return { ok: true };
      const db = ctx.db<typeof schema>();
      switch (args.tipo) {
          case "personagem": await db.update(schema.characters).set({ novo: 0 }).where(inArray(schema.characters.id, args.ids)); break;
          case "pericia": await db.update(schema.skills).set({ novo: 0 }).where(inArray(schema.skills.id, args.ids)); break;
          case "item": await db.update(schema.items).set({ novo: 0 }).where(inArray(schema.items.id, args.ids)); break;
          case "habilidade": await db.update(schema.abilities).set({ novo: 0 }).where(inArray(schema.abilities.id, args.ids)); break;
          case "magia": await db.update(schema.spells).set({ novo: 0 }).where(inArray(schema.spells.id, args.ids)); break;
          case "efeito": await db.update(schema.characterEffects).set({ novo: 0 }).where(inArray(schema.characterEffects.id, args.ids)); break;
          case "conquista": await db.update(schema.achievements).set({ novo: 0 }).where(inArray(schema.achievements.id, args.ids)); break;
          case "criatura": await db.update(schema.diaryCreatures).set({ novo: 0 }).where(inArray(schema.diaryCreatures.id, args.ids)); break;
          case "missao": await db.update(schema.diaryMissions).set({ novo: 0 }).where(inArray(schema.diaryMissions.id, args.ids)); break;
          case "batalha": await db.update(schema.diaryBattles).set({ novo: 0 }).where(inArray(schema.diaryBattles.id, args.ids)); break;
          case "npc": await db.update(schema.diaryNpcs).set({ novo: 0 }).where(inArray(schema.diaryNpcs.id, args.ids)); break;
      }
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  criarPersonagem: defineAction({
    description:
      "Cria o personagem principal ou um aliado SOMENTE pela criação estruturada de Tormenta 20: envie 'criacao' completa (sexo obrigatório — 'Masculino', 'Feminino' ou texto livre do jogador — e raça/classe/origem/devoção dos catálogos; atributosBase comprados por pontos — tudo começa em 0, 10 pontos, custo -1=-1, 0=0, 1=1, 2=2, 3=4, 4=7, máximo 4 antes da raça; atributosRacaEscolhidos para o +1 flexível da raça; perícias separadas por fonte em periciaFixaClasseEscolhida/periciasClasse/beneficiosOrigem/periciasInteligencia/periciasRaca/periciasSubstitutas; escolhasRaca/escolhasClasse só até o nível; poderesGeraisRaca/poderOrigemEscolhido/poderesConcedidos legais; escolasMagia/magiasClasse/magiasExtras só para conjurador e na quantidade do nível; equipamento inicial dentro das proficiências, pacote da origem e compras debitadas do dinheiro inicial 4d6 no 1º nível). O servidor recalcula atributos finais, PV/PM, Defesa, resistências, XP, dinheiro, perícias, habilidades, magias e itens; valor final divergente ou escolha ilegal é rejeitado com o motivo em português. ARTE OBRIGATÓRIA: envie 'retrato' e 'sprite' gerados no molde do jogador — retrato no estilo Record of Lodoss War (OVA clássico de 1990, design de Yutaka Izubuchi, como no pôster de referência do jogador: traço fino e detalhado, rostos expressivos, cabelo em mechas bem desenhadas, armaduras/roupas medievais detalhadas e verossímeis, cel-shading de OVA antigo com cores profundas levemente dessaturadas, sem copiar personagens de Record of Lodoss War) — é o padrão de TODAS as artes do painel (retrato, sprite, vitruviano, cut-ins e Diário), da cintura pra cima segurando a arma/ferramenta, fundo escuro mínimo/quase limpo, condizente com o sexo escolhido, raça, classe, aparência e equipamento; sprite chibi animado fiel ao retrato, desenhado no mesmo estilo Record of Lodoss War adaptado para chibi, no padrão da referência do jogador (vista três-quartos dinâmica para a direita, folha 4x5 polida parado/idle, andando, ataque, golpeado e caído ajoelhado apoiado na arma; SEM costas, SEM perfil puro, SEM vista de cima e SEM deitado na horizontal), salvo na ficha — criação com retrato e sprite juntos nasce sem pendência nenhuma; sem os dois, o personagem nasce com arte pendente e aviso visível no painel; a arte vitruviana personalizada do inventário (o personagem imitando O Homem Vitruviano, SEMINU apenas com panos de tecido cobrindo as partes íntimas — faixa no quadril e, nas femininas, faixa cobrindo os seios — resto do corpo visível, desenhada no estilo Record of Lodoss War e fiel ao retrato; padrão novo que substitui o antigo 100% nu e o mosaico de reserva) também nasce pendente para todo personagem novo; REGRA FIXA DO JOGADOR — SEMPRE QUE O PERSONAGEM FOR SALVO/CRIADO, ESSA IMAGEM É GERADA AUTOMATICAMENTE: tenha a criação sido feita pelo jogador na tela ou pelo mestre no chat, o próprio painel dispara na hora, em segundo plano, a geração do retrato, do sprite, do vitruviano do inventário e dos cut-ins das habilidades desbloqueadas/magias pendentes e, no fim, chama gerarCabecinhasPendentes do Mapa Interativo de Arton: a cabecinha chibi adesivo do personagem novo/aliado já é gerada na hora e ele entra na party do mapa sozinho, fiel ao retrato (o jogador não precisa avisar no chat nem pedir a imagem; o mestre não precisa gerar na mão nem chamar gerarArtesPendentes, embora possa gerar no turno se quiser — a tarefa em segundo plano confere as pendências antes e não duplica o que já estiver definido). Foto enviada pelo jogador tem prioridade no retrato; e sempre que a foto for trocada depois, o sprite segue: a troca marca spritePendente e o mestre regenera o sprite fiel à foto nova no mesmo turno. Aliado criado pelo mestre segue exatamente o mesmo molde e as mesmas regras.",
    request: z.object({
      nome: texto(80).min(1), ...camposPersonagem,
      criacao: criacaoPersonagemSchema.optional(),
      retrato: imagemRetratoSchema.optional(),
      sprite: imagemRetratoSchema.optional(),
    }),
    response: z.object({
      id: z.number(), artePendente: z.boolean(), spritePendente: z.boolean(),
      novaArtePedida: z.boolean(), geracaoArteDisparada: z.boolean(),
    }),
    async handler(ctx, args) {
      if (!args.criacao) {
        throw new Error(
          "Criação recusada: envie a criação estruturada completa (criacao) para validar atributos por pontos, perícias por fonte, poderes/magias legais e equipamento inicial. Personagem novo não entra com atributo ou perícia infinita.",
        );
      }
      const criacao = args.criacao as EntradaCriacaoPersonagem;
      if (normalizarTexto(args.nome) !== normalizarTexto(criacao.nome)) {
        throw new Error("O nome da ficha e o nome da criação estruturada precisam ser o mesmo.");
      }
      const plano = montarPlanoCriacao(criacao, REGRAS_CRIACAO, ITENS_CRIACAO);
      const esperado = plano.personagem;
      const divergencias: string[] = [];
      const conferir = (rotulo: string, enviado: unknown, calculado: unknown) => {
        if (enviado !== undefined && enviado !== calculado) {
          divergencias.push(`${rotulo} enviado (${String(enviado)}) difere do calculado pelas regras (${String(calculado)})`);
        }
      };
      conferir("papel", args.papel, esperado.papel);
      conferir("sexo", args.sexo, esperado.sexo);
      conferir("classe", args.classe, esperado.classe);
      conferir("origem", args.origem, esperado.origem);
      conferir("devoção", args.devocao, esperado.devocao);
      conferir("alinhamento", args.alinhamento, esperado.alinhamento);
      conferir("tamanho", args.tamanho, esperado.tamanho);
      conferir("nível", args.nivel, esperado.nivel);
      conferir("escolhas de poder pendentes", args.escolhasPoderPendentes, esperado.escolhasPoderPendentes);
      conferir("XP", args.xp, esperado.xp);
      conferir("PV atual", args.pvAtual, esperado.pvAtual);
      conferir("PV máximo", args.pvMax, esperado.pvMax);
      conferir("PM atual", args.pmAtual, esperado.pmAtual);
      conferir("PM máximo", args.pmMax, esperado.pmMax);
      conferir("Defesa", args.defesa, esperado.defesa);
      conferir("deslocamento", args.deslocamento, esperado.deslocamento);
      conferir("Iniciativa", args.iniciativa, esperado.iniciativa);
      conferir("Fortitude", args.fortitude, esperado.fortitude);
      conferir("Reflexos", args.reflexos, esperado.reflexos);
      conferir("Vontade", args.vontade, esperado.vontade);
      conferir("condições", args.condicoes, esperado.condicoes);
      conferir("dinheiro (TO)", args.dinheiroTO, esperado.dinheiroTO);
      conferir("Força final", args.forca, esperado.forca);
      conferir("Destreza final", args.destreza, esperado.destreza);
      conferir("Constituição final", args.constituicao, esperado.constituicao);
      conferir("Inteligência final", args.inteligencia, esperado.inteligencia);
      conferir("Sabedoria final", args.sabedoria, esperado.sabedoria);
      conferir("Carisma final", args.carisma, esperado.carisma);
      if (args.raca !== undefined
        && normalizarTexto(args.raca) !== normalizarTexto(criacao.raca)
        && normalizarTexto(args.raca.split(" (")[0] ?? "") !== normalizarTexto(criacao.raca)) {
        divergencias.push(`raça enviada (${args.raca}) difere da criação (${criacao.raca})`);
      }
      if (divergencias.length > 0) {
        throw new Error(`Criação ilegal: ${divergencias.join("; ")}.`);
      }

      const db = ctx.db<typeof schema>();
      if (esperado.papel === "principal") {
        const existentes = await db.select().from(schema.characters)
          .where(eq(schema.characters.papel, "principal"));
        if (existentes.length > 0) {
          throw new Error("Já existe um personagem principal no painel; crie os demais como aliados.");
        }
      }
      const artePendente = !(args.retrato && args.sprite);
      const [row] = await db
        .insert(schema.characters)
        .values({
          ...esperado, artePendente: artePendente ? 1 : 0,
          spritePendente: 0, novaArtePedida: 0,
        })
        .returning({ id: schema.characters.id });
      if (!row) throw new Error("Não foi possível criar o personagem.");
      try {
        const inserts: BatchItem<"sqlite">[] = [
          ...plano.pericias.map((pericia, indice) => db.insert(schema.skills).values({
            characterId: row.id, nome: pericia.nome, atributo: pericia.atributo,
            bonus: pericia.bonus, treinada: 1, sortOrder: indice, novo: 0,
          })),
          ...plano.itens.map((item, indice) => db.insert(schema.items).values({
            characterId: row.id, nome: item.nome, categoria: item.categoria,
            quantidade: item.quantidade, peso: item.peso, valorTO: item.valorTO,
            equipado: item.equipado ? 1 : 0, dano: item.dano, critico: item.critico,
            alcance: item.alcance, descricao: item.descricao, sortOrder: indice, novo: 0,
          })),
          ...plano.habilidades.map((habilidade, indice) => db.insert(schema.abilities).values({
            characterId: row.id, nome: habilidade.nome, tipo: habilidade.tipo,
            descricao: habilidade.descricao, custoPM: habilidade.custoPM,
            status: habilidade.status, preRequisitos: habilidade.preRequisitos,
            parentId: null, sortOrder: indice, novo: 0,
          })),
          ...plano.magias.map((magia, indice) => db.insert(schema.spells).values({
            characterId: row.id, nome: magia.nome, circulo: magia.circulo,
            escola: magia.escola, custoPM: magia.custoPM,
            descricao: magia.descricao, sortOrder: indice, novo: 0,
          })),
        ];
        const [primeiro, ...resto] = inserts;
        if (primeiro) await db.batch([primeiro, ...resto]);
        if (args.retrato) await salvarRetrato(ctx, row.id, args.retrato);
        if (args.sprite) await salvarSprite(ctx, row.id, args.sprite);
      } catch (e) {
        await db.batch([
          db.delete(schema.skills).where(eq(schema.skills.characterId, row.id)),
          db.delete(schema.items).where(eq(schema.items.characterId, row.id)),
          db.delete(schema.abilities).where(eq(schema.abilities.characterId, row.id)),
          db.delete(schema.spells).where(eq(schema.spells.characterId, row.id)),
          db.delete(schema.characters).where(eq(schema.characters.id, row.id)),
        ]);
        throw e;
      }
      // REGRA FIXA DO JOGADOR: sempre que o personagem for salvo/criado
      // — na tela ou pelo mestre no chat — o painel dispara sozinho, na
      // hora, a geração das artes pendentes (retrato, sprite, arte
      // vitruviana seminua com panos do inventário e cut-ins) em
      // segundo plano; ninguém precisa pedir no chat. Só a própria
      // tarefa em segundo plano (sem viewer) não redispara.
      const geracao = ctx.viewer
        ? await dispararGeracaoArte(ctx, row.id, "personagem salvo/criado — gerar as artes pendentes, incluindo a arte vitruviana do inventário, e já gerar a cabecinha dele no mapa", { mapaSemPendencia: true })
        : { disparado: false };
      ctx.invalidateQueries();
      return {
        id: row.id, artePendente, spritePendente: false,
        novaArtePedida: false, geracaoArteDisparada: geracao.disparado,
      };
    },
  }),
  atualizarPersonagem: defineAction({
    description:
      "Atualiza qualquer campo da ficha de um personagem ou aliado (status, atributos, história, nível, condições etc.); envie só os campos que mudaram. Aumentar o nível concede 1 escolha de poder pendente por nível ganho (escolhasPoderPendentes), que o jogador consome ao escolher uma habilidade Disponível na árvore; envie escolhasPoderPendentes explicitamente só para corrigir esse contador. Salvar a ficha também dispara automaticamente, em segundo plano, a geração de qualquer arte pendente do personagem (retrato, sprite, arte vitruviana seminua com panos do inventário e cut-ins) e, no fim, a geração da cabecinha chibi adesivo dele no Mapa Interativo de Arton com a party sincronizada — regra fixa do jogador: sempre que o personagem for salvo, essas imagens são geradas sem precisar pedir no chat; sem pendência, nada é disparado, exceto mudar nome/papel, que sincroniza a party do mapa na hora.",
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
      // REGRA FIXA DO JOGADOR: salvar a ficha redispara a geração de
      // qualquer arte pendente (incluindo a vitruviana do inventário),
      // sem precisar pedir no chat. Sem pendência, dispararGeracaoArte
      // não dispara nada; a tarefa em segundo plano (sem viewer) não
      // redispara.
      if (ctx.viewer) {
        // Nome ou papel mudados mexem na party do mapa: mesmo sem
        // arte do painel pendente, a cabecinha/sincronização do mapa
        // é chamada na hora. Save comum (PV, XP etc.) sem pendência
        // não acorda tarefa nenhuma.
        const mexeuNaParty =
          (args.nome !== undefined && args.nome !== atual.nome)
          || (args.papel !== undefined && args.papel !== atual.papel);
        await dispararGeracaoArte(
          ctx, id,
          "personagem salvo na ficha — gerar as artes pendentes, incluindo a arte vitruviana do inventário, e já gerar/atualizar a cabecinha dele no mapa",
          { mapaSemPendencia: mexeuNaParty },
        );
      }
      // Condições em texto livre viram efeitos ativos (e o texto volta
      // sincronizado); para buffs/debuffs/doenças use aplicarEfeito.
      // Condição é efeito: só o mestre, espontaneamente na história.
      if (args.condicoes !== undefined) {
        exigirEfeitoPeloMestre(ctx);
        await definirCondicoesPorTexto(ctx, id, args.condicoes);
      }
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  excluirPersonagem: defineAction({
    description: "Remove um personagem ou aliado do painel junto com perícias, itens, habilidades, magias e conquistas dele; a party do Mapa Interativo de Arton é sincronizada na hora (quem saiu do painel sai da party), sem esperar abrir o mapa.",
    request: z.object({ id: z.number().int().positive() }),
    response: ok,
    async handler(ctx, args): Promise<z.infer<typeof ok>> {
      const excluido = await buscarPersonagem(ctx, args.id);
      const db = ctx.db<typeof schema>();
      await db.batch([
        db.delete(schema.skills).where(eq(schema.skills.characterId, args.id)),
        db.delete(schema.items).where(eq(schema.items.characterId, args.id)),
        db.delete(schema.abilities).where(eq(schema.abilities.characterId, args.id)),
        db.delete(schema.spells).where(eq(schema.spells.characterId, args.id)),
        db.delete(schema.achievements).where(eq(schema.achievements.characterId, args.id)),
        db.delete(schema.wishlistItems).where(eq(schema.wishlistItems.characterId, args.id)),
        db.delete(schema.itemMovements).where(eq(schema.itemMovements.characterId, args.id)),
        db.delete(schema.characterEffects).where(eq(schema.characterEffects.characterId, args.id)),
        db.delete(schema.characters).where(eq(schema.characters.id, args.id)),
      ]);
      // Party do mapa acompanha na hora: quem saiu do painel sai da
      // party, sem esperar abrir o mapa ou a conferência periódica.
      if (ctx.viewer) {
        await dispararCabecinhaMapa(
          ctx,
          `personagem excluído do painel (${excluido.nome}) — sincronizar a party do mapa agora`,
          `cabecinha-mapa-excluido-${args.id}-${Date.now()}`,
        );
      }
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
      if (args.condicoes !== undefined) {
        exigirEfeitoPeloMestre(ctx);
        await definirCondicoesPorTexto(ctx, args.id, args.condicoes);
      }
      ctx.invalidateQueries();
      return { pvAtual, pmAtual, xp, dinheiroTO, nivel, escolhasPoderPendentes };
    },
  }),

  aplicarEfeito: defineAction({
    description:
      "AÇÃO DO MESTRE, espontânea na história (o jogador não ativa efeito pela tela; a Wiki de Efeitos é só consulta): aplica um efeito ativo na ficha — condição, buff, debuff, doença, veneno ou ambiente/exploração dos PDFs do jogador. Prefira `catalogoId` do catálogo completo (35 condições: abalado, agarrado, alquebrado, apavorado, atordoado, caido, cego, confuso, debilitado, desprevenido, doente, em-chamas, enfeiticado, enjoado, enredado, envenenado, esmorecido, exausto, fascinado, fatigado, fraco, frustrado, imovel, inconsciente, indefeso, lento, ofuscado, paralisado, pasmo, petrificado, sangrando, sobrecarregado, surdo, surpreendido, vulneravel; buffs de magia/classe/item: bencao, arma-magica, armadura-arcana, escudo-da-fe, fisico-divino-for/des/con, mente-divina-int/sab/car, heroismo, imagem-espelhada, invisibilidade, orientacao, pele-de-pedra, primor-atletico, protecao-divina, velocidade, vestimenta-da-fe, vitalidade-fantasma, voo, alterar-tamanho, aparencia-perfeita, compreensao, detectar-ameacas, dificultar-deteccao, libertacao, premonicao, queda-suave, santuario, suporte-ambiental, manto-de-sombras, manto-do-cruzado-luz/trevas, potencia-divina, invulnerabilidade, furia, inspiracao, marca-da-presa, cobertura-leve, camuflagem-leve/total, posicao-elevada, flanqueando, cosmetico, macarrao-yuvalin, prato-aventureiro, sopa-de-peixe, gorad-quente, batata-valkariana; debuffs: perdicao, rogar-maldicao-fraqueza, ferver-sangue, circulo-da-justica, escuridao-leve-magia, escuridao-total-magia, simbolo-da-dor, consagrar-mortos-vivos, teia, area-escorregadia; doenças: calafrio-diabolico, febre-do-riso, febre-mental, infeccao-do-esgoto, maldicao-pegajosa, molestia-demoniaca, tremores, variola; venenos: beladona, bruma-sonolenta, cicuta, essencia-de-sombra, nevoa-toxica, peconha-comum/concentrada/potente, po-de-lich, riso-de-nimb; ambiente: calor-extremo, frio-extremo, chuva, granizo, neve, tempestade, vento-forte, vendaval, neblina, terreno-dificil, lodacal, escuridao-leve, escuridao-total, fome-e-sede, sem-dormir, fumaca-densa, sufocando, acido-exposicao, lava-exposicao, areia-movedica, soterrado, altitude, area-de-tormenta). `intensidade` escala buffs/debuffs aprimoráveis (ex.: Bênção +2 com intensidade 2); `duracaoTipo`/`duracaoQuantidade` sobrescrevem a duração do livro; `pvTemporarios` ajusta a rolagem. Sem catalogoId, crie personalizado com nome/categoria/modificadores. Reaplicar condição que escala piora (abalado→apavorado, fraco→debilitado, fatigado→exausto…); reaplicar o mesmo efeito renova sem acumular; Bênção e Perdição se anulam. Use em combate e fora dele, sempre que a cena impuser ou conceder algo temporário. VÍNCULOS EFEITO ↔ FONTE (pedido do jogador): habilidades, armas/itens, magias, armadilhas e situações/ambiente podem aplicar efeitos — a Wiki de Efeitos mostra, para cada efeito, quem pode aplicá-lo com gatilho, resistência/CD e duração (ex.: fogo alquímico/óleo/flecha de fogo → em-chamas; rede → enredado; arma/munição envenenada → envenenado e o veneno específico; magias de buff/debuff e de condição como Sono/Enfeitiçar/Amedrontar; armadilhas do caçador e símbolo da dor; cobertura/camuflagem/flanco, clima, terreno e perigos), e cada habilidade/arma/magia na ficha mostra os efeitos que pode aplicar, com navegação entre eles. Quando um desses gatilhos acontecer na história (acerto, falha na resistência, entrar na área, disparar a armadilha, exposição ao ambiente), registre aqui espontaneamente, nomeando a coisa em `fonte` (ex.: fonte: 'Fogo alquímico', 'Armadilha: laço', 'Magia Sono', 'Aura de Medo') para a ficha mostrar de onde o efeito veio — o jogador continua sem ativar efeito nenhum pela tela.",
    request: z.object({
      personagemId: z.number().int().positive(),
      catalogoId: texto(80).optional(),
      nome: texto(100).optional(),
      categoria: categoriaEfeitoEnum.optional(),
      fonte: texto(120).optional(),
      descricao: texto(2000).optional(),
      modificadores: z.record(texto(40), z.number().min(-50).max(50)).optional(),
      duracaoTipo: duracaoEfeitoEnum.optional(),
      duracaoQuantidade: inteiro(1, 10000).nullable().optional(),
      intensidade: inteiro(1, 10).optional(),
      pvTemporarios: inteiro(0, 9999).optional(),
      danoRecorrente: texto(200).optional(),
      encerramento: texto(500).optional(),
      notas: texto(1000).optional(),
    }),
    response: z.object({
      id: z.number(), nome: z.string(),
      escalouPara: z.string().nullable(), removeu: z.string().nullable(),
    }),
    async handler(ctx, args) {
      exigirEfeitoPeloMestre(ctx);
      await buscarPersonagem(ctx, args.personagemId);
      let dados: DadosEfeito;
      if (args.catalogoId) {
        const entrada = efeitoDoCatalogo(args.catalogoId);
        if (!entrada) {
          throw new Error(`Efeito "${args.catalogoId}" não existe no catálogo. Confira o catalogoId ou crie um efeito personalizado com nome e categoria.`);
        }
        dados = dadosDoCatalogo(entrada, {
          intensidade: args.intensidade,
          duracaoTipo: args.duracaoTipo,
          duracaoQuantidade: args.duracaoQuantidade,
          pvTemporarios: args.pvTemporarios,
          fonte: args.fonte,
          notas: args.notas,
        });
        if (args.modificadores) dados.modificadores = args.modificadores;
        if (args.descricao) dados.descricao = args.descricao;
        if (args.danoRecorrente !== undefined) dados.danoRecorrente = args.danoRecorrente;
        if (args.encerramento !== undefined) dados.encerramento = args.encerramento;
      } else {
        if (!args.nome?.trim()) {
          throw new Error("Informe o catalogoId de um efeito do catálogo ou o nome de um efeito personalizado.");
        }
        const duracaoTipo = args.duracaoTipo ?? "cena";
        const contavel = ["rodadas", "minutos", "horas", "dias"].includes(duracaoTipo);
        dados = {
          catalogoId: "",
          nome: args.nome.trim(),
          categoria: args.categoria ?? "buff",
          fonte: args.fonte ?? "",
          descricao: args.descricao ?? "",
          modificadores: args.modificadores ?? {},
          duracaoTipo,
          duracaoQuantidade: contavel ? (args.duracaoQuantidade ?? 1) : null,
          pvTemporarios: args.pvTemporarios ?? 0,
          danoRecorrente: args.danoRecorrente ?? "",
          encerramento: args.encerramento ?? "",
          notas: args.notas ?? "",
        };
      }
      const resultado = await aplicarEfeitoInterno(ctx, args.personagemId, dados);
      ctx.invalidateQueries();
      return resultado;
    },
  }),

  removerEfeito: defineAction({
    description:
      "AÇÃO DO MESTRE, espontânea na história (o jogador não remove efeito pela tela): remove um efeito ativo da ficha (condição curada, buff dissipado, veneno encerrado…) pelo id do efeito em listarPersonagens.",
    request: z.object({ id: z.number().int().positive() }),
    response: ok,
    async handler(ctx, args): Promise<z.infer<typeof ok>> {
      exigirEfeitoPeloMestre(ctx);
      const db = ctx.db<typeof schema>();
      const [efeito] = await db.select().from(schema.characterEffects)
        .where(eq(schema.characterEffects.id, args.id));
      if (!efeito) throw new Error("Efeito não encontrado na ficha.");
      await db.delete(schema.characterEffects)
        .where(eq(schema.characterEffects.id, args.id));
      await sincronizarCondicoes(ctx, efeito.characterId);
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  atualizarEfeito: defineAction({
    description:
      "AÇÃO DO MESTRE, espontânea na história (o jogador não ajusta efeito pela tela): ajusta um efeito ativo — duração restante, PV temporários restantes, modificadores ou notas (ex.: imagem espelhada perdeu uma cópia, PV temporários absorveram dano).",
    request: z.object({
      id: z.number().int().positive(),
      duracaoRestante: inteiro(0, 10000).nullable().optional(),
      pvTemporarios: inteiro(0, 9999).optional(),
      modificadores: z.record(texto(40), z.number().min(-50).max(50)).optional(),
      notas: texto(1000).optional(),
    }),
    response: ok,
    async handler(ctx, args): Promise<z.infer<typeof ok>> {
      exigirEfeitoPeloMestre(ctx);
      const db = ctx.db<typeof schema>();
      const [efeito] = await db.select().from(schema.characterEffects)
        .where(eq(schema.characterEffects.id, args.id));
      if (!efeito) throw new Error("Efeito não encontrado na ficha.");
      const { id, modificadores, ...resto } = args;
      await db.update(schema.characterEffects).set({
        ...limpar(resto),
        ...(modificadores ? { modificadores: JSON.stringify(modificadores) } : {}),
        updatedAt: new Date(),
      }).where(eq(schema.characterEffects.id, id));
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  avancarEfeitos: defineAction({
    description:
      "AÇÃO DO MESTRE, espontânea na história (o jogador não avança o tempo dos efeitos pela tela): avança o tempo dos efeitos ativos: 'rodada' desconta 1 das durações em rodadas (quem zera termina); 'cena' encerra efeitos de cena, sustentados e em rodadas; 'descanso' encerra cena/rodadas/sustentados/até-descansar e desconta 1 dia dos demais; 'dia' desconta 1 dia e encerra durações menores. Sem personagemId, avança o grupo inteiro. Dano recorrente (em chamas, sangrando, venenos) continua sendo rolado e registrado pelo mestre a cada turno.",
    request: z.object({
      personagemId: z.number().int().positive().optional(),
      unidade: z.enum(["rodada", "cena", "dia", "descanso"]),
      quantidade: inteiro(1, 100).optional(),
    }),
    response: z.object({
      removidos: z.array(z.string()),
      restantes: z.number(),
    }),
    async handler(ctx, args) {
      exigirEfeitoPeloMestre(ctx);
      const db = ctx.db<typeof schema>();
      const quantidade = args.quantidade ?? 1;
      const todos = args.personagemId
        ? await efeitosDoPersonagem(ctx, args.personagemId)
        : await db.select().from(schema.characterEffects);
      const removidos: string[] = [];
      const afetados = new Set<number>();
      for (const efeito of todos) {
        afetados.add(efeito.characterId);
        let remover = false;
        let restante = efeito.duracaoRestante;
        if (args.unidade === "rodada") {
          if (efeito.duracaoTipo === "rodadas" && restante !== null) {
            restante -= quantidade;
            remover = restante <= 0;
          }
        } else if (args.unidade === "cena") {
          remover = ["cena", "sustentada", "rodadas"].includes(efeito.duracaoTipo);
        } else if (args.unidade === "descanso") {
          if (["cena", "sustentada", "rodadas", "descanso"].includes(efeito.duracaoTipo)) {
            remover = true;
          } else if (efeito.duracaoTipo === "dias" && restante !== null) {
            restante -= quantidade;
            remover = restante <= 0;
          }
        } else {
          // dia
          if (["cena", "sustentada", "rodadas", "minutos", "horas"].includes(efeito.duracaoTipo)) {
            remover = true;
          } else if (efeito.duracaoTipo === "dias" && restante !== null) {
            restante -= quantidade;
            remover = restante <= 0;
          }
        }
        if (remover) {
          await db.delete(schema.characterEffects)
            .where(eq(schema.characterEffects.id, efeito.id));
          removidos.push(efeito.nome);
        } else if (restante !== efeito.duracaoRestante) {
          await db.update(schema.characterEffects)
            .set({ duracaoRestante: restante, updatedAt: new Date() })
            .where(eq(schema.characterEffects.id, efeito.id));
        }
      }
      for (const personagemId of afetados) {
        await sincronizarCondicoes(ctx, personagemId);
      }
      const restantes = args.personagemId
        ? (await efeitosDoPersonagem(ctx, args.personagemId)).length
        : (await db.select().from(schema.characterEffects)).length;
      ctx.invalidateQueries();
      return { removidos, restantes };
    },
  }),

  limparEfeitos: defineAction({
    description:
      "AÇÃO DO MESTRE, espontânea na história (o jogador não limpa efeitos pela tela): remove todos os efeitos ativos de um personagem, ou só os de uma categoria (condicao, buff, debuff, doenca, veneno, ambiente) — ex.: purificação que limpa condições, ou fim de aventura.",
    request: z.object({
      personagemId: z.number().int().positive(),
      categoria: categoriaEfeitoEnum.optional(),
    }),
    response: z.object({ removidos: z.number() }),
    async handler(ctx, args) {
      exigirEfeitoPeloMestre(ctx);
      await buscarPersonagem(ctx, args.personagemId);
      const db = ctx.db<typeof schema>();
      const atuais = await efeitosDoPersonagem(ctx, args.personagemId);
      const alvo = args.categoria
        ? atuais.filter((e) => e.categoria === args.categoria)
        : atuais;
      for (const efeito of alvo) {
        await db.delete(schema.characterEffects)
          .where(eq(schema.characterEffects.id, efeito.id));
      }
      await sincronizarCondicoes(ctx, args.personagemId);
      ctx.invalidateQueries();
      return { removidos: alvo.length };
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
      const existentes = await db.select().from(schema.skills)
        .where(eq(schema.skills.characterId, args.personagemId));
      if (existentes.some((pericia) => normalizarTexto(pericia.nome) === normalizarTexto(args.nome))) {
        throw new Error(`Perícia “${args.nome}” já está na ficha; treinamento repetido não conta duas vezes.`);
      }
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
      "O MESTRE adiciona um item ao inventário de um personagem pelo que acontece na história (saque, recompensa, fabricação, presente; arma/armadura com dano, crítico e alcance; quantidade, peso em espaços de carga do Livro Básico, valor em TO — preço em T$ dividido por 10 — e se está equipado). NÃO é compra: comprar só na aba Loja, diante de um mercador presente (abrirLoja + comprarItemLoja) — a Wiki de Itens é só consulta e chamada vinda da página do painel é recusada.",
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
      exigirPeloMestre(ctx,
        "Item não entra pela tela nem pela Wiki: a Wiki de Itens é só para consultar e planejar. Comprar só na aba Loja, diante de um mercador presente na cena; saque, recompensa e fabricação quem registra é o mestre, pelo que acontece na história.");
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
    description: "Atualiza um item do inventário (quantidade, equipado, peso em espaços de carga, valor em TO, dano, crítico, alcance, descrição etc.). Pela página do painel o jogador só equipa/desequipa; nome, quantidade, preço e demais campos quem corrige é o mestre — item não se cria nem se multiplica pela tela ou pela Wiki.",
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
      const { id, equipado, ...resto } = args;
      if (chamadaDaPagina(ctx) && Object.values(resto).some((v) => v !== undefined)) {
        throw new Error(
          "Pela tela só dá para equipar e desequipar: nome, quantidade e preço do item quem corrige é o mestre, pelo que acontece na história. Comprar só na Loja, diante de um mercador presente.",
        );
      }
      const db = ctx.db<typeof schema>();
      const [atual] = args.quantidade !== undefined
        ? await db.select().from(schema.items).where(eq(schema.items.id, id))
        : [undefined];
      await db.update(schema.items).set({
        ...limpar(resto),
        ...(equipado !== undefined ? { equipado: equipado ? 1 : 0 } : {}),
        ...(atual && args.quantidade !== undefined && args.quantidade > atual.quantidade
          ? { novo: 1 } : {}),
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
      await db.update(schema.abilities).set({
        ...limpar(resto),
        ...(args.status === "desbloqueada" ? { novo: 1 } : {}),
      }).where(eq(schema.abilities.id, id));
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
      await db.update(schema.abilities).set({ status: "desbloqueada", novo: 1 }).where(eq(schema.abilities.id, args.id));
      await tocar(ctx, hab.characterId);
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  escolherPoderDaArvore: defineAction({
    description:
      "Escolha do JOGADOR na árvore de habilidades: só funciona se o personagem tiver escolha de poder pendente (1 por nível ganho, ainda não usada) e consome uma ao registrar a habilidade Disponível escolhida como desbloqueada na ficha. Sem escolha pendente, cumprir os requisitos não dá a habilidade — ela só poderá ser escolhida ao subir de nível. A habilidade escolhida entra sem cut-in e, quando a escolha é feita pelo jogador na tela, o painel dispara automaticamente a geração do cut-in em segundo plano (sem ele precisar avisar no chat).",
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
    response: z.object({ id: z.number(), escolhasPoderPendentes: z.number(), geracaoArteDisparada: z.boolean() }),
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
          db.update(schema.abilities).set({ status: "desbloqueada", novo: 0 })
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
          parentId: args.parentId ?? null, novo: 0,
        }).returning({ id: schema.abilities.id });
        if (!row) throw new Error("Não foi possível registrar a habilidade escolhida.");
        id = row.id;
        await consumir;
      }
      // Habilidade nova entra sem cut-in: escolhido na tela pelo
      // jogador ou pelo mestre, o painel dispara a geração do cut-in
      // (e de qualquer outra arte pendente) sozinho.
      const geracao = ctx.viewer
        ? await dispararGeracaoArte(ctx, args.personagemId, "poder escolhido na árvore de habilidades")
        : { disparado: false };
      ctx.invalidateQueries();
      return { id, escolhasPoderPendentes: restantes, geracaoArteDisparada: geracao.disparado };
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
      const existentes = await db.select().from(schema.spells)
        .where(eq(schema.spells.characterId, args.personagemId));
      if (existentes.some((magia) => normalizarTexto(magia.nome) === normalizarTexto(args.nome))) {
        throw new Error(`Magia “${args.nome}” já está conhecida na ficha.`);
      }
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
      "Registra uma conquista no histórico do personagem (missão concluída, criatura derrotada, nível alcançado, item lendário, reputação), com data do mundo de Arton, título e descrição. ARTE DA CONQUISTA (pedido do jogador): gere e envie em 'imagem' ({dataBase64, mimeType}) a " + DESCRICAO_ARTE_CONQUISTA_MISSAO + " — artes de conquistas e missões são sempre geradas no estilo Record of Lodoss War, nunca em outro estilo nem reaproveitando arte antiga de outro estilo; sem imagem, a tela aproveita a arte (também em Lodoss) da missão/criatura/NPC citado ou deriva uma cena, mas o padrão é a conquista ter a arte própria dela gerada nesse estilo.",
    request: z.object({
      personagemId: z.number().int().positive(),
      titulo: texto(140).min(1),
      data: texto(60).optional(),
      descricao: texto(4000).optional(),
      categoria: categoriaConquistaEnum.optional(),
      imagem: imagemRetratoSchema.optional(),
    }),
    response: okId,
    async handler(ctx, args) {
      await buscarPersonagem(ctx, args.personagemId);
      const db = ctx.db<typeof schema>();
      const imagemBlobKey = args.imagem
        ? await salvarImagemDiario(ctx, "conquista", args.imagem) : null;
      const [row] = await db.insert(schema.achievements).values({
        characterId: args.personagemId,
        titulo: args.titulo,
        data: args.data ?? "",
        descricao: args.descricao ?? "",
        categoria: args.categoria ?? "outro",
        imagemBlobKey,
      }).returning({ id: schema.achievements.id });
      if (!row) throw new Error("Não foi possível registrar a conquista.");
      await tocar(ctx, args.personagemId);
      ctx.invalidateQueries();
      return { id: row.id };
    },
  }),

  atualizarConquista: defineAction({
    description:
      "Atualiza uma conquista do histórico (data, título, descrição ou categoria); 'imagem' define/troca a arte da conquista — gerada no estilo Record of Lodoss War, como as artes das missões (pedido do jogador): " + DESCRICAO_ARTE_CONQUISTA_MISSAO + " — e imagem null remove a arte própria (a tela volta a aproveitar a arte da missão/criatura/NPC citado).",
    request: z.object({
      id: z.number().int().positive(),
      titulo: texto(140).min(1).optional(),
      data: texto(60).optional(),
      descricao: texto(4000).optional(),
      categoria: categoriaConquistaEnum.optional(),
      imagem: imagemRetratoSchema.nullable().optional(),
    }),
    response: ok,
    async handler(ctx, args): Promise<z.infer<typeof ok>> {
      const db = ctx.db<typeof schema>();
      const { id, imagem, ...resto } = args;
      await db.update(schema.achievements).set({
        ...limpar(resto),
        ...(imagem !== undefined
          ? { imagemBlobKey: imagem ? await salvarImagemDiario(ctx, "conquista", imagem) : null }
          : {}),
      }).where(eq(schema.achievements.id, id));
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
      "Define ou troca a foto/retrato de um personagem ou aliado a partir de uma imagem enviada ({dataBase64, mimeType}) — retrato gerado pelo mestre segue o estilo Record of Lodoss War (OVA clássico de 1990, design de Yutaka Izubuchi, como no pôster de referência do jogador: traço fino e detalhado, rostos expressivos com olhos marcantes, cabelo em mechas longas e bem definidas, proporções heroicas elegantes, armaduras/roupas medievais detalhadas e verossímeis, cel-shading de OVA antigo com sombras suaves e cores profundas levemente dessaturadas; personagem original nesse espírito, sem copiar personagens de Record of Lodoss War), em composição de coluna alta de menu de grupo JRPG: personagem grande ocupando quase toda a altura do quadro, da cintura pra cima com o cinto visível, segurando a arma/ferramenta da classe dele de forma visível na mão, cabeça perto do topo e parte de baixo escurecendo para as informações sobrepostas, fundo mínimo sem cenário — só degradê escuro azul-petróleo limpo —, sem texto, personagem condizente com raça, classe e aparência); foto enviada pelo jogador tem prioridade e fica intocada. REGRA FIXA DO JOGADOR — SEMPRE QUE TROCAR A FOTO, O SPRITE SEGUE: trocar (ou remover, com imagem null) a foto/retrato de um personagem que já tinha retrato marca automaticamente spritePendente=true e artePendente=true, com aviso visível na ficha ('Sprite desatualizado: a foto mudou, o mestre refaz o sprite seguindo a foto nova'), marca também os cut-ins de habilidades/magias e a arte vitruviana do inventário como pendentes (a arte atual fica visível até a arte nova entrar) e OBRIGA o mestre a regenerar sprite, vitruviano e cut-ins fiéis à foto nova e salvá-los com definirSprite/definirVitruviano/definirCutIn NO MESMO TURNO, sem esperar o jogador pedir; tenha a troca sido feita pelo jogador na tela ou pelo mestre no chat, o próprio painel dispara essa geração automaticamente em segundo plano, sem o jogador precisar avisar no chat — o sprite antigo não conta mais como arte final e não pode ficar para depois; no fim da tarefa, a cabecinha chibi adesivo do personagem no Mapa Interativo de Arton também é gerada de novo na hora, seguindo a foto nova, com a party sincronizada. O padrão do sprite regenerado é a referência chibi do jogador desenhada no estilo Record of Lodoss War adaptado para chibi: vista três-quartos dinâmica para a direita, folha 4x5 polida (parado/idle, andando, ataque, golpeado e caído ajoelhado apoiado na arma), SEM costas, SEM perfil puro, SEM vista de cima e SEM deitado na horizontal. Só o primeiro retrato de quem ainda não tinha nenhum não desatualiza o sprite; nesse caso, definir o retrato limpa a pendência de arte somente se o sprite também já estiver definido e não estiver pendente. Se novaArtePedida=true (jogador clicou em gerar outra arte), este retrato novo é a primeira metade do pedido: gere seguindo a descrição, aparência, sexo, raça/classe e itens equipados do personagem (arma/armadura equipadas visíveis na mão/corpo) e, em seguida, gere e salve o sprite novo seguindo esta foto com definirSprite — só então a pendência limpa.",
    request: z.object({
      id: z.number().int().positive(),
      imagem: imagemRetratoSchema.nullable(),
    }),
    response: z.object({
      retratoUrl: z.string().nullable(), spritePendente: z.boolean(),
      novaArtePedida: z.boolean(), geracaoArteDisparada: z.boolean(),
    }),
    async handler(ctx, args) {
      const antes = await buscarPersonagem(ctx, args.id);
      const { url: retratoUrl, spritePendente, novaArtePedida } =
        await salvarRetrato(ctx, args.id, args.imagem);
      // Foto trocada na tela ou pelo mestre no chat (fora de um pedido
      // de nova arte já em andamento, que já tem a própria tarefa):
      // sprite, vitruviano e cut-ins seguem a foto nova, gerados
      // automaticamente em segundo plano, sem aviso no chat.
      const geracao = ctx.viewer && antes.novaArtePedida === 0
        ? await dispararGeracaoArte(ctx, args.id, "foto do personagem trocada — sprite, arte vitruviana, cut-ins e a cabecinha do mapa seguem a foto nova", { mapaSemPendencia: true })
        : { disparado: false };
      ctx.invalidateQueries();
      return { retratoUrl, spritePendente, novaArtePedida, geracaoArteDisparada: geracao.disparado };
    },
  }),

  definirSprite: defineAction({
    description:
      "Define ou troca a folha de sprite animado do token de um personagem ou aliado a partir de uma imagem enviada ({dataBase64, mimeType}) — " + DESCRICAO_SPRITE + ", a mesma folha usada como token no Campo de Batalha e exibida animada na ficha (parado/idle, andando, ataque, golpeado e caído ajoelhado apoiado na arma). REGRA FIXA DO JOGADOR — SEMPRE QUE TROCAR A FOTO, O SPRITE SEGUE: se listarPersonagens mostrar spritePendente=true (a foto/retrato mudou e o sprite ficou desatualizado), o mestre regenera o sprite fiel à foto NOVA e salva aqui NO MESMO TURNO, sem esperar o jogador pedir (troca de foto feita pelo jogador na tela dispara essa geração automaticamente em segundo plano); salvar um sprite novo limpa spritePendente e limpa a pendência de arte somente se o retrato/foto também já estiver definido; se novaArtePedida=true e o retrato novo já foi definido, este sprite novo encerra o pedido de nova arte. Com imagem null, o personagem volta a ficar marcado como arte pendente do mestre. Não mexe no retrato grande nem na foto do jogador.",
    request: z.object({
      id: z.number().int().positive(),
      imagem: imagemRetratoSchema.nullable(),
    }),
    response: z.object({
      spriteUrl: z.string().nullable(), spritePendente: z.boolean(),
      novaArtePedida: z.boolean(), geracaoArteDisparada: z.boolean(),
    }),
    async handler(ctx, args) {
      await buscarPersonagem(ctx, args.id);
      const { url: spriteUrl, spritePendente, novaArtePedida } =
        await salvarSprite(ctx, args.id, args.imagem);
      // Sprite salvo com vitruviano/cut-ins ainda pendentes: dispara a
      // geração automática na hora (regra fixa: personagem salvo,
      // imagem gerada sozinha, sem pedir no chat). A tarefa em segundo
      // plano (sem viewer) segue o próprio roteiro e não redispara.
      const geracao = ctx.viewer
        ? await dispararGeracaoArte(ctx, args.id, "sprite salvo — gerar as artes ainda pendentes, incluindo a arte vitruviana do inventário")
        : { disparado: false };
      ctx.invalidateQueries();
      return { spriteUrl, spritePendente, novaArtePedida, geracaoArteDisparada: geracao.disparado };
    },
  }),

  definirVitruviano: defineAction({
    description:
      "Define ou troca a ARTE VITRUVIANA PERSONALIZADA do inventário de um personagem ou aliado a partir de uma imagem enviada ({dataBase64, mimeType}) — pedido do jogador: cada personagem tem a SUA arte imitando O Homem Vitruviano no boneco de equipamentos do inventário dele, no lugar do boneco genérico. A arte gerada pelo mestre é " + DESCRICAO_VITRUVIANO + ". " + INSTRUCAO_VITRUVIANO_SEMINUO + " Personagem sem a arte (ou com vitruvianoPendente=true em listarPersonagens porque a foto trocou, outra arte foi pedida ou o estilo de todas as artes mudou para Record of Lodoss War; a arte antiga continua visível até a nova entrar) fica com aviso visível na ficha e no inventário ('arte vitruviana personalizada gerando automaticamente') até o mestre gerar e definir aqui — não deixe para depois nem espere o jogador cobrar (REGRA FIXA: salvar/criar o personagem — na tela ou pelo mestre no chat —, salvar a ficha, trocar a foto, pedir outra arte e escolher poder na árvore disparam essa geração automaticamente em segundo plano, sem o jogador precisar pedir no chat; pendência fora disso, gere no turno ou chame gerarArtesPendentes/gerarVitruvianosPendentes). Com imagem null, remove a arte, a pendência volta e a geração automática é redisparada na hora (o inventário volta ao boneco genérico enquanto isso). Não mexe em retrato, foto, sprite nem cut-ins.",
    request: z.object({
      id: z.number().int().positive(),
      imagem: imagemRetratoSchema.nullable(),
      // Legado do padrão antigo (100% nu com mosaico de reserva):
      // arte nova é seminua com panos cobrindo as partes e salva
      // sempre sem mosaico — omita o campo ou envie false.
      mosaico: z.boolean().optional(),
      // Geração vigente que a tarefa em segundo plano recebeu ao ser
      // disparada. Se o jogador cancelou e começou uma nova geração
      // (vitruvianoGeracao subiu), o salvamento da geração antiga é
      // recusado. Salvamento manual do mestre no chat omite o campo.
      geracao: z.number().int().nonnegative().optional(),
    }),
    response: z.object({
      vitruvianoUrl: z.string().nullable(), vitruvianoPendente: z.boolean(),
      vitruvianoMosaico: z.boolean(),
    }),
    async handler(ctx, args) {
      const { url: vitruvianoUrl, vitruvianoPendente, vitruvianoMosaico } =
        await salvarVitruviano(ctx, args.id, args.imagem, args.mosaico ?? false, args.geracao);
      // Arte removida: a pendência volta e a geração automática é
      // redisparada na hora — o personagem nunca fica sem a imagem
      // como estado final nem precisa pedir no chat.
      if (!args.imagem && ctx.viewer) {
        await dispararGeracaoArte(ctx, args.id, "arte vitruviana removida — gerar de novo automaticamente");
      }
      ctx.invalidateQueries();
      return { vitruvianoUrl, vitruvianoPendente, vitruvianoMosaico };
    },
  }),

  pedirNovaArte: defineAction({
    description:
      "Marca o pedido do jogador de gerar outra arte para um personagem ou aliado (ícone de gerar outra arte na ficha): NÃO apaga nem troca nada — a foto/retrato e o sprite atuais continuam visíveis —, só marca novaArtePedida=true, artePendente=true e spritePendente=true, com aviso visível na ficha/grupo ('Nova arte pedida: o mestre gera outra seguindo a descrição, aparência, sexo, raça/classe e itens equipados'). dispara automaticamente, em segundo plano, a geração pelo mestre (o jogador não precisa avisar no chat nem pedir de novo), que gera e define: primeiro retrato novo no estilo Record of Lodoss War (OVA clássico de 1990, design de Yutaka Izubuchi: traço fino e detalhado, rostos expressivos, cabelo em mechas bem desenhadas, armaduras/roupas medievais detalhadas e verossímeis, cel-shading de OVA antigo com cores profundas levemente dessaturadas, sem copiar personagens de Record of Lodoss War; da cintura pra cima segurando a arma/ferramenta, fundo escuro mínimo/quase limpo), seguindo a descrição/aparência, sexo, raça/classe e os ITENS EQUIPADOS do personagem (arma e armadura equipadas visíveis), salvo com definirRetrato; depois sprite novo seguindo a foto nova, no estilo Record of Lodoss War adaptado para chibi e no padrão da referência chibi do jogador (vista três-quartos dinâmica para a direita, folha 4x5 polida parado/idle, andando, ataque, golpeado e caído ajoelhado apoiado na arma; SEM costas, SEM perfil puro, SEM vista de cima e SEM deitado na horizontal), salvo com definirSprite. Os cut-ins de habilidades/magias e a arte vitruviana personalizada do inventário também são marcados pendentes e refeitos seguindo a foto nova. Definir retrato, sprite, vitruviano e cut-ins novos limpa a pendência; no fim da tarefa a cabecinha chibi adesivo do Mapa Interativo de Arton também é refeita na hora seguindo a foto nova. Personagem nunca fica sem arte como estado final por causa deste pedido.",
    request: z.object({ id: z.number().int().positive() }),
    response: z.object({
      novaArtePedida: z.boolean(), artePendente: z.boolean(),
      spritePendente: z.boolean(), geracaoArteDisparada: z.boolean(),
    }),
    async handler(ctx, args) {
      await buscarPersonagem(ctx, args.id);
      const db = ctx.db<typeof schema>();
      await db.update(schema.characters)
        .set({
          novaArtePedida: 1, artePendente: 1, spritePendente: 1,
          updatedAt: new Date(),
        })
        .where(eq(schema.characters.id, args.id));
      // Cut-ins também seguem a foto nova.
      await marcarCutInsPendentes(ctx, args.id);
      // Pedido explícito de geração: dispara em segundo plano na hora
      // (só a própria tarefa em segundo plano não redispara).
      const geracao = ctx.viewer
        ? await dispararGeracaoArte(ctx, args.id, "jogador pediu outra arte na ficha — a cabecinha do mapa também segue a foto nova", { novaGeracao: true, mapaSemPendencia: true })
        : { disparado: false };
      ctx.invalidateQueries();
      return {
        novaArtePedida: true, artePendente: true, spritePendente: true,
        geracaoArteDisparada: geracao.disparado,
      };
    },
  }),

  gerarArtesPendentes: defineAction({
    description:
      "CANCELA a geração anterior ainda em andamento e começa uma NOVA (a tarefa antiga, se terminar depois, tem o salvamento do vitruviano recusado pela geração): dispara AGORA, em segundo plano, uma geração fresca de todas as artes pendentes de um personagem ou aliado (retrato se faltar ou se outra arte foi pedida, sprite se faltar ou estiver desatualizado pela troca de foto, arte vitruviana personalizada do inventário se faltar ou estiver desatualizada, e cut-ins pendentes de habilidades desbloqueadas/magias conhecidas), todas no estilo Record of Lodoss War (novo padrão de todas as artes do painel) e salvas com definirRetrato/definirSprite/definirVitruviano/definirCutIn. É o botão 'Gerar artes agora' do aviso na ficha e também o caminho do mestre no chat para delegar a geração sem gerar na mão. Salvar/criar o personagem (na tela ou pelo mestre no chat), salvar a ficha, troca de foto, pedido de nova arte e escolha de poder na árvore já disparam sozinhos; use esta ação para pendência antiga ou se a geração automática não tiver começado. Foto enviada pelo jogador nunca é substituída. Retorna o que estava pendente e se a geração foi disparada (disparado=false com pendências significa que não foi possível disparar agora; tente de novo).",
    request: z.object({ id: z.number().int().positive() }),
    response: z.object({
      disparado: z.boolean(), retratoPendente: z.boolean(),
      spritePendente: z.boolean(), vitruvianoPendente: z.boolean(),
      cutinsPendentes: z.number(),
    }),
    async handler(ctx, args) {
      await buscarPersonagem(ctx, args.id);
      if (!ctx.viewer) {
        // A própria tarefa em segundo plano não redispara geração.
        const pendencias = await pendenciasArte(ctx, args.id);
        return {
          disparado: false,
          retratoPendente: pendencias.retrato,
          spritePendente: pendencias.sprite,
          vitruvianoPendente: pendencias.vitruviano,
          cutinsPendentes: pendencias.cutinsHabilidade.length + pendencias.cutinsMagia.length,
        };
      }
      const geracao = await dispararGeracaoArte(ctx, args.id, "jogador cancelou a geração anterior e pediu uma nova no painel — incluindo a cabecinha do mapa", { novaGeracao: true, mapaSemPendencia: true });
      ctx.invalidateQueries();
      return geracao;
    },
  }),

  gerarVitruvianosPendentes: defineAction({
    description:
      "CANCELA a geração anterior ainda em andamento e começa uma NOVA: dispara AGORA, em segundo plano, uma geração fresca da arte vitruviana personalizada do inventário de TODOS os personagens e aliados que ainda não têm a sua (ou cuja arte ficou desatualizada pela troca de foto/pedido de nova arte) — cada um imitando O Homem Vitruviano, desenhado no estilo Record of Lodoss War, fiel ao próprio retrato, personagem SEMINU apenas com panos de tecido cobrindo as partes íntimas (faixa no quadril e, nas femininas, faixa cobrindo os seios), resto do corpo visível — padrão novo do jogador, substituindo o antigo 100% nu e o mosaico de reserva —, salva com definirVitruviano sempre sem mosaico. Se o resultado voltar 100% nu/partes expostas, com mosaico/tarja ou vestido demais (roupa/armadura/manequim liso), não salve como final: gere de novo seminua com os panos. É o caminho para completar o grupo inteiro de uma vez (personagens criados antes desta arte existir) sem o jogador precisar pedir um por um; a geração de cada personagem também cobre qualquer outra arte pendente dele (retrato/sprite/cut-ins). Retorna quantos personagens estavam pendentes e quantas gerações foram disparadas.",
    request: z.object({}),
    response: z.object({
      personagensPendentes: z.number(), disparados: z.number(),
    }),
    async handler(ctx) {
      const db = ctx.db<typeof schema>();
      const personagens = await db.select({ id: schema.characters.id })
        .from(schema.characters).orderBy(asc(schema.characters.id));
      const pendentesIds: number[] = [];
      for (const personagem of personagens) {
        const pendencias = await pendenciasArte(ctx, personagem.id);
        if (pendencias.vitruviano) pendentesIds.push(personagem.id);
      }
      let disparados = 0;
      for (const [indice, personagemId] of pendentesIds.entries()) {
        const geracao = await dispararGeracaoArte(
          ctx, personagemId,
          "jogador cancelou a geração anterior da arte vitruviana e pediu uma nova para o grupo todo — incluindo as cabecinhas do mapa",
          // Só a última tarefa chama o mapa: uma sincronização cobre
          // a party inteira, sem gerar cabecinha em duplicidade.
          { novaGeracao: true, semMapa: indice < pendentesIds.length - 1 },
        );
        if (geracao.disparado) disparados += 1;
      }
      const personagensPendentes = pendentesIds.length;
      ctx.invalidateQueries();
      return { personagensPendentes, disparados };
    },
  }),

  gerarArtesGrupoPendentes: defineAction({
    description:
      "Dispara AGORA, em segundo plano, a geração automática de TODAS as artes pendentes de TODOS os personagens e aliados (retrato, sprite chibi, arte vitruviana personalizada do inventário e cut-ins de habilidades desbloqueadas/magias conhecidas), todas no estilo Record of Lodoss War (OVA clássico de 1990, design de Yutaka Izubuchi — novo padrão de todas as artes do painel pedido pelo jogador com o pôster de referência, substituindo o design clássico de Tormenta simples e limpo). É o caminho para refazer o grupo inteiro de uma vez quando o padrão de arte muda (a migração do estilo Lodoss marcou retrato/sprite/vitruviano/cut-ins de todos como pendentes, com a arte antiga visível até a nova entrar) sem o jogador precisar pedir um por um. Correção de escopo do jogador: só as artes do Mapa Interativo de Arton voltam ao estilo anterior (cabecinhas chibi de adesivo, outro programa); as do painel continuam todas em Record of Lodoss War. Retorna quantos personagens estavam pendentes e quantas gerações foram disparadas.",
    request: z.object({}),
    response: z.object({
      personagensPendentes: z.number(), disparados: z.number(),
    }),
    async handler(ctx) {
      const db = ctx.db<typeof schema>();
      const personagens = await db.select({ id: schema.characters.id })
        .from(schema.characters).orderBy(asc(schema.characters.id));
      const pendentesIds: number[] = [];
      for (const personagem of personagens) {
        const pendencias = await pendenciasArte(ctx, personagem.id);
        const temPendencia = pendencias.retrato || pendencias.sprite
          || pendencias.vitruviano
          || pendencias.cutinsHabilidade.length > 0
          || pendencias.cutinsMagia.length > 0;
        if (temPendencia) pendentesIds.push(personagem.id);
      }
      let disparados = 0;
      for (const [indice, personagemId] of pendentesIds.entries()) {
        const geracao = await dispararGeracaoArte(
          ctx, personagemId,
          "jogador cancelou a geração anterior e pediu uma nova de todas as artes no estilo Record of Lodoss War para o grupo todo — incluindo as cabecinhas do mapa",
          // Só a última tarefa chama o mapa: uma sincronização cobre
          // a party inteira, sem gerar cabecinha em duplicidade.
          { novaGeracao: true, semMapa: indice < pendentesIds.length - 1 },
        );
        if (geracao.disparado) disparados += 1;
      }
      const personagensPendentes = pendentesIds.length;
      ctx.invalidateQueries();
      return { personagensPendentes, disparados };
    },
  }),

  definirCutIn: defineAction({
    description:
      "Define ou troca o CUT-IN de uma habilidade (tipo 'habilidade', id da habilidade na ficha) ou de uma magia conhecida (tipo 'magia', id da magia) a partir de uma imagem enviada ({dataBase64, mimeType}) — o pedido do jogador de ver os personagens mandando a habilidade, em composição dinâmica tipo Grand Chase e Elsword desenhada no estilo Record of Lodoss War, com a arte EM EXIBIÇÃO na parte das Habilidades/Magias (cartão/banner visível na habilidade, tocar abre em tela cheia com o nome dela). A arte gerada pelo mestre é " + DESCRICAO_CUTIN + ", condizente com o efeito daquela habilidade/magia específica (fogo para magia de fogo, luz divina para poder de devoção, golpe de espada para habilidade marcial etc.). Habilidade desbloqueada ou magia conhecida sem cut-in fica com cutinPendente=true em listarPersonagens e aviso visível na ficha ('Cut-in gerando automaticamente') até o mestre gerar e definir aqui — não deixe para depois nem espere o jogador cobrar (salvar/criar o personagem, salvar a ficha, troca de foto, nova arte e poder escolhido na árvore disparam essa geração automaticamente em segundo plano; cut-in pendente fora disso, gere no turno ou chame gerarArtesPendentes); se forem muitas pendências, priorize habilidades ativas/com custo de PM e magias mais usadas e complete o restante nos turnos seguintes. Com imagem null, remove o cut-in e a pendência volta. Não mexe em retrato, foto, sprite nem em nenhuma outra arte da ficha.",
    request: z.object({
      tipo: z.enum(["habilidade", "magia"]),
      id: z.number().int().positive(),
      imagem: imagemRetratoSchema.nullable(),
    }),
    response: z.object({
      cutinUrl: z.string().nullable(), cutinPendente: z.boolean(),
    }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      let personagemId: number;
      let pendenteSemArte: boolean;
      if (args.tipo === "habilidade") {
        const [habilidade] = await db.select().from(schema.abilities)
          .where(eq(schema.abilities.id, args.id));
        if (!habilidade) throw new Error("Habilidade não encontrada na ficha.");
        personagemId = habilidade.characterId;
        pendenteSemArte = habilidade.status === "desbloqueada";
      } else {
        const [magia] = await db.select().from(schema.spells)
          .where(eq(schema.spells.id, args.id));
        if (!magia) throw new Error("Magia não encontrada na ficha.");
        personagemId = magia.characterId;
        pendenteSemArte = true;
      }
      const cutinUrl = await salvarCutIn(ctx, args.tipo, args.id, args.imagem);
      await tocar(ctx, personagemId);
      // Arte removida: a pendência volta e a geração automática é
      // redisparada na hora (com a cabecinha do mapa no fim da
      // tarefa), sem precisar pedir no chat.
      if (!args.imagem && ctx.viewer) {
        await dispararGeracaoArte(ctx, personagemId, "cut-in removido — gerar de novo automaticamente");
      }
      ctx.invalidateQueries();
      return { cutinUrl, cutinPendente: !cutinUrl && pendenteSemArte };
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

  abrirLoja: defineAction({
    description:
      "O MESTRE desbloqueia a aba Loja quando o personagem estiver diante de um mercador, loja, feira, ferreiro, alquimista etc. na cena: informe nome do mercador/local, tipo (geral, ferreiro, alquimista, feira, mercado, magica, templo, contrabandista ou viajante), local e tamanho do lugar (aldeia, vila, cidade ou metropole). O estoque é próprio deste mercador e imprevisível — sorteado na abertura conforme tipo, tamanho e raridade, com preços em TO e quantidades limitadas; nem todo item da Wiki aparece e o jogador só descobre o que tem ao entrar (não revele nem prometa item específico antes). Se a história pedir mercadoria certa, monte `estoque` na mão (nome do catálogo completa os dados; precoTO é o preço deste mercador) ou ajuste depois com atualizarEstoqueLoja. ARTE DO VENDEDOR (pedido do jogador): ao abrir, o painel gera AUTOMATICAMENTE, em segundo plano, uma arte do vendedor e da sua loja no estilo Record of Lodoss War (condizente com nome, tipo, local e tamanho), exibida no topo da aba Loja com os itens do estoque abaixo — uma por sessão/mercador, loja nova gera arte nova; enquanto a loja estiver disponível, a aba Loja fica piscando e brilhando em dourado chamando atenção, e para ao fechar/bloquear. Se você já tiver a arte pronta, envie em `imagem` e ela entra na hora sem gerar outra; se a geração automática falhar, a loja funciona normalmente sem arte (artePendente=true na listagem; gere e salve com definirArteLoja ou redisparar com gerarArteLoja). Abrir uma loja fecha a anterior. Ao sair do mercador/loja, chame fecharLoja: a aba volta a bloquear e nenhuma compra é possível sem mercador presente. Chamada vinda da página do painel é recusada — quem desbloqueia é a cena, pelo mestre.",
    request: z.object({
      nome: texto(120).min(1),
      tipo: tipoLojaEnum.optional(),
      local: texto(120).optional(),
      tamanho: tamanhoLugarEnum.optional(),
      descricao: texto(1000).optional(),
      aceitaVenda: z.boolean().optional(),
      recompraPercentual: inteiro(0, 90).optional(),
      gerarEstoque: z.boolean().optional(),
      // Arte do vendedor/loja já pronta (opcional): sem ela, o painel
      // dispara a geração automática ao abrir.
      imagem: imagemRetratoSchema.optional(),
      estoque: z.array(z.object({
        nome: texto(100).min(1),
        categoria: categoriaItemEnum.optional(),
        grupo: texto(80).optional(),
        raridade: raridadeEstoqueEnum.optional(),
        quantidade: inteiro(1, 999).optional(),
        precoTO: z.number().min(0).max(100000000),
        valorTO: z.number().min(0).max(100000000).optional(),
        peso: z.number().min(0).max(10000).optional(),
        dano: texto(40).optional(),
        critico: texto(40).optional(),
        alcance: texto(40).optional(),
        descricao: texto(2000).optional(),
      })).max(60).optional(),
    }),
    response: z.object({ loja: lojaSchema }),
    async handler(ctx, args) {
      exigirPeloMestre(ctx,
        "A Loja não se desbloqueia pela tela: ela abre quando o personagem estiver diante de um mercador, loja ou feira na cena, e quem registra é o mestre, pelo que acontece na história.");
      const db = ctx.db<typeof schema>();
      const tipo = args.tipo ?? "geral";
      const tamanho = args.tamanho ?? "vila";
      // Uma presença por vez: abrir esta loja fecha qualquer outra.
      await db.update(schema.shopSessions)
        .set({ aberta: 0, updatedAt: new Date() })
        .where(eq(schema.shopSessions.aberta, 1));
      const [loja] = await db.insert(schema.shopSessions).values({
        nome: args.nome,
        tipo,
        local: args.local ?? "",
        tamanho,
        descricao: args.descricao ?? "",
        aceitaVenda: args.aceitaVenda === false ? 0 : 1,
        recompraPercentual: args.recompraPercentual ?? 50,
        aberta: 1,
      }).returning({ id: schema.shopSessions.id });
      if (!loja) throw new Error("Não foi possível abrir a loja.");
      const estoque = args.estoque
        ? args.estoque.map((i) => {
            const catalogo = ITENS_CRIACAO.find(
              (c) => normalizarTexto(c.nome) === normalizarTexto(i.nome));
            return {
              nome: i.nome,
              categoria: i.categoria ?? catalogo?.categoria ?? "item" as const,
              grupo: i.grupo ?? catalogo?.grupo ?? "",
              raridade: i.raridade ?? "comum" as const,
              quantidade: i.quantidade ?? 1,
              precoTO: i.precoTO,
              valorTO: i.valorTO ?? (catalogo?.precoT != null ? catalogo.precoT / 10 : i.precoTO),
              peso: i.peso ?? catalogo?.espacos ?? 0,
              dano: i.dano ?? catalogo?.dano ?? "",
              critico: i.critico ?? catalogo?.critico ?? "",
              alcance: i.alcance ?? catalogo?.alcance ?? "",
              descricao: i.descricao ?? catalogo?.descricao ?? "",
            };
          })
        : args.gerarEstoque === false
          ? []
          : gerarEstoqueLoja(ITENS_CRIACAO, tipo, tamanho);
      if (estoque.length > 0) {
        await db.insert(schema.shopStock).values(estoque.map((i, indice) => ({
          sessionId: loja.id, ...i, sortOrder: indice, novo: 1,
        })));
      }
      // Arte já pronta enviada pelo mestre entra na hora; sem ela, a
      // sessão nasce com arte pendente e lojaParaTela dispara a
      // geração automática em segundo plano.
      if (args.imagem) await salvarArteLoja(ctx, loja.id, args.imagem);
      ctx.invalidateQueries();
      const tela = await lojaParaTela(ctx);
      if (!tela) throw new Error("Não foi possível abrir a loja.");
      return { loja: tela };
    },
  }),

  fecharLoja: defineAction({
    description:
      "O MESTRE bloqueia a aba Loja de novo quando o grupo sair do mercador, loja, feira etc. (ou a cena mudar): sem mercador presente, nenhuma compra ou venda é possível e o estoque some da tela — o jogador não sabe o que o próximo mercador vai ter. Chame sempre que a presença acabar; abrir outra loja também fecha a anterior.",
    request: z.object({}),
    response: z.object({ ok: z.literal(true), fechou: z.string().nullable() }),
    async handler(ctx): Promise<{ ok: true; fechou: string | null }> {
      exigirPeloMestre(ctx,
        "A Loja não se fecha pela tela: ela bloqueia quando o grupo sai do mercador na história, e quem registra é o mestre.");
      const loja = await lojaAbertaAtual(ctx);
      if (loja) {
        const db = ctx.db<typeof schema>();
        await db.update(schema.shopSessions)
          .set({ aberta: 0, updatedAt: new Date() })
          .where(eq(schema.shopSessions.id, loja.id));
      }
      ctx.invalidateQueries();
      return { ok: true, fechou: loja?.nome ?? null };
    },
  }),

  definirArteLoja: defineAction({
    description:
      "Define ou troca a ARTE DO VENDEDOR E DA SUA LOJA da sessão aberta, a partir de uma imagem enviada ({dataBase64, mimeType}) — pedido do jogador: ao abrir uma loja, uma arte do vendedor no seu estabelecimento é gerada automaticamente no estilo Record of Lodoss War (condizente com nome, tipo de loja, local e tamanho do lugar, mercadorias do estoque nas prateleiras, sem texto) e exibida no topo da aba Loja, com os itens abaixo; uma arte por sessão/mercador, loja nova gera arte nova. A geração automática em segundo plano salva por aqui; o mestre também pode gerar no turno e definir, principalmente se artePendente=true continuar na listagem (geração falhou — a loja funciona sem arte, mas não deixe a pendência esquecida). Só vale para a loja aberta: arte de sessão fechada/trocada é recusada. Com imagem null, remove a arte e a pendência volta (a geração automática redispara).",
    request: z.object({
      sessaoId: z.number().int().positive(),
      imagem: imagemRetratoSchema.nullable(),
    }),
    response: z.object({ arteUrl: z.string().nullable(), artePendente: z.boolean() }),
    async handler(ctx, args) {
      exigirPeloMestre(ctx,
        "A arte do vendedor é gerada pelo mestre, pelo que acontece na cena — ela aparece sozinha no topo da Loja quando fica pronta.");
      const arteUrl = await salvarArteLoja(ctx, args.sessaoId, args.imagem);
      ctx.invalidateQueries();
      return { arteUrl, artePendente: arteUrl === null };
    },
  }),

  gerarArteLoja: defineAction({
    description:
      "Dispara AGORA, em segundo plano, a geração da arte do vendedor e da sua loja da sessão aberta (estilo Record of Lodoss War, condizente com nome, tipo, local e tamanho; salva com definirArteLoja e aparece no topo da aba Loja, itens abaixo). A abertura da loja já dispara sozinha — use esta ação se a arte continuar pendente (geração falhou) ou, com forcar=true, para gerar uma arte nova substituindo a atual (a atual fica visível até a nova entrar). É também o botão 'Gerar arte agora' da aba Loja enquanto a arte não chegou. Sem loja aberta, é recusado; comprar e vender nunca esperam a arte.",
    request: z.object({ forcar: z.boolean().optional() }),
    response: z.object({
      disparado: z.boolean(), arteUrl: z.string().nullable(), artePendente: z.boolean(),
    }),
    async handler(ctx, args) {
      const loja = await exigirLojaAberta(ctx);
      const db = ctx.db<typeof schema>();
      if (args.forcar && loja.arteBlobKey) {
        await db.update(schema.shopSessions)
          .set({ artePendente: 1, updatedAt: new Date() })
          .where(eq(schema.shopSessions.id, loja.id));
      }
      const disparado = await dispararGeracaoArteLoja(ctx, loja, { forcar: args.forcar === true });
      const tela = await lojaParaTela(ctx);
      ctx.invalidateQueries();
      return {
        disparado,
        arteUrl: tela?.arteUrl ?? null,
        artePendente: tela?.artePendente ?? true,
      };
    },
  }),

  atualizarEstoqueLoja: defineAction({
    description:
      "O MESTRE ajusta o estoque da loja aberta durante a cena: `adicionar` põe um item na prateleira (mercadoria especial, encomenda que chegou, item da história — nome do catálogo completa os dados), `ajustar` muda quantidade/preço de um item do estoque (pechincha, escassez) e `removerId` tira um item da prateleira. O estoque continua sendo só deste mercador: muda entre visitas e pode esgotar. Sem loja aberta, é recusado.",
    request: z.object({
      adicionar: z.object({
        nome: texto(100).min(1),
        categoria: categoriaItemEnum.optional(),
        grupo: texto(80).optional(),
        raridade: raridadeEstoqueEnum.optional(),
        quantidade: inteiro(1, 999).optional(),
        precoTO: z.number().min(0).max(100000000),
        valorTO: z.number().min(0).max(100000000).optional(),
        peso: z.number().min(0).max(10000).optional(),
        dano: texto(40).optional(),
        critico: texto(40).optional(),
        alcance: texto(40).optional(),
        descricao: texto(2000).optional(),
      }).optional(),
      ajustar: z.object({
        id: z.number().int().positive(),
        quantidade: inteiro(0, 999).optional(),
        precoTO: z.number().min(0).max(100000000).optional(),
      }).optional(),
      removerId: z.number().int().positive().optional(),
    }),
    response: z.object({ loja: lojaSchema }),
    async handler(ctx, args) {
      exigirPeloMestre(ctx,
        "O estoque é do mercador: quem põe, tira ou muda preço é o mestre, pelo que acontece na cena — o jogador só compra o que estiver na prateleira.");
      const loja = await exigirLojaAberta(ctx);
      const db = ctx.db<typeof schema>();
      if (args.adicionar) {
        const i = args.adicionar;
        const catalogo = ITENS_CRIACAO.find(
          (c) => normalizarTexto(c.nome) === normalizarTexto(i.nome));
        const atuais = await db.select().from(schema.shopStock)
          .where(eq(schema.shopStock.sessionId, loja.id));
        await db.insert(schema.shopStock).values({
          sessionId: loja.id,
          nome: i.nome,
          categoria: i.categoria ?? catalogo?.categoria ?? "item",
          grupo: i.grupo ?? catalogo?.grupo ?? "",
          raridade: i.raridade ?? "comum",
          quantidade: i.quantidade ?? 1,
          precoTO: i.precoTO,
          valorTO: i.valorTO ?? (catalogo?.precoT != null ? catalogo.precoT / 10 : i.precoTO),
          peso: i.peso ?? catalogo?.espacos ?? 0,
          dano: i.dano ?? catalogo?.dano ?? "",
          critico: i.critico ?? catalogo?.critico ?? "",
          alcance: i.alcance ?? catalogo?.alcance ?? "",
          descricao: i.descricao ?? catalogo?.descricao ?? "",
          sortOrder: atuais.length, novo: 1,
        });
      }
      if (args.ajustar) {
        await db.update(schema.shopStock).set({
          ...(args.ajustar.quantidade !== undefined
            ? { quantidade: args.ajustar.quantidade } : {}),
          ...(args.ajustar.precoTO !== undefined
            ? { precoTO: args.ajustar.precoTO } : {}),
          updatedAt: new Date(),
        }).where(and(
          eq(schema.shopStock.id, args.ajustar.id),
          eq(schema.shopStock.sessionId, loja.id),
        ));
      }
      if (args.removerId !== undefined) {
        await db.delete(schema.shopStock).where(and(
          eq(schema.shopStock.id, args.removerId),
          eq(schema.shopStock.sessionId, loja.id),
        ));
      }
      ctx.invalidateQueries();
      const tela = await lojaParaTela(ctx);
      if (!tela) throw new Error("A loja fechou durante o ajuste do estoque.");
      return { loja: tela };
    },
  }),

  comprarItemLoja: defineAction({
    description:
      "Compra um item do estoque da loja aberta (mercador presente na cena) para um personagem: debita o preço em TO do dinheiro dele, entrega o item no inventário (quadro amarelo de novidade) e reduz o estoque do mercador, que pode esgotar. Sem loja aberta é recusado — nada de comprar pela Wiki, que é só consulta; o jogador só compra o que este mercador tiver na prateleira, pelo preço dele.",
    request: z.object({
      personagemId: z.number().int().positive(),
      estoqueId: z.number().int().positive(),
      quantidade: inteiro(1, 999).optional(),
    }),
    response: z.object({
      ok: z.literal(true), itemNome: z.string(), quantidade: z.number(),
      pagoTO: z.number(), dinheiroTO: z.number(), estoqueRestante: z.number(),
    }),
    async handler(ctx, args): Promise<{
      ok: true; itemNome: string; quantidade: number;
      pagoTO: number; dinheiroTO: number; estoqueRestante: number;
    }> {
      const loja = await exigirLojaAberta(ctx);
      const db = ctx.db<typeof schema>();
      const [estoque] = await db.select().from(schema.shopStock).where(and(
        eq(schema.shopStock.id, args.estoqueId),
        eq(schema.shopStock.sessionId, loja.id),
      ));
      if (!estoque) throw new Error("Este item não está na prateleira deste mercador.");
      const quantidade = args.quantidade ?? 1;
      if (estoque.quantidade <= 0) {
        throw new Error(`${estoque.nome} esgotou neste mercador.`);
      }
      if (quantidade > estoque.quantidade) {
        throw new Error(
          `Só restam ${estoque.quantidade} de ${estoque.nome} neste mercador.`);
      }
      const personagem = await buscarPersonagem(ctx, args.personagemId);
      const pagoTO = Math.round(estoque.precoTO * quantidade * 100) / 100;
      if (personagem.dinheiroTO < pagoTO) {
        throw new Error(
          `${personagem.nome} tem ${personagem.dinheiroTO} TO e ${estoque.nome} custa ${pagoTO} TO neste mercador — dinheiro insuficiente.`);
      }
      const dinheiroTO = Math.round((personagem.dinheiroTO - pagoTO) * 100) / 100;
      const estoqueRestante = estoque.quantidade - quantidade;
      const itens = await db.select().from(schema.items)
        .where(eq(schema.items.characterId, args.personagemId));
      const pilha = itens.find((i) =>
        i.equipado === 0 && i.categoria === estoque.categoria
        && normalizarTexto(i.nome) === normalizarTexto(estoque.nome));
      const statements: BatchItem<"sqlite">[] = [
        db.update(schema.shopStock)
          .set({ quantidade: estoqueRestante, novo: 0, updatedAt: new Date() })
          .where(eq(schema.shopStock.id, estoque.id)),
        db.update(schema.characters)
          .set({ dinheiroTO, updatedAt: new Date() })
          .where(eq(schema.characters.id, args.personagemId)),
        db.insert(schema.itemMovements).values({
          characterId: args.personagemId, tipo: "compra", itemNome: estoque.nome,
          quantidade, valorTO: pagoTO,
        }),
        pilha
          ? db.update(schema.items)
              .set({ quantidade: pilha.quantidade + quantidade, novo: 1 })
              .where(eq(schema.items.id, pilha.id))
          : db.insert(schema.items).values({
              characterId: args.personagemId,
              nome: estoque.nome,
              categoria: estoque.categoria,
              quantidade,
              peso: estoque.peso,
              valorTO: estoque.valorTO,
              equipado: 0,
              dano: estoque.dano,
              critico: estoque.critico,
              alcance: estoque.alcance,
              descricao: estoque.descricao,
              novo: 1,
            }),
      ];
      const [primeiro, ...resto] = statements;
      if (primeiro) await db.batch([primeiro, ...resto]);
      // Comprou o item planejado: sai da lista de desejos.
      await db.delete(schema.wishlistItems).where(and(
        eq(schema.wishlistItems.characterId, args.personagemId),
        eq(schema.wishlistItems.nome, estoque.nome),
      ));
      ctx.invalidateQueries();
      return {
        ok: true, itemNome: estoque.nome, quantidade,
        pagoTO, dinheiroTO, estoqueRestante,
      };
    },
  }),

  venderItem: defineAction({
    description:
      "Vende uma quantidade de um item do inventário PARA O MERCADOR PRESENTE (loja aberta com abrirLoja e aceitando venda), pelo percentual de recompra dele sobre o valor registrado (padrão metade), credita o dinheiro e registra a venda. Sem mercador presente é recusado: vender também só acontece na Loja, diante do mercador — nunca a qualquer hora pela tela ou pela Wiki.",
    request: z.object({
      id: z.number().int().positive(),
      quantidade: inteiro(1, 9999).optional(),
    }),
    response: z.object({
      ok: z.literal(true), restante: z.number(), recebidoTO: z.number(), dinheiroTO: z.number(),
    }),
    async handler(ctx, args): Promise<{ ok: true; restante: number; recebidoTO: number; dinheiroTO: number }> {
      const loja = await exigirLojaAberta(ctx);
      if (loja.aceitaVenda !== 1) {
        throw new Error(`${loja.nome} não compra itens do grupo — só vende.`);
      }
      const db = ctx.db<typeof schema>();
      const [item] = await db.select().from(schema.items).where(eq(schema.items.id, args.id));
      if (!item) throw new Error("Item não encontrado no inventário.");
      const quantidade = args.quantidade ?? 1;
      if (quantidade > item.quantidade) throw new Error("Quantidade maior do que a que está no inventário.");
      const personagem = await buscarPersonagem(ctx, item.characterId);
      const recebidoTO = Math.round(
        (item.valorTO * quantidade * loja.recompraPercentual / 100) * 100) / 100;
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
          imagemUrl: await urlImagemDiario(ctx, c.imagemBlobKey), teste: c.teste === 1, novo: c.novo === 1,
        }))),
        missoes: await Promise.all(missoes.map(async (m) => ({
          id: m.id, titulo: m.titulo, status: m.status, contratante: m.contratante,
          lugar: m.lugar, recompensa: m.recompensa, dataCampanha: m.dataCampanha,
          resumo: m.resumo, momento: m.momento,
          imagemUrl: await urlImagemDiario(ctx, m.imagemBlobKey), teste: m.teste === 1, novo: m.novo === 1,
        }))),
        batalhas: await Promise.all(batalhas.map(async (b) => ({
          id: b.id, nome: b.nome, cenario: b.cenario, participantes: b.participantes,
          resultado: b.resultado, rodadas: b.rodadas, xp: b.xp, loot: b.loot,
          dataCampanha: b.dataCampanha, resumo: b.resumo,
          imagemUrl: await urlImagemDiario(ctx, b.imagemBlobKey), teste: b.teste === 1, novo: b.novo === 1,
        }))),
        npcs: await Promise.all(npcs.map(async (n) => ({
          id: n.id, nome: n.nome, quemE: n.quemE, onde: n.onde, relacao: n.relacao,
          ultimaVezVisto: n.ultimaVezVisto, notas: n.notas,
          imagemUrl: await urlImagemDiario(ctx, n.imagemBlobKey), teste: n.teste === 1, novo: n.novo === 1,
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
        ...(args.enfrentadas !== undefined || args.derrotadas !== undefined
          || args.notas !== undefined || args.local !== undefined
          || args.dataCampanha !== undefined ? { novo: 1 } : {}),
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
      "Registra uma missão no Diário da Campanha (status completa/em_andamento/falhada, contratante, lugar, recompensa, data da campanha, resumo e 'momento', a legenda da cena marcante). ARTE DA MISSÃO (pedido do jogador): envie 'imagem' ({dataBase64, mimeType}) com a " + DESCRICAO_ARTE_CONQUISTA_MISSAO + " — artes de missões e conquistas são sempre geradas no estilo Record of Lodoss War, nunca em outro estilo; sem imagem, a tela deriva uma cena condizente com o lugar, mas o padrão é a missão ter a arte dela gerada nesse estilo. Ao concluir uma missão em andamento, use atualizarMissao mudando o status e enviando a imagem do momento final, também gerada no estilo Record of Lodoss War.",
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
      "Atualiza uma missão do Diário da Campanha (status, contratante, lugar, recompensa, data, resumo ou legenda do momento); 'imagem' troca a imagem do momento — arte gerada no estilo Record of Lodoss War, como as artes das conquistas (pedido do jogador): " + DESCRICAO_ARTE_CONQUISTA_MISSAO + " — e imagem null volta à cena derivada.",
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
        ...(args.status !== undefined || args.resumo !== undefined
          || args.momento !== undefined || args.recompensa !== undefined
          ? { novo: 1 } : {}),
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
        ...(args.resultado !== undefined || args.loot !== undefined
          || args.xp !== undefined || args.resumo !== undefined
          ? { novo: 1 } : {}),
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
        ...(args.relacao !== undefined || args.ultimaVezVisto !== undefined
          || args.notas !== undefined || args.onde !== undefined
          || args.quemE !== undefined ? { novo: 1 } : {}),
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
