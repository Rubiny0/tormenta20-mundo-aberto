// Árvore de habilidades completa: monta TODOS os nós do catálogo
// (lib_Completa v1.5) — poderes gerais, poderes e habilidades de todas as
// classes, poderes de raça, benefícios de todas as origens e poderes
// concedidos de todas as divindades — classifica cada um como Ativa ou
// Passiva e avalia os pré-requisitos contra a ficha real do personagem.
// Desbloqueada = já tem; Disponível = cumpre TODOS os requisitos;
// Bloqueada = falta algum requisito (mostrado um a um no detalhe do nó).

import type {
  ClasseCatalogo, DadosRegras, DivindadeCatalogo, OrigemCatalogo, RacaCatalogo,
} from "./catalogo";
import { resumoDoPoder } from "./descricoes-poderes";

export type GalhoId = "gerais" | "classe" | "origens";
export type Natureza = "ativa" | "passiva";
export type StatusNo = "desbloqueada" | "disponivel" | "bloqueada";
export type TipoHabilidade = "classe" | "geral" | "raca" | "origem" | "devocao" | "outro";

export interface RequisitoAvaliado {
  rotulo: string;
  detalhe: string;
  cumprido: boolean;
}

export interface NoHabilidade {
  chave: string;
  nome: string;
  galho: GalhoId;
  categoria: string;
  grupoOrdem: number;
  tipo: TipoHabilidade;
  natureza: Natureza;
  status: StatusNo;
  podeDesbloquear: boolean;
  requisitos: RequisitoAvaliado[];
  descricao: string;
  custoPM: number | null;
  preRequisitosTexto: string;
  publicacao: string;
  automatica: boolean;
  repetivel: boolean;
  doPersonagem: boolean;
  fichaId?: number;
  parentNome?: string;
  nivelRequisito: number | null;
}

export interface FichaArvore {
  classe: string;
  caminho: string;
  raca: string;
  origem: string;
  devocao: string;
  nivel: number;
  forca: number;
  destreza: number;
  constituicao: number;
  inteligencia: number;
  sabedoria: number;
  carisma: number;
  pericias: { nome: string; treinada: boolean }[];
  habilidades: {
    id: number; nome: string; tipo: TipoHabilidade; status: StatusNo;
    descricao: string; preRequisitos: string; custoPM: number | null;
    parentId: number | null;
  }[];
  magias: { nome: string; circulo: number; escola: string }[];
  itens: { nome: string; categoria: string; equipado: boolean }[];
}

function norm(s: string): string {
  return s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
}

// ---------- Ativa x Passiva ----------
// Ativa = exige ação, reação ou gasto de PM para usar. Passiva = bônus ou
// efeito permanente/automático. O campo "Ativo" do arquivo de dados marca o
// item como ativo no app (vem true em tudo), então a classificação é pelo
// efeito: texto da habilidade, modificadores e o próprio nome.

const NATUREZA_MANUAL: Record<string, Natureza> = {
  "ataque poderoso": "ativa", "trespassar": "ativa", "quebrar aprimorado": "ativa",
  "combate defensivo": "ativa", "derrubar aprimorado": "ativa", "desarmar aprimorado": "ativa",
  "encouracado": "passiva", "fanatico": "passiva", "inexpugnavel": "passiva",
  "esquiva": "passiva", "ataque com escudo": "ativa", "bloqueio com escudo": "ativa",
  "piqueiro": "passiva", "ataque preciso": "passiva", "arma secundaria grande": "passiva",
  "ataque pesado": "passiva", "arremesso multiplo": "ativa", "arremesso potente": "passiva",
  "disparo preciso": "passiva", "mira apurada": "ativa", "disparo rapido": "ativa",
  "finta aprimorada": "ativa", "foco em arma": "passiva", "ginete": "passiva",
  "carga de cavalaria": "ativa", "presenca aterradora": "ativa", "proficiencia": "passiva",
  "reflexos de combate": "ativa", "saque rapido": "passiva", "vitalidade": "passiva",
  "acuidade com arma": "passiva", "empunhadura poderosa": "passiva",
  "acrobático": "passiva", "acrobatico": "passiva", "ao sabor do destino": "passiva",
  "aparencia inofensiva": "passiva", "atletico": "passiva", "atraente": "passiva",
  "comandar": "ativa", "costas largas": "passiva", "foco em pericia": "passiva",
  "inventario organizado": "passiva", "investigador": "passiva", "lobo solitario": "passiva",
  "medicina": "passiva", "parceiro": "passiva", "sentidos agucados": "passiva",
  "sortudo": "ativa", "surto heroico": "ativa", "torcida": "passiva",
  "treinamento em pericia": "passiva", "veneficio": "passiva", "vontade de ferro": "passiva",
  "celebrar ritual": "ativa", "escrever pergaminho": "ativa", "foco em magia": "passiva",
  "magia acelerada": "ativa", "magia ampliada": "ativa", "magia discreta": "ativa",
  "magia ilimitada": "passiva", "preparar pocao": "ativa",
  "versatil": "passiva", "poder extra": "passiva", "pericia extra": "passiva",
  "aumento de atributo": "passiva", "conhecimento magico": "passiva",
};

const NOME_ATIVA = [
  "ataque", "golpe", "disparo", "arremesso", "investida", "canalizar", "conjurar",
  "invocar", "sopro", "baforada", "cuspir", "brado", "grito", "rugido", "musica:",
  "postura de combate", "combinacao:", "forma selvagem", "forma de", "furia",
  "inspiracao", "cura pelas maos", "expulsar", "comandar", "manobra", "truque",
  "ritual", "celebrar", "escrever", "preparar", "encantar", "contra-ataque",
  "bloqueio", "aparar", "finta", "surto", "danca", "passo", "salto", "corrida",
  "grudar", "chute", "soco", "pancada", "mordida", "garra", "olhar petrificante",
  "canto da sereia", "maldição", "maldicao", "enfeitiçar", "enfeiticar",
  "invisibilidade", "metamorfose", "voo", "teleporte", "explosao", "imolacao",
  "zumbificar", "servos", "tropas", "companheiro", "familiar", "montaria sagrada",
  "aura restauradora", "cura gentil", "dom da profecia", "kiai", "liberdade divina",
  "missa", "prece", "julgamento", "egide", "escudo magico", "centelha",
  "armas da", "espada solar", "espada justiceira", "adaga noturna", "sopro do mar",
  "corte", "estocada", "sequencia de golpes", "chuva de", "briga", "firula",
  "barreira", "miasma", "prisao", "trovao", "pancada", "chute", "um-dois",
  "golpe tempestuoso", "fulgor", "habitante do deserto", "anfibio",
];
const NOME_PASSIVA = [
  "proficiencia", "aumento", "resistencia", "sentidos", "visao", "escamas",
  "carapaca", "pele", "corpo", "anatomia", "membros", "antenas", "olhos",
  "sangue", "mente", "conhecimento", "tradicao", "heranca", "linhagem",
  "afinidade", "foco", "especializacao", "estilo de", "mestre", "especialista",
  "perito", "treinamento", "vitalidade", "armadura", "aura", "dom da verdade",
  "dom da vontade", "coragem total", "devocao", "sangue de ferro", "duro",
  "devagar", "conhecimento das rochas", "empati", "amiga das plantas",
  "armadura de allihanna", "magias (", "codigo", "autoridade", "titulo",
];

