// Ataques e efeitos em ÁREA (Livro Básico, Alvos & Áreas, págs.
// 224–225): esfera/cilindro surgem num ponto dentro do alcance e se
// estendem pelo raio; cone/linha surgem adjacentes a quem usa e vão
// na direção escolhida; quadrado/cubo afeta as casas escolhidas.
// Quem estiver na área é atingido — inclusive aliados e o próprio
// usuário (cone/linha de alcance pessoal nascem adjacentes e poupam
// quem usa) — e barreira sólida (parede) interrompe a área.
//
// A área vem, nesta ordem:
//  1. declarada pelo mestre em `area: {...}` da arma/habilidade/item;
//  2. reconhecida pela DESCRIÇÃO ("esfera com 6m de raio", "cone de
//     6m", "linha de 30m", "quadrado de 9m de lado", "raio de 2
//     quadros", com resistência/CD/"reduz à metade" escritos);
//  3. reconhecida pelo NOME conhecido (Bola de Fogo, Relâmpago,
//     Explosão de Chamas, Sopro da Salvação, bomba/granada...).
// Tamanho sempre em QUADROS (1 quadro = 1,5 m).

import { cdDoTexto, resistenciaDoTexto, semAcento, type ResistenciaVinculo } from "./vinculos";

export type FormaArea = "esfera" | "cone" | "linha" | "quadrado" | "cilindro";
export type AlvosArea = "todos" | "inimigos" | "aliados";

export interface AreaEfetiva {
  forma: FormaArea;
  /** Quadros: raio (esfera/cilindro), comprimento (cone/linha), lado (quadrado). */
  tamanho: number;
  resistencia: ResistenciaVinculo;
  /** CD da resistência; null = padrão da fonte. */
  cd: number | null;
  /** Quem passa na resistência sofre metade do dano (false = anula). */
  metade: boolean;
  alvos: AlvosArea;
  origem: "declarado" | "descricao" | "nome";
}

/** Área como vem gravada no estado (schema do servidor). */
export interface AreaDeclarada {
  forma: FormaArea;
  tamanho: number;
  resistencia: ResistenciaVinculo;
  cd: number | null;
  metade: boolean;
  alvos: AlvosArea;
}

export interface FonteComArea {
  nome: string;
  descricao?: string;
  area?: AreaDeclarada | null;
  /** efeito da habilidade/item, para área de cura/buff poupar inimigos. */
  efeito?: string;
}

export const FORMA_AREA_NOMES: Record<FormaArea, string> = {
  esfera: "esfera",
  cone: "cone",
  linha: "linha",
  quadrado: "quadrado",
  cilindro: "cilindro",
};

const RESISTENCIA_NOMES: Record<ResistenciaVinculo, string> = {
  nenhuma: "",
  fort: "Fortitude",
  ref: "Reflexos",
  von: "Vontade",
};

/** Metros do livro → quadros do campo (1 quadro = 1,5 m). */
const metrosParaQuadros = (m: number) => Math.max(1, Math.round(m / 1.5));

function numero(texto: string): number {
  return Number(texto.replace(",", "."));
}

/** Área escrita na descrição, se houver. */
function areaDaDescricao(descricao: string): AreaEfetiva | null {
  const t = semAcento(descricao);
  const resistencia = resistenciaDoTexto(descricao) ?? "ref";
  const cd = cdDoTexto(descricao);
  const metade = !/anula/.test(t);
  const alvos: AlvosArea = /apenas (os )?aliados|somente aliados|so aliados/.test(t)
    ? "aliados"
    : "todos";
  const montar = (forma: FormaArea, tamanho: number): AreaEfetiva => ({
    forma, tamanho, resistencia, cd, metade, alvos, origem: "descricao",
  });
  let m = t.match(/(esfera|cilindro)[^.]{0,30}?(\d+(?:[.,]\d+)?)\s*m(?:etros)?\s+de raio/);
  if (m?.[1] && m[2]) return montar(m[1] as FormaArea, metrosParaQuadros(numero(m[2])));
  m = t.match(/(esfera|cilindro|cone|linha|quadrado|cubo)[^.]{0,30}?(\d+)\s*quadros/);
  if (m?.[1] && m[2])
    return montar((m[1] === "cubo" ? "quadrado" : m[1]) as FormaArea, Number(m[2]));
  m = t.match(/cone de (\d+(?:[.,]\d+)?)\s*m\b/);
  if (m?.[1]) return montar("cone", metrosParaQuadros(numero(m[1])));
  m = t.match(/linha de (\d+(?:[.,]\d+)?)\s*m\b/);
  if (m?.[1]) return montar("linha", metrosParaQuadros(numero(m[1])));
  m = t.match(/(?:quadrado|cubo)(?: com| de) (\d+(?:[.,]\d+)?)\s*m\b/);
  if (m?.[1]) return montar("quadrado", metrosParaQuadros(numero(m[1])));
  m = t.match(/raio de (\d+) quadros/);
  if (m?.[1]) return montar("esfera", Number(m[1]));
  m = t.match(/raio de (\d+(?:[.,]\d+)?)\s*m\b/);
  if (m?.[1]) return montar("esfera", metrosParaQuadros(numero(m[1])));
  m = t.match(/area de (\d+(?:[.,]\d+)?)\s*m\b/);
  if (m?.[1]) return montar("esfera", metrosParaQuadros(numero(m[1])));
  return null;
}