export function classificarNatureza(nome: string, texto: string, modificadores: string[]): Natureza {
  const manual = NATUREZA_MANUAL[norm(nome)];
  if (manual) return manual;
  const t = norm(texto);
  if (t) {
    if (/gastar \d+ pm|gaste \d+ pm|custa \d+ pm/.test(t)) return "ativa";
    if (/acao padrao|acao de movimento|acao livre|acao completa|como uma reacao|reacao/.test(t)) return "ativa";
    if (/voce pode (usar|gastar|fazer|realizar|lancar|conjurar|invocar|mover|atacar|trocar)/.test(t)) return "ativa";
    if (/quando voce usa|ao usar|uma vez por (rodada|dia|cena|combate)/.test(t)) return "ativa";
    if (/voce recebe|voce ganha|bonus de|resistencia a|visao no escuro|deslocamento/.test(t)
      && !/voce pode/.test(t)) return "passiva";
  }
  const n = norm(nome);
  if (NOME_PASSIVA.some((p) => n.startsWith(p) || n.includes(p))) {
    if (!NOME_ATIVA.some((a) => n.startsWith(a))) return "passiva";
  }
  if (NOME_ATIVA.some((a) => n.startsWith(a) || n.includes(a))) return "ativa";
  if (modificadores.length > 0) return "passiva";
  return "passiva";
}

function custoPMDoTexto(texto: string): number | null {
  const m = /gastar (\d+) pm/i.exec(texto) ?? /custa (\d+) pm/i.exec(texto);
  return m?.[1] ? Number(m[1]) : null;
}

// ---------- Contexto da ficha ----------

const ATRIBUTOS: Record<string, { chave: keyof FichaArvore; nome: string }> = {
  forca: { chave: "forca", nome: "Força" }, for: { chave: "forca", nome: "Força" },
  destreza: { chave: "destreza", nome: "Destreza" }, des: { chave: "destreza", nome: "Destreza" },
  constituicao: { chave: "constituicao", nome: "Constituição" }, con: { chave: "constituicao", nome: "Constituição" },
  inteligencia: { chave: "inteligencia", nome: "Inteligência" }, int: { chave: "inteligencia", nome: "Inteligência" },
  sabedoria: { chave: "sabedoria", nome: "Sabedoria" }, sab: { chave: "sabedoria", nome: "Sabedoria" },
  carisma: { chave: "carisma", nome: "Carisma" }, car: { chave: "carisma", nome: "Carisma" },
};

// Índices de nomes do catálogo, montados uma vez quando as regras baixam
// (a árvore só abre depois disso); cache por objeto de dados.
let indicesCache: {
  fonte: DadosRegras; conhecidos: Set<string>; tormenta: Set<string>;
} | null = null;
function indicesCatalogo(dados: DadosRegras): { conhecidos: Set<string>; tormenta: Set<string> } {
  if (indicesCache?.fonte !== dados) {
    const conhecidos = new Set<string>();
    for (const p of dados.poderes) conhecidos.add(norm(p.nome));
    for (const p of dados.poderesClasse) conhecidos.add(norm(p.nome));
    for (const c of dados.classes) for (const h of c.listaHabilidades) for (const p of h.poderes) conhecidos.add(norm(p.nome));
    for (const r of dados.racas) for (const h of r.habilidades) for (const p of h.poderes) conhecidos.add(norm(p.nome));
    for (const o of dados.origens) {
      for (const p of o.poderes) conhecidos.add(norm(p));
      conhecidos.add(norm(o.poderUnico));
    }
    indicesCache = {
      fonte: dados,
      conhecidos,
      tormenta: new Set(
        dados.poderes.filter((p) => p.tipo === "Poderes da Tormenta").map((p) => norm(p.nome)),
      ),
    };
  }
  return indicesCache;
}

interface Contexto {
  p: FichaArvore;
  dados: DadosRegras;
  classe: ClasseCatalogo | undefined;
  raca: RacaCatalogo | undefined;
  origem: OrigemCatalogo | undefined;
  deus: DivindadeCatalogo | undefined;
  temPoder: (nome: string) => boolean;
  circuloMax: number;
  proficiencias: Set<string>;
  periciasTreinadas: Set<string>;
  tormenta: number;
  posturas: number;
  combinacoes: number;
  escolhasTexto: string;
}

function racaBase(raca: string): string {
  return raca.split(" (")[0]?.trim() ?? raca;
}

// A ficha pode registrar a classe no feminino ("Lutadora", "Caçadora") e o
// catálogo traz o nome no masculino ("Lutador", "Caçador"): sem casar os
// dois, o galho da classe some da árvore do personagem.
export function classeConfere(classeFicha: string, classeCatalogo: string): boolean {
  const a = norm(classeFicha);
  const b = norm(classeCatalogo);
  if (!a || !b) return false;
  if (a === b) return true;
  const variantes = (s: string) => [
    s,
    s.replace(/ora$/, "or"),
    s.replace(/a$/, "o"),
    s.replace(/o$/, "a"),
    s.replace(/or$/, "ora"),
  ];
  return variantes(a).includes(b) || variantes(b).includes(a);
}

function montarContexto(p: FichaArvore, dados: DadosRegras): Contexto {
  const classe = dados.classes.find((c) => classeConfere(p.classe, c.nome));
  const base = racaBase(p.raca);
  // Nome completo primeiro: "Nagah (Macho)"/"Nagah (Fêmea)" são raças do
  // catálogo com parêntese no nome, não raça + subtipo de escolha.
  const raca = dados.racas.find((r) => r.nome === p.raca || r.nome === base
    || (r.alias !== "" && (r.alias === p.raca || r.alias === base)));
  const origem = dados.origens.find((o) => o.nome === p.origem);
  const deus = dados.divindades.find((d) => d.nome === p.devocao || d.titulo === p.devocao);

  const desbloqueadas = new Set(
    p.habilidades.filter((h) => h.status === "desbloqueada").map((h) => norm(h.nome)),
  );
  const automaticas = new Set<string>();
  if (classe) {
    for (const h of classe.listaHabilidades) {
      if (!h.escolha && h.nivel <= p.nivel) for (const poder of h.poderes) automaticas.add(norm(poder.nome));
    }
  }
  if (raca) {
    for (const h of raca.habilidades) {
      if (!h.escolha) for (const poder of h.poderes) automaticas.add(norm(poder.nome));
    }
  }
  const escolhas = new Set<string>();
  for (const parte of `${p.caminho};${p.raca}`.split(/[;,:()]/)) {
    const v = norm(parte);
    if (v) escolhas.add(v);
  }
  const temPoder = (nome: string): boolean => {
    const n = norm(nome);
    if (desbloqueadas.has(n) || automaticas.has(n) || escolhas.has(n)) return true;
    // "Missa" é cumprido por qualquer poder Missa; "Afinidade fogo" pela escolha.
    for (const t of [...desbloqueadas, ...automaticas, ...escolhas]) {
      if (t.startsWith(`${n} `) || t.endsWith(` ${n}`)) return true;
    }
    return false;
  };

  let circuloMax = Math.max(0, ...p.magias.map((m) => m.circulo));
  if (classe) {
    for (const h of classe.listaHabilidades) {
      if (h.nivel > p.nivel) continue;
      for (const poder of h.poderes) {
        const m = /^magias \((\d+)º círculo\)$/i.exec(poder.nome);
        if (m?.[1]) circuloMax = Math.max(circuloMax, Number(m[1]));
      }
    }
  }

  const proficiencias = new Set<string>();
  for (const nome of [...desbloqueadas, ...automaticas]) {
    const m = /^proficiencia com (.+)$/.exec(nome);
    if (m?.[1]) proficiencias.add(m[1]);
  }
  if (p.itens.some((i) => i.categoria === "escudo" && i.equipado)) proficiencias.add("escudos");

  const todos = [...desbloqueadas, ...automaticas];
  return {
    p, dados, classe, raca, origem, deus, temPoder, circuloMax, proficiencias,
    periciasTreinadas: new Set(p.pericias.filter((x) => x.treinada).map((x) => norm(x.nome))),
    tormenta: todos.filter((n) => indicesCatalogo(dados).tormenta.has(n)).length,
    posturas: todos.filter((n) => n.startsWith("postura de combate")).length,
    combinacoes: todos.filter((n) => n.startsWith("combinacao:")).length,
    escolhasTexto: norm(`${p.caminho} ${p.raca} ${p.classe}`),
  };
}