/** Magias/itens de área conhecidos pelo nome (Livro Básico). */
const AREAS_CONHECIDAS: [RegExp, Omit<AreaEfetiva, "origem">][] = [
  // Bola de Fogo: esfera com 6m de raio, Reflexos reduz à metade.
  [/bola de fogo/, { forma: "esfera", tamanho: 4, resistencia: "ref", cd: null, metade: true, alvos: "todos" }],
  // Relâmpago: linha de 30m, Reflexos reduz à metade (não é Golpe Relâmpago).
  [/^relampago\b/, { forma: "linha", tamanho: 20, resistencia: "ref", cd: null, metade: true, alvos: "todos" }],
  // Explosão de Chamas: cone de fogo.
  [/explosao de chamas/, { forma: "cone", tamanho: 4, resistencia: "ref", cd: null, metade: true, alvos: "todos" }],
  // Sopro da Salvação: cone de 9m que cura só aliados.
  [/sopro da salvacao/, { forma: "cone", tamanho: 6, resistencia: "nenhuma", cd: null, metade: false, alvos: "aliados" }],
  // Desespero Esmagador: cone de 6m, Vontade parcial.
  [/desespero esmagador/, { forma: "cone", tamanho: 4, resistencia: "von", cd: null, metade: false, alvos: "todos" }],
  // Talho Invisível: cone de 9m, Fortitude parcial.
  [/talho invisivel/, { forma: "cone", tamanho: 6, resistencia: "fort", cd: null, metade: true, alvos: "todos" }],
  // Leque Cromático: cone que ofusca/atordoa.
  [/leque cromatico/, { forma: "cone", tamanho: 4, resistencia: "ref", cd: null, metade: false, alvos: "todos" }],
  // Sopro de criatura (dragão e afins): cone de 6m.
  [/\bsopro\b/, { forma: "cone", tamanho: 4, resistencia: "ref", cd: null, metade: true, alvos: "todos" }],
  // Bomba/granada: criaturas a até 3m do ponto, Reflexos reduz à metade.
  [/\b(bomba|granada)\b/, { forma: "esfera", tamanho: 2, resistencia: "ref", cd: null, metade: true, alvos: "todos" }],
];

/**
 * Área efetiva de uma arma/habilidade/item, ou null se ela atinge um
 * alvo só. Controlar Plantas tem fluxo próprio no campo e não entra.
 */
export function areaDaFonte(fonte: FonteComArea): AreaEfetiva | null {
  if (fonte.area) return { ...fonte.area, origem: "declarado" };
  const nome = semAcento(fonte.nome);
  if (/controlar plantas/.test(nome)) return null;
  const daDescricao = fonte.descricao ? areaDaDescricao(fonte.descricao) : null;
  if (daDescricao) return ajustarAlvos(daDescricao, fonte);
  for (const [padrao, area] of AREAS_CONHECIDAS) {
    if (padrao.test(nome)) return ajustarAlvos({ ...area, origem: "nome" }, fonte);
  }
  return null;
}

/** Área de cura/buff sem alvos declarados poupa os inimigos. */
function ajustarAlvos(area: AreaEfetiva, fonte: FonteComArea): AreaEfetiva {
  if (area.alvos === "todos" && (fonte.efeito === "cura" || fonte.efeito === "buff"))
    return { ...area, alvos: "aliados", resistencia: "nenhuma", metade: false };
  return area;
}

/** CD efetiva: declarada, senão o padrão da fonte (habilidade.cd ou 10+Des). */
export function cdDaArea(area: AreaEfetiva, padrao: number): number {
  return area.cd ?? padrao;
}