// ---------- Avaliação de requisitos ----------

const req = (rotulo: string, detalhe: string, cumprido: boolean): RequisitoAvaliado =>
  ({ rotulo, detalhe, cumprido });

function reqNivel(ctx: Contexto, nivel: number): RequisitoAvaliado {
  return req(`Nível ${nivel}`, `você é nível ${ctx.p.nivel}`, ctx.p.nivel >= nivel);
}
function reqClasse(ctx: Contexto, nome: string): RequisitoAvaliado {
  const ok = classeConfere(ctx.p.classe, nome);
  return req(`Classe ${nome}`, ok ? `você é ${ctx.p.classe}` : `você é ${ctx.p.classe || "sem classe registrada"}`, ok);
}
function racaConfere(ctx: Contexto, nome: string): boolean {
  const alvo = norm(nome).replace(/^moreau d[oa] /, "heranca d$1 ");
  const base = norm(racaBase(ctx.p.raca));
  if (!base) return false;
  if (base === alvo || base.startsWith(`${alvo} `) || alvo.startsWith(`${base} `)) return true;
  const catalogo = ctx.dados.racas.find((r) => norm(r.nome) === alvo || (r.alias && norm(r.alias) === alvo));
  if (catalogo && ctx.raca && catalogo.nome === ctx.raca.nome) return true;
  if (catalogo?.alias && norm(catalogo.alias) === base) return true;
  return false;
}
function reqRaca(ctx: Contexto, nomes: string[]): RequisitoAvaliado {
  const ok = nomes.some((n) => racaConfere(ctx, n));
  return req(
    nomes.length > 1 ? `Raça ${nomes.join(" ou ")}` : `Raça ${nomes[0] ?? ""}`,
    ok ? `você é ${racaBase(ctx.p.raca)}` : `você é ${racaBase(ctx.p.raca) || "sem raça registrada"}`,
    ok,
  );
}
function reqDevoto(ctx: Contexto, nomes: string[]): RequisitoAvaliado {
  const devocao = norm(ctx.p.devocao);
  const ok = nomes.some((n) => {
    const alvo = norm(n).replace(/^o /, "");
    return devocao === alvo || (ctx.deus ? norm(ctx.deus.nome) === alvo : false);
  });
  return req(
    `Devoto de ${nomes.join(" ou ")}`,
    ok ? `sua devoção é ${ctx.p.devocao}` : ctx.p.devocao ? `sua devoção é ${ctx.p.devocao}` : "sem devoção registrada",
    ok,
  );
}
function reqOrigem(ctx: Contexto, nome: string): RequisitoAvaliado {
  const ok = norm(ctx.p.origem) === norm(nome);
  return req(`Origem ${nome}`, ok ? `sua origem é ${nome}` : `sua origem é ${ctx.p.origem || "não registrada"}`, ok);
}
function reqPoder(ctx: Contexto, nome: string): RequisitoAvaliado {
  const ok = ctx.temPoder(nome);
  return req(`Requer ${nome}`, ok ? "já desbloqueado" : "ainda não desbloqueado", ok);
}

const OFICIO_SINONIMOS: Record<string, string> = {
  alquimista: "alquimia", artesao: "artesanato", "artesão": "artesanato",
};
function periciaTreinada(ctx: Contexto, nome: string): boolean {
  const alvo = norm(nome).replace(/[()]/g, "").trim();
  if (ctx.periciasTreinadas.has(alvo)) return true;
  if (alvo.startsWith("oficio")) {
    const variante = OFICIO_SINONIMOS[alvo.replace(/^oficio\s*/, "")] ?? alvo.replace(/^oficio\s*/, "");
    for (const t of ctx.periciasTreinadas) {
      if (!t.startsWith("oficio")) continue;
      const v = OFICIO_SINONIMOS[t.replace(/^oficio\s*/, "")] ?? t.replace(/^oficio\s*/, "");
      if (v && v === variante) return true;
    }
  }
  return false;
}
function reqPericia(ctx: Contexto, nome: string): RequisitoAvaliado {
  if (norm(nome) === "pericia escolhida") {
    const ok = ctx.periciasTreinadas.size > 0;
    return req("Treinado em uma perícia", ok ? "você tem perícias treinadas" : "nenhuma perícia treinada na ficha", ok);
  }
  const ok = periciaTreinada(ctx, nome);
  return req(`Treinado em ${nome}`, ok ? "perícia treinada na ficha" : "não treinado na ficha", ok);
}

interface ParseResultado {
  requisitos: RequisitoAvaliado[];
  poderNomes: string[];
}