/** Texto curto da área para menu/prévia/ficha. */
export function textoArea(area: AreaEfetiva, cdPadrao?: number): string {
  const metros = (area.tamanho * 1.5).toLocaleString("pt-BR");
  const medida =
    area.forma === "esfera" || area.forma === "cilindro"
      ? `raio ${area.tamanho} quadros (${metros} m)`
      : area.forma === "quadrado"
        ? `lado ${area.tamanho} quadros (${metros} m)`
        : `${area.tamanho} quadros (${metros} m)`;
  const resistencia =
    area.resistencia === "nenhuma"
      ? "sem resistência"
      : `${RESISTENCIA_NOMES[area.resistencia]}${cdPadrao !== undefined ? ` CD ${cdDaArea(area, cdPadrao)}` : area.cd ? ` CD ${area.cd}` : ""}${area.metade ? " reduz à metade" : " anula"}`;
  const alvos =
    area.alvos === "aliados" ? " · só aliados" : area.alvos === "inimigos" ? " · só inimigos" : "";
  return `💥 Área: ${FORMA_AREA_NOMES[area.forma]} de ${medida} · ${resistencia}${alvos}`;
}

/** Cone/linha nascem adjacentes a quem usa: mira é direção, não centro. */
export const areaDirecional = (area: AreaEfetiva) =>
  area.forma === "cone" || area.forma === "linha";

export interface Casa {
  x: number;
  y: number;
}

/**
 * Casas da área. `origem` é o centro escolhido (esfera/cilindro/
 * quadrado) ou a casa para onde cone/linha apontam (a partir de
 * `usuario`, centro da pegada de quem usa). Parede fica fora e
 * interrompe: casa sem linha de efeito a partir do ponto de origem
 * (centro da esfera, ou quem usa no cone/linha) não entra.
 */
export function casasDaArea(
  area: AreaEfetiva,
  origem: Casa,
  usuario: Casa,
  grade: { largura: number; altura: number },
  bloqueia: (x: number, y: number) => boolean,
  temLinhaDeEfeito: (ax: number, ay: number, bx: number, by: number) => boolean,
): Set<string> {
  const casas = new Set<string>();
  const dentro = (x: number, y: number) =>
    x >= 0 && y >= 0 && x < grade.largura && y < grade.altura;
  const adicionar = (x: number, y: number, deX: number, deY: number) => {
    if (!dentro(x, y) || bloqueia(x, y)) return;
    if (!temLinhaDeEfeito(deX, deY, x, y)) return;
    casas.add(`${x},${y}`);
  };
  const n = area.tamanho;
  if (area.forma === "esfera" || area.forma === "cilindro") {
    // Origem na interseção de quatro quadrados, estendendo-se pelo
    // raio: entra a casa cujo centro está dentro do raio (+ meia casa
    // de tolerância do modelo do livro).
    const limite = (n + 0.5) * (n + 0.5);
    for (let y = origem.y - n; y <= origem.y + n; y++) {
      for (let x = origem.x - n; x <= origem.x + n; x++) {
        const dx = x - origem.x;
        const dy = y - origem.y;
        if (dx * dx + dy * dy <= limite) adicionar(x, y, origem.x, origem.y);
      }
    }
  } else if (area.forma === "quadrado") {
    const antes = Math.floor((n - 1) / 2);
    for (let y = origem.y - antes; y < origem.y - antes + n; y++) {
      for (let x = origem.x - antes; x < origem.x - antes + n; x++) {
        adicionar(x, y, origem.x, origem.y);
      }
    }
  } else {
    // Cone/linha: direção quantizada em 8 sentidos a partir de quem
    // usa; surge adjacente e se afasta. Linha tem 1,5 m de largura;
    // cone fica mais largo com a distância (largura = distância).
    const dx = origem.x - usuario.x;
    const dy = origem.y - usuario.y;
    if (dx === 0 && dy === 0) return casas;
    const angulo = Math.atan2(dy, dx);
    const passo = Math.round(angulo / (Math.PI / 4)) * (Math.PI / 4);
    const ux = Math.cos(passo);
    const uy = Math.sin(passo);
    const alcance = n + 1;
    for (let y = Math.floor(usuario.y) - alcance; y <= Math.ceil(usuario.y) + alcance; y++) {
      for (let x = Math.floor(usuario.x) - alcance; x <= Math.ceil(usuario.x) + alcance; x++) {
        const vx = x - usuario.x;
        const vy = y - usuario.y;
        const projecao = vx * ux + vy * uy;
        const perpendicular = Math.abs(-vx * uy + vy * ux);
        if (projecao < 0.5 || projecao > n + 0.5) continue;
        const larguraMax =
          area.forma === "linha" ? 0.5 : (projecao - 1) / 2 + 0.5;
        if (perpendicular > larguraMax) continue;
        adicionar(x, y, Math.round(usuario.x), Math.round(usuario.y));
      }
    }
  }
  return casas;
}