function avaliarParte(ctx: Contexto, parteBruta: string): ParseResultado {
  const parte = parteBruta.trim();
  const n = norm(parte);
  const so = (r: RequisitoAvaliado, poderNomes: string[] = []): ParseResultado =>
    ({ requisitos: [r], poderNomes });

  let m: RegExpExecArray | null;
  if ((m = /^n[ií]vel\s+(\d+)$/i.exec(parte)) && m[1]) return so(reqNivel(ctx, Number(m[1])));
  if ((m = /^(\d+)º\s*n[ií]vel/i.exec(parte)) && m[1]) return so(reqNivel(ctx, Number(m[1])));
  if (/^n[ií]vel maior$/i.test(parte)) {
    return so(req("Nível maior", "requisito definido pelo mestre, ainda não registrado como cumprido", false));
  }
  if ((m = /^(?:atributo\s+)?(força|destreza|constituição|inteligência|sabedoria|carisma|for|des|con|int|sab|car)\s+(\d+)$/i.exec(parte)) && m[1] && m[2]) {
    const atributo = ATRIBUTOS[norm(m[1])];
    if (atributo) {
      const valor = ctx.p[atributo.chave] as number;
      const alvo = Number(m[2]);
      return so(req(`${atributo.nome} ${alvo}`, `você tem ${valor >= 0 ? "+" : ""}${valor}`, valor >= alvo));
    }
  }
  if ((m = /^treinado em\s+(.+)$/i.exec(parte)) && m[1]) {
    const opcoes = m[1].split(/\s+ou\s+/i).map((s) => s.trim()).filter(Boolean);
    if (opcoes.length > 1) {
      const ok = opcoes.some((o) => periciaTreinada(ctx, o));
      return so(req(`Treinado em ${opcoes.join(" ou ")}`,
        ok ? "perícia treinada na ficha" : "não treinado na ficha", ok));
    }
    return so(reqPericia(ctx, m[1]));
  }
  if ((m = /^per[ií]cia\s+(.+?)(?:\s+treinada)?$/i.exec(parte)) && m[1] && !indicesCatalogo(ctx.dados).conhecidos.has(n)) {
    return so(reqPericia(ctx, m[1]));
  }
  if ((m = /^devoto d[aeo]\s+(.+)$/i.exec(parte)) && m[1]) {
    return so(reqDevoto(ctx, m[1].split(/\s+ou\s+/i).map((s) => s.trim()).filter(Boolean)));
  }
  if (/^outros devoto de um deus maior$/i.test(parte)) {
    return so(req("Devoto de um deus maior",
      ctx.p.devocao ? `sua devoção é ${ctx.p.devocao}` : "sem devoção registrada", ctx.p.devocao !== ""));
  }
  if ((m = /^raça\s+(.+)$/i.exec(parte)) && m[1]) return so(reqRaca(ctx, [m[1]]));
  if (n === "mashin" || n === "kaijin") return so(reqRaca(ctx, [parte]));
  if ((m = /^(?:lançar\s+)?magias de\s+(\d+)º\s*c[ií]rculo$/i.exec(parte)) && m[1]) {
    const alvo = Number(m[1]);
    return so(req(`Magias de ${alvo}º círculo`,
      ctx.circuloMax > 0 ? `você lança magias de até ${ctx.circuloMax}º círculo` : "você não lança magias",
      ctx.circuloMax >= alvo));
  }
  if (/habilidade( de classe)? magias/i.test(parte) || /^lançar magias/i.test(parte)) {
    return so(req("Habilidade de classe Magias",
      ctx.circuloMax > 0 ? `você lança magias de até ${ctx.circuloMax}º círculo` : "você não lança magias",
      ctx.circuloMax >= 1));
  }
  if ((m = /^magia\s+(.+)$/i.exec(parte)) && m[1]) {
    const alvo = norm(m[1]);
    const ok = ctx.p.magias.some((magia) => norm(magia.nome.replace(/\s*\(.+\)\s*$/, "")) === alvo);
    return so(req(`Magia ${m[1]}`, ok ? "magia conhecida" : "magia não conhecida", ok));
  }
  if ((m = /^profici[êe]ncia com\s+(.+)$/i.exec(parte)) && m[1]) {
    const alvo = norm(m[1]);
    const ok = alvo === "a arma"
      ? ctx.proficiencias.size > 0 || ctx.p.itens.some((i) => i.categoria === "arma" && i.equipado)
      : [...ctx.proficiencias].some((pr) => pr.includes(alvo) || alvo.includes(pr));
    return so(req(`Proficiência com ${m[1]}`, ok ? "proficiência registrada" : "proficiência não registrada na ficha", ok));
  }
  if (n === "equipamento escudo" || n === "escudo") {
    const ok = ctx.proficiencias.has("escudos");
    return so(req("Proficiência com escudos", ok ? "proficiência registrada" : "proficiência não registrada na ficha", ok));
  }
  if ((m = /^(\d+|um|dois|três|quatro)\s+poder(?:\(es\))?\s+da tormenta$/i.exec(parte)) && m[1]) {
    const numeros: Record<string, number> = { um: 1, dois: 2, "três": 3, quatro: 4 };
    const alvo = numeros[norm(m[1])] ?? Number(m[1]);
    return so(req(`${alvo} poder${alvo > 1 ? "es" : ""} da Tormenta`,
      `você tem ${ctx.tormenta}`, ctx.tormenta >= alvo));
  }
  if (n === "dois poderes de postura") {
    return so(req("Dois poderes de postura", `você tem ${ctx.posturas}`, ctx.posturas >= 2));
  }
  if (n === "dois poderes de combinacao") {
    return so(req("Dois poderes de Combinação", `você tem ${ctx.combinacoes}`, ctx.combinacoes >= 2));
  }
  if ((m = /^classe\s+(.+)$/i.exec(parte)) && m[1]) {
    const alvo = m[1].trim();
    const ok = classeConfere(ctx.p.classe, alvo) || ctx.escolhasTexto.includes(norm(alvo));
    return so(req(`Classe/caminho ${alvo}`,
      ok ? "cumprido na ficha" : `você é ${ctx.p.classe || "sem classe registrada"}`, ok));
  }
  if (["mago", "bruxo", "feiticeiro"].includes(n)) {
    const ok = ctx.escolhasTexto.split(/\s+/).includes(n) || norm(ctx.p.classe) === n;
    return so(req(`Caminho ${parte}`,
      ok ? "cumprido na ficha" : `seu caminho é ${ctx.p.caminho || ctx.p.classe || "não registrado"}`, ok));
  }
  if ((m = /^linhagem\s+(.+)$/i.exec(parte)) && m[1]) {
    const ok = ctx.temPoder(parte) || ctx.escolhasTexto.includes(norm(m[1]));
    return so(req(parte, ok ? "cumprido na ficha" : "linhagem não registrada na ficha", ok), [parte]);
  }
  if (/necromancia como uma de suas escolas/i.test(parte)) {
    const ok = ctx.p.magias.some((magia) => norm(magia.escola) === "necromancia");
    return so(req("Necromancia como escola de magia",
      ok ? "escola registrada nas magias" : "escola não registrada na ficha", ok));
  }
  if ((m = /^afinidade\s+(?:afinidade\s+)?(.+)$/i.exec(parte)) && m[1] && !indicesCatalogo(ctx.dados).conhecidos.has(n)) {
    const nome = `Afinidade ${m[1].trim()}`;
    return so(reqPoder(ctx, nome), [nome]);
  }
  if (indicesCatalogo(ctx.dados).conhecidos.has(n)) return so(reqPoder(ctx, parte), [parte]);
  const baseParenteses = parte.replace(/\s*\(.+\)\s*$/, "").trim();
  if (baseParenteses !== parte && indicesCatalogo(ctx.dados).conhecidos.has(norm(baseParenteses))) {
    return so(reqPoder(ctx, baseParenteses), [baseParenteses]);
  }
  if (/\s+ou\s+/i.test(parte)) {
    const alternativas = parte.split(/\s+ou\s+/i).map((s) => s.trim()).filter(Boolean);
    const avaliadas = alternativas.map((a) => avaliarParte(ctx, a));
    const ok = avaliadas.some((a) => a.requisitos.every((r) => r.cumprido));
    return {
      requisitos: [req(
        avaliadas.map((a) => a.requisitos.map((r) => r.rotulo).join(", ")).join(" ou "),
        ok ? "uma das opções está cumprida" : "nenhuma das opções está cumprida",
        ok,
      )],
      poderNomes: avaliadas.flatMap((a) => a.poderNomes),
    };
  }
  // Qualquer outro texto é tratado como poder/habilidade exigida: só cumpre
  // se estiver desbloqueado ou registrado na ficha (severo, sem chutar).
  return so(reqPoder(ctx, parte), [parte]);
}

function parsePreRequisitos(ctx: Contexto, texto: string): ParseResultado {
  if (!texto.trim() || texto.trim() === "—") return { requisitos: [], poderNomes: [] };
  const partes = texto.split(/[,;]/).map((s) => s.trim()).filter(Boolean);
  const requisitos: RequisitoAvaliado[] = [];
  const poderNomes: string[] = [];
  let i = 0;
  while (i < partes.length) {
    const parte = partes[i] ?? "";
    // "raça Anão, raça Hobgoblin" = uma das raças (OU), não as duas.
    if (/^raça\s+/i.test(parte)) {
      const racas: string[] = [];
      while (i < partes.length && /^raça\s+/i.test(partes[i] ?? "")) {
        racas.push((partes[i] ?? "").replace(/^raça\s+/i, ""));
        i += 1;
      }
      requisitos.push(reqRaca(ctx, racas));
      continue;
    }
    const r = avaliarParte(ctx, parte);
    requisitos.push(...r.requisitos);
    poderNomes.push(...r.poderNomes);
    i += 1;
  }
  return { requisitos, poderNomes };
}

// ---------- Montagem dos nós ----------

// O arquivo de dados vem com o texto vazio na maioria dos poderes: sem
// texto, entra o resumo curto do que o poder faz (descricoes-poderes.ts),
// inclusive variantes de nome da tabela de classe ("Marca da presa + 1d4",
// "Casca grossa (Con)", "Briga (1d6)").
function resumoVariante(nome: string): string | undefined {
  const direto = resumoDoPoder(nome);
  if (direto) return direto;
  const base = nome.replace(/\s*\(.+\)\s*$/, "").replace(/\s*\+.*$/, "").trim();
  const daBase = resumoDoPoder(base);
  if (daBase) {
    const extra = nome.slice(base.length).trim();
    return extra ? `${daBase} (neste nível: ${extra.replace(/^\+/, "+")}.)` : daBase;
  }
  let m: RegExpExecArray | null;
  if ((m = /^elo com a natureza maior\s*-\s*(.+)$/i.exec(nome)) && m[1]) {
    return `Aprende e pode lançar a magia ${m[1]} (Elo com a Natureza Maior); nos níveis seguintes aprende magias mais fortes da mesma linha.`;
  }
  if ((m = /^esperteza vulpina\s*-\s*(.+)$/i.exec(nome)) && m[1]) {
    return `Esperteza da raposa: +2 em ${m[1]}.`;
  }
  if ((m = /^tabu\s*-\s*(.+)$/i.exec(nome)) && m[1]) {
    return `Tabu do duende: –5 em ${m[1]} (a proibição que ele carrega).`;
  }
  if ((m = /^afinidade elemental\s*-\s*(.+)$/i.exec(nome)) && m[1]) {
    return `Afinidade com ${m[1].toLowerCase()}: aprende as magias ligadas a esse elemento (veja o efeito registrado abaixo).`;
  }
  if ((m = /^missa\s+(.+)$/i.exec(nome)) && m[1]) {
    return `Missa do clérigo (${m[1]}): celebração que concede o benefício indicado aos aliados que participam; o efeito registrado abaixo mostra o bônus.`;
  }
  if ((m = /^heran[çc]a (aprimorada|superior)\s+(.+)$/i.exec(nome)) && m[1] && m[2]) {
    return `Herança ${m[1].toLowerCase()} ${m[2].toLowerCase()} do feiticeiro: sua linhagem fica mais forte (veja o efeito registrado abaixo).`;
  }
  if (/^deformidade\s+/i.test(nome)) {
    return "Deformidade da Tormenta: bônus na perícia indicada, crescendo com outros poderes da Tormenta.";
  }
  if (/^profici[êe]ncia/i.test(nome)) {
    return "Proficiência concedida pela classe: pode usar esse equipamento sem penalidade.";
  }
  if (/^magias\s*\(/i.test(nome)) {
    return "Passa a lançar magias do círculo indicado, conforme a tabela da classe.";
  }
  if (/^redu[çc][ãa]o de dano\s+(\d+)/i.test(nome)) {
    const valor = /^redu[çc][ãa]o de dano\s+(\d+)/i.exec(nome)?.[1];
    return `Redução de dano ${valor}: todo dano que você sofre diminui em ${valor} (mínimo 0), conforme as condições da classe.`;
  }
  return undefined;
}

// Os modificadores do arquivo de dados vêm em código ("Defesa 2",
// "Magia Névoa", "Mana SAB"...). Traduzidos, viram o efeito em português
// claro na folha — é o que muita habilidade de raça/origem/classe tem de
// mais concreto quando o texto do poder vem vazio.
const ATRIBUTO_NOME: Record<string, string> = {
  FOR: "Força", DES: "Destreza", CON: "Constituição",
  INT: "Inteligência", SAB: "Sabedoria", CAR: "Carisma",
  "Força": "Força", "Destreza": "Destreza", "Constituição": "Constituição",
  "Inteligência": "Inteligência", "Sabedoria": "Sabedoria", "Carisma": "Carisma",
};

function traduzirModificador(mod: string): string {
  const s = mod.trim();
  let m: RegExpExecArray | null;
  if (s === "Temporario Aumento de Atributo") return "+1 num atributo à escolha (aumento temporário da raça)";
  if (s === "Temporario Poder de Mashin") return "pode trocar um poder de mashin temporariamente";
  if ((m = /^novo ataque\s+(.+?)\s*\[(.+)\]$/i.exec(s)) && m[1] && m[2]) {
    const partes = m[2].split(";").map((x) => x.trim());
    const dano = partes.find((x) => x.startsWith("dano="))?.slice(5);
    const custo = partes.find((x) => x.startsWith("custo="))?.slice(6);
    const texto = partes.find((x) => x.startsWith("texto="))?.slice(6);
    const extra = partes.find((x) => x.startsWith("extra="))?.slice(6);
    return [
      `ataque ${m[1].toLowerCase()}`,
      dano ? `dano ${dano}` : "",
      extra ? `+${extra} extra` : "",
      texto ? `(${texto.toLowerCase()})` : "",
      custo && custo !== "0" ? `custa ${custo} PM` : "",
    ].filter(Boolean).join(" ");
  }
  if ((m = /^novo grimorio\s+(.+?)(?:\s*\[(.+)\])?$/i.exec(s)) && m[1]) {
    return `grimório ${m[1].toLowerCase()} para registrar e preparar magias`;
  }
  if (/^grimorio/i.test(s)) return "grimório para registrar e preparar magias";
  if ((m = /^profici[êe]ncia\s+(?:em\s+)?(.+)$/i.exec(s)) && m[1]) {
    return `proficiência com ${m[1].replace(/\s+0$/, "").toLowerCase()}`;
  }
  if ((m = /^poder\s+profici[êe]ncia\s+em\s+(.+)$/i.exec(s)) && m[1]) {
    return `proficiência com ${m[1].toLowerCase()}`;
  }
  if (s === "Poder Poder Concedido" || s === "Novo poder Poder concedido") return "recebe um poder concedido da sua divindade";
  if (s === "Poder da Tormenta") return "recebe um poder da Tormenta";
  if ((m = /^poder\s+(.+)$/i.exec(s)) && m[1]) return `recebe o poder ${m[1]}`;
  if (s === "Novo poder") return "recebe um poder geral à escolha";
  if ((m = /^nova pericia\s*(\d+)?$/i.exec(s))) {
    return `torna-se treinado em ${m[1] === "2" ? "duas perícias" : "uma perícia"} à escolha`;
  }
  if ((m = /^pericia\s+(.+?)(?:\s*\+(\d+))?$/i.exec(s)) && m[1]) {
    return m[2] ? `+${m[2]} em ${m[1]}` : `treinado em ${m[1]}`;
  }
  if ((m = /^magia extra\s+(\d+)$/i.exec(s)) && m[1]) return `aprende ${m[1]} magia${m[1] === "1" ? "" : "s"} a mais`;
  if (s === "Magia Divina") return "pode aprender magias divinas";
  if ((m = /^magia\s+(\d+)(?:º\s*c[ií]rculo.*)?$/i.exec(s)) && m[1]) return `aprende uma magia de ${m[1]}º círculo à escolha`;
  if ((m = /^magia\s+(.+)$/i.exec(s)) && m[1]) return `aprende e pode lançar ${m[1]}`;
  if ((m = /^mana\s+(nivel|nível)\s+(\d+)$/i.exec(s)) && m[2]) return `+${m[2]} PM por nível`;
  if ((m = /^mana\s+(impar|par)\s+(\d+)$/i.exec(s)) && m[1] && m[2]) {
    return `+${m[2]} PM a cada nível ${m[1] === "impar" ? "ímpar" : "par"}`;
  }
  if ((m = /^mana\s+(\d+)$/i.exec(s)) && m[1]) return `+${m[1]} PM`;
  if ((m = /^mana\s+(.+)$/i.exec(s)) && m[1]) {
    const atributo = ATRIBUTO_NOME[m[1]] ?? m[1];
    return `soma ${atributo} ao total de PM`;
  }
  if ((m = /^vida\s+(por\s+)?(nivel|nível)\s+(\d+)$/i.exec(s)) && m[3]) return `+${m[3]} PV por nível`;
  if ((m = /^vida\s+(\d+)$/i.exec(s)) && m[1]) return `+${m[1]} PV`;
  if ((m = /^vida\s+(.+)$/i.exec(s)) && m[1]) {
    const atributo = ATRIBUTO_NOME[m[1]] ?? m[1];
    return `soma ${atributo} aos PV`;
  }
  if ((m = /^carga\s+(\d+)$/i.exec(s)) && m[1]) return `limite de carga +${m[1]} espaços`;
  if ((m = /^carga\s+(.+)$/i.exec(s)) && m[1]) return `soma ${ATRIBUTO_NOME[m[1]] ?? m[1]} ao limite de carga`;
  if ((m = /^(movimento|deslocamento)\s+\+?(\d+)m?$/i.exec(s)) && m[2]) return `deslocamento +${m[2]} m`;
  if ((m = /^vis[ãa]o no escuro\s+(.+)$/i.exec(s)) && m[1]) return `visão no escuro (${m[1]})`;
  if (/^vis[ãa]o na penumbra/i.test(s)) return "visão na penumbra";
  if ((m = /^redu[çc][ãa]o de dano\s+(.+)$/i.exec(s)) && m[1]) return `redução de dano ${m[1].toLowerCase()}`;
  if ((m = /^cura\s+\+(\d+)\s*pv por dado$/i.exec(s)) && m[1]) return `curas restauram +${m[1]} PV por dado`;
  if ((m = /^defesa\s+(.+)$/i.exec(s)) && m[1] && !/^\d+$/.test(m[1].replace("+", ""))) {
    return `soma ${ATRIBUTO_NOME[m[1]] ?? m[1]} na Defesa`;
  }
  if ((m = /^dano\s+(.+)$/i.exec(s)) && m[1]) return `soma ${ATRIBUTO_NOME[m[1]] ?? m[1]} nas rolagens de dano`;
  if ((m = /^cd\s+(\d+)$/i.exec(s)) && m[1]) return `+${m[1]} na CD das suas habilidades/magias`;
  if ((m = /^resistencia\s+(\d+)$/i.exec(s)) && m[1]) return `+${m[1]} em todos os testes de resistência`;
  if ((m = /^penalidade de armadura\s+(\d+)$/i.exec(s)) && m[1]) return `penalidade de armadura reduzida em ${m[1]}`;
  // "Perícia/Defesa/Atributo N" ou "Perícia ATRIBUTO": bônus direto.
  if ((m = /^(.+?)\s+([+-]?\d+)$/.exec(s)) && m[1] && m[2]) {
    const alvo = ATRIBUTO_NOME[m[1]] ?? m[1];
    const valor = Number(m[2]);
    return `${valor >= 0 ? "+" : "–"}${Math.abs(valor)} em ${alvo}`;
  }
  if ((m = /^(.+?)\s+(FOR|DES|CON|INT|SAB|CAR)$/.exec(s)) && m[1] && m[2]) {
    return `soma ${ATRIBUTO_NOME[m[2]]} em ${m[1]}`;
  }
  return s.charAt(0).toLowerCase() + s.slice(1);
}

export function traduzirModificadores(modificadores: string[]): string {
  const unicos = [...new Set(modificadores.map(traduzirModificador).filter(Boolean))];
  if (unicos.length === 0) return "";
  const frase = unicos.join("; ");
  return frase.charAt(0).toUpperCase() + frase.slice(1) + ".";
}

const FONTE_NOME: Record<string, string> = {
  "Edição Jogo do Ano": "Livro Básico (Jogo do Ano)",
  "Herois do mundo": "Heróis de Arton",
  "Ameaças de Artons": "Ameaças de Arton",
  "Deuses do Mundo": "Deuses de Arton",
  "Deuses de Herois de Arton": "Deuses de Arton",
  "Atlas de Arton": "Atlas de Arton",
  "DB 199": "Dragão Brasil 199",
  // "Regra da casa" no arquivo mistura Livro Básico e suplementos: sem
  // afirmar uma fonte errada, a linha de fonte simplesmente não aparece.
  "Regra da casa": "",
};

function descricaoCatalogo(
  nome: string, texto: string, modificadores: string[], publicacao?: string,
): string {
  const fonte = publicacao ? (FONTE_NOME[publicacao] ?? publicacao) : "";
  const efeito = texto.trim() || resumoVariante(nome) || "";
  const registrado = traduzirModificadores(modificadores);
  return [
    efeito,
    registrado && !efeito.includes(registrado)
      ? (efeito ? `Efeito registrado: ${registrado}` : registrado)
      : "",
    fonte ? `Fonte: ${fonte}.` : "",
  ].filter(Boolean).join("\n");
}

interface ParamsNo {
  chave: string;
  nome: string;
  galho: GalhoId;
  categoria: string;
  grupoOrdem: number;
  tipo: TipoHabilidade;
  descricaoBase: string;
  modificadores?: string[];
  preRequisitosTexto: string;
  publicacao?: string;
  automatica?: boolean;
  repetivel?: boolean;
  doPersonagem: boolean;
  implicitos?: RequisitoAvaliado[];
  jaTemExtra?: boolean;
  escolha?: { titulo: string; opcoes: string[]; nEscolha: number };
  fichaIdForcado?: number;
  parentNomeForcado?: string;
  custoPMForcado?: number | null;
}

export function montarNosArvore(p: FichaArvore, dados: DadosRegras): NoHabilidade[] {
  const PODERES_CATALOGO = dados.poderes;
  const PODERES_CLASSE_CATALOGO = dados.poderesClasse;
  const CLASSES_CATALOGO = dados.classes;
  const RACAS_CATALOGO = dados.racas;
  const ORIGENS_CATALOGO = dados.origens;
  const DIVINDADES_CATALOGO = dados.divindades;
  const ctx = montarContexto(p, dados);
  const nos: NoHabilidade[] = [];
  const chaves = new Set<string>();
  const fichaPorNome = new Map<string, FichaArvore["habilidades"]>();
  for (const h of p.habilidades) {
    const lista = fichaPorNome.get(norm(h.nome)) ?? [];
    lista.push(h);
    fichaPorNome.set(norm(h.nome), lista);
  }

  const adicionar = (params: ParamsNo) => {
    if (chaves.has(params.chave) || !params.nome.trim()) return;
    chaves.add(params.chave);
    const fichaMatches = fichaPorNome.get(norm(params.nome)) ?? [];
    const fichaDesbloqueada = fichaMatches.find((h) => h.status === "desbloqueada");
    const fichaQualquer = fichaDesbloqueada ?? fichaMatches[0];
    let jaTem = Boolean(fichaDesbloqueada) || Boolean(params.jaTemExtra);
    const profMatch = /^proficiencia\s+(?:com\s+)?(.+)$/.exec(norm(params.nome));
    const classeOk = !(params.implicitos ?? []).some(
      (r) => r.rotulo.startsWith("Classe ") && !r.cumprido);
    if (!jaTem && classeOk && profMatch?.[1] && ctx.proficiencias.has(profMatch[1])) jaTem = true;

    const parse = parsePreRequisitos(ctx, params.preRequisitosTexto);
    const requisitos: RequisitoAvaliado[] = [];
    const vistos = new Set<string>();
    for (const r of [...(params.implicitos ?? []), ...parse.requisitos]) {
      if (vistos.has(r.rotulo)) continue;
      vistos.add(r.rotulo);
      requisitos.push(r);
    }

    if (params.escolha) {
      const escolhidas = params.escolha.opcoes.filter((o) => ctx.temPoder(o));
      const euEscolhido = ctx.temPoder(params.nome);
      if (euEscolhido) jaTem = true;
      if (euEscolhido) {
        requisitos.push(req(`Escolha: ${params.escolha.titulo}`, `escolha registrada: ${params.nome}`, true));
      } else if (escolhidas.length >= params.escolha.nEscolha) {
        requisitos.push(req(`Escolha: ${params.escolha.titulo}`,
          `você escolheu ${escolhidas.join(", ")}`, false));
      } else {
        requisitos.push(req(`Escolha: ${params.escolha.titulo}`,
          `escolha livre entre ${params.escolha.opcoes.length} opções`, true));
      }
    }

    const todosCumpridos = requisitos.every((r) => r.cumprido);
    const status: StatusNo = jaTem ? "desbloqueada" : todosCumpridos ? "disponivel" : "bloqueada";
    const descricaoFicha = fichaQualquer?.descricao ?? "";
    const resumo = resumoVariante(params.nome);
    if (resumo && !params.descricaoBase.includes(resumo)) {
      params = { ...params, descricaoBase: [resumo, params.descricaoBase].filter(Boolean).join("\n") };
    }
    const descricao = [params.descricaoBase, descricaoFicha && !params.descricaoBase.includes(descricaoFicha) ? descricaoFicha : ""]
      .filter(Boolean).join("\n")
      || resumoVariante(params.nome)
      || `Resumo ainda não cadastrado neste painel${params.publicacao ? ` — descrição completa na fonte: ${params.publicacao}` : ""}. Requisitos e custo estão abaixo; o mestre confirma o efeito na história.`;
    const nivelReq = requisitos
      .map((r) => /^Nível (\d+)$/.exec(r.rotulo)?.[1])
      .find((v) => v !== undefined);

    nos.push({
      chave: params.chave,
      nome: params.nome,
      galho: params.galho,
      categoria: params.categoria,
      grupoOrdem: params.grupoOrdem,
      tipo: params.tipo,
      natureza: classificarNatureza(params.nome, params.descricaoBase, params.modificadores ?? []),
      status,
      podeDesbloquear: status === "disponivel"
        || (status === "desbloqueada" && Boolean(params.repetivel) && todosCumpridos),
      requisitos,
      descricao,
      custoPM: params.custoPMForcado !== undefined
        ? params.custoPMForcado
        : fichaQualquer?.custoPM ?? custoPMDoTexto(params.descricaoBase),
      preRequisitosTexto: params.preRequisitosTexto,
      publicacao: params.publicacao ?? "",
      automatica: Boolean(params.automatica),
      repetivel: Boolean(params.repetivel),
      doPersonagem: params.doPersonagem,
      fichaId: params.fichaIdForcado ?? fichaQualquer?.id,
      parentNome: params.parentNomeForcado ?? parse.poderNomes[0],
      nivelRequisito: nivelReq ? Number(nivelReq) : null,
    });
  };

  // Galho verde: todos os poderes gerais (combate, destino, magia, Tormenta).
  const ordemGerais: Record<string, number> = {
    "Poderes de Combate": 10, "Poderes de Destino": 20,
    "Poderes de Magia": 30, "Poderes da Tormenta": 40,
  };
  for (const poder of PODERES_CATALOGO) {
    const ordem = ordemGerais[poder.tipo];
    if (ordem === undefined) continue;
    adicionar({
      chave: `geral:${poder.tipo}:${norm(poder.nome)}`,
      nome: poder.nome, galho: "gerais", categoria: poder.tipo, grupoOrdem: ordem,
      tipo: "geral", descricaoBase: descricaoCatalogo(poder.nome, poder.texto, poder.modificadores, poder.publicacao),
      modificadores: poder.modificadores, preRequisitosTexto: poder.preRequisitos,
      publicacao: poder.publicacao, repetivel: !poder.unico, doPersonagem: true,
      implicitos: poder.tipo === "Poderes de Magia" && !/c[ií]rculo|magias/i.test(poder.preRequisitos)
        ? [req("Lançar magias",
            ctx.circuloMax > 0 ? `você lança magias de até ${ctx.circuloMax}º círculo` : "você não lança magias",
            ctx.circuloMax >= 1)]
        : undefined,
    });
  }
  // Poderes gerais do Livro Básico que não estão no arquivo de dados
  // (ex.: Estilo de Arma Longa) entram a partir da lista do livro.
  const nomesCatalogo = new Set(PODERES_CATALOGO.map((x) => norm(x.nome)));
  for (const poder of dados.poderesGerais) {
    if (nomesCatalogo.has(norm(poder.nome))) continue;
    const ordem = ordemGerais[poder.grupo];
    if (ordem === undefined) continue;
    adicionar({
      chave: `geral-livro:${poder.grupo}:${norm(poder.nome)}`,
      nome: poder.nome, galho: "gerais", categoria: poder.grupo, grupoOrdem: ordem,
      tipo: poder.grupo === "Poderes Concedidos" ? "devocao" : "geral",
      descricaoBase: descricaoCatalogo(poder.nome, "", [], "Livro Básico"),
      preRequisitosTexto: poder.preRequisitos === "—" ? "" : poder.preRequisitos,
      publicacao: "Livro Básico", doPersonagem: true,
    });
  }

  // Galho amarelo: habilidades por nível e poderes de TODAS as classes
  // (a do personagem primeiro e como "do personagem"; as outras entram no
  // filtro "mostrar todas", bloqueadas pelo requisito de classe).
  const classesOrdenadas = [...CLASSES_CATALOGO].sort((a, b) =>
    (classeConfere(p.classe, a.nome) ? 0 : 1) - (classeConfere(p.classe, b.nome) ? 0 : 1));
  classesOrdenadas.forEach((classe, idx) => {
    const dele = classeConfere(p.classe, classe.nome);
    const baseOrdem = dele ? 10 : 100 + idx * 10;
    for (const hab of classe.listaHabilidades) {
      if (hab.poderes.length === 0) continue; // escolha de perícia, não de poder
      for (const poder of hab.poderes) {
        adicionar({
          chave: `classe-hab:${classe.nome}:${hab.nivel}:${norm(poder.nome)}`,
          nome: poder.nome, galho: "classe",
          categoria: `Habilidades de ${classe.nome} por nível`, grupoOrdem: baseOrdem,
          tipo: "classe",
          descricaoBase: descricaoCatalogo(poder.nome, poder.texto, poder.modificadores),
          modificadores: poder.modificadores,
          preRequisitosTexto: "",
          automatica: !hab.escolha,
          doPersonagem: dele,
          implicitos: [reqClasse(ctx, classe.nome), reqNivel(ctx, hab.nivel)],
          jaTemExtra: dele && !hab.escolha && hab.nivel <= p.nivel,
          escolha: hab.escolha
            ? { titulo: hab.titulo || `Escolha de ${classe.nome}`, opcoes: hab.poderes.map((x) => x.nome), nEscolha: hab.nEscolha }
            : undefined,
        });
      }
    }
    for (const poder of classe.poderesDeClasse) {
      adicionar({
        chave: `classe-poder:${classe.nome}:${norm(poder.nome)}`,
        nome: poder.nome, galho: "classe",
        categoria: `Poderes de ${classe.nome}`, grupoOrdem: baseOrdem + 1,
        tipo: "classe",
        descricaoBase: descricaoCatalogo(poder.nome, poder.texto, poder.modificadores, poder.publicacao),
        modificadores: poder.modificadores, preRequisitosTexto: poder.preRequisitos,
        publicacao: poder.publicacao, repetivel: !poder.unico, doPersonagem: dele,
        implicitos: [reqClasse(ctx, classe.nome)],
      });
    }
  });

  // Galho vermelho: raça, origem e devoção (dele primeiro; o resto no
  // "mostrar todas", bloqueado pelo requisito que falta).
  const racasOrdenadas = [...RACAS_CATALOGO].sort((a, b) =>
    (ctx.raca && a.nome === ctx.raca.nome ? 0 : 1) - (ctx.raca && b.nome === ctx.raca.nome ? 0 : 1));
  racasOrdenadas.forEach((raca, idx) => {
    const dele = Boolean(ctx.raca && raca.nome === ctx.raca.nome);
    for (const hab of raca.habilidades) {
      for (const poder of hab.poderes) {
        adicionar({
          chave: `raca-hab:${raca.nome}:${norm(poder.nome)}`,
          nome: poder.nome, galho: "origens",
          categoria: `Habilidades de ${raca.nome}${raca.alias ? ` (${raca.alias})` : ""}`,
          grupoOrdem: dele ? 10 : 200 + idx * 2,
          tipo: "raca",
          descricaoBase: descricaoCatalogo(poder.nome, poder.texto, poder.modificadores, raca.publicacao),
          modificadores: poder.modificadores, preRequisitosTexto: "",
          publicacao: raca.publicacao, automatica: !hab.escolha, doPersonagem: dele,
          implicitos: [reqRaca(ctx, [raca.nome])],
          jaTemExtra: dele && !hab.escolha,
          escolha: hab.escolha
            ? { titulo: hab.titulo || `Escolha de ${raca.nome}`, opcoes: hab.poderes.map((x) => x.nome), nEscolha: hab.nEscolha }
            : undefined,
        });
      }
    }
  });

  for (const poder of PODERES_CATALOGO) {
    if (!["Poderes de Raça", "Poderes de Duende", "Poderes de Mashin", "Poderes de Meio-Dragão"].includes(poder.tipo)) continue;
    const racasReq = poder.preRequisitos.split(/[,;]/)
      .map((s) => s.trim())
      .filter((s) => /^raça\s+/i.test(s) || norm(s) === "mashin")
      .map((s) => s.replace(/^raça\s+/i, ""));
    const dele = racasReq.length === 0 || racasReq.some((r) => racaConfere(ctx, r));
    adicionar({
      chave: `raca-poder:${poder.tipo}:${norm(poder.nome)}`,
      nome: poder.nome, galho: "origens",
      categoria: dele ? "Poderes de raça" : `Poderes de raça — ${racasReq[0] ?? poder.tipo.replace("Poderes de ", "")}`,
      grupoOrdem: dele ? 20 : 260,
      tipo: "raca",
      descricaoBase: descricaoCatalogo(poder.nome, poder.texto, poder.modificadores, poder.publicacao),
      modificadores: poder.modificadores, preRequisitosTexto: poder.preRequisitos,
      publicacao: poder.publicacao, repetivel: !poder.unico, doPersonagem: dele,
    });
  }

  const origensOrdenadas = [...ORIGENS_CATALOGO].sort((a, b) =>
    (a.nome === p.origem ? 0 : 1) - (b.nome === p.origem ? 0 : 1));
  origensOrdenadas.forEach((origem, idx) => {
    const dele = origem.nome === p.origem;
    const beneficios = [
      ...origem.poderes.map((nome) => ({ nome, unico: false })),
      ...(origem.poderUnico ? [{ nome: origem.poderUnico, unico: true }] : []),
    ];
    for (const beneficio of beneficios) {
      const catalogo = PODERES_CATALOGO.find((x) => x.nome === beneficio.nome)
        ?? PODERES_CLASSE_CATALOGO.find((x) => x.nome === beneficio.nome);
      adicionar({
        chave: `origem:${origem.nome}:${norm(beneficio.nome)}`,
        nome: beneficio.nome, galho: "origens",
        categoria: `Origem: ${origem.nome}`,
        grupoOrdem: dele ? 30 : 400 + idx,
        tipo: "origem",
        descricaoBase: [
          catalogo ? descricaoCatalogo(beneficio.nome, catalogo.texto, catalogo.modificadores, catalogo.publicacao) : "",
          beneficio.unico && origem.poderUnicoModificadores.length && !catalogo
            ? traduzirModificadores(origem.poderUnicoModificadores)
            : "",
          beneficio.unico ? `Poder único da origem ${origem.nome}.` : `Benefício da origem ${origem.nome}.`,
        ].filter(Boolean).join("\n"),
        modificadores: beneficio.unico ? origem.poderUnicoModificadores : catalogo?.modificadores ?? [],
        // Benefício de origem é concedido pela origem: o requisito é a origem.
        preRequisitosTexto: "",
        publicacao: origem.publicacao, repetivel: catalogo ? !catalogo.unico : false,
        doPersonagem: dele,
        implicitos: [reqOrigem(ctx, origem.nome)],
      });
    }
  });

  const deusesOrdenados = [...DIVINDADES_CATALOGO].sort((a, b) =>
    (ctx.deus && a.nome === ctx.deus.nome ? 0 : 1) - (ctx.deus && b.nome === ctx.deus.nome ? 0 : 1));
  const concedidosAdicionados = new Set<string>();
  deusesOrdenados.forEach((deus, idx) => {
    const dele = Boolean(ctx.deus && deus.nome === ctx.deus.nome);
    for (const nomePoder of deus.poderesConcedidos) {
      const poder = PODERES_CATALOGO.find((x) => x.nome === nomePoder && x.tipo === "Poderes Concedidos")
        ?? PODERES_CATALOGO.find((x) => x.nome === nomePoder);
      concedidosAdicionados.add(norm(nomePoder));
      adicionar({
        chave: `devocao:${deus.nome}:${norm(nomePoder)}`,
        nome: nomePoder, galho: "origens",
        categoria: `Poderes concedidos de ${deus.nome}`,
        grupoOrdem: dele ? 40 : 600 + idx,
        tipo: "devocao",
        descricaoBase: poder ? descricaoCatalogo(poder.nome, poder.texto, poder.modificadores, poder.publicacao) : "",
        modificadores: poder?.modificadores ?? [],
        preRequisitosTexto: poder?.preRequisitos ?? `devoto de ${deus.nome}`,
        publicacao: poder?.publicacao ?? "", repetivel: poder ? !poder.unico : false,
        doPersonagem: dele,
      });
    }
  });
  // Poderes concedidos que não estão na lista de nenhuma divindade do arquivo.
  for (const poder of PODERES_CATALOGO) {
    if (poder.tipo !== "Poderes Concedidos" || concedidosAdicionados.has(norm(poder.nome))) continue;
    const dele = parsePreRequisitos(ctx, poder.preRequisitos).requisitos.every((r) => r.cumprido)
      && /devoto/i.test(poder.preRequisitos);
    adicionar({
      chave: `devocao-avulso:${norm(poder.nome)}`,
      nome: poder.nome, galho: "origens", categoria: "Poderes concedidos",
      grupoOrdem: dele ? 41 : 650, tipo: "devocao",
      descricaoBase: descricaoCatalogo(poder.nome, poder.texto, poder.modificadores, poder.publicacao),
      modificadores: poder.modificadores, preRequisitosTexto: poder.preRequisitos,
      publicacao: poder.publicacao, repetivel: !poder.unico, doPersonagem: dele,
    });
  }

  // Habilidades registradas na ficha que não estão no catálogo (criadas pelo
  // mestre): entram na árvore e obedecem aos pré-requisitos escritos nelas.
  const nomesNos = new Set(nos.map((n) => norm(n.nome)));
  const galhoPorTipo: Record<TipoHabilidade, GalhoId> = {
    classe: "classe", geral: "gerais", raca: "origens",
    origem: "origens", devocao: "origens", outro: "gerais",
  };
  for (const h of p.habilidades) {
    if (nomesNos.has(norm(h.nome))) continue;
    const pai = h.parentId != null ? p.habilidades.find((x) => x.id === h.parentId) : undefined;
    adicionar({
      chave: `ficha:${h.id}`,
      nome: h.nome, galho: galhoPorTipo[h.tipo], categoria: "Registradas na ficha",
      grupoOrdem: 1, tipo: h.tipo, descricaoBase: h.descricao,
      preRequisitosTexto: h.preRequisitos, doPersonagem: true,
      jaTemExtra: h.status === "desbloqueada",
      fichaIdForcado: h.id, parentNomeForcado: pai?.nome,
      custoPMForcado: h.custoPM,
    });
  }

  return nos;
}
