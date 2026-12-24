// Regras do campo de batalha, reaproveitando a semântica do HTML original:
// grade de quadros (1 quadro = 1,5 m), movimento em 4 direções, distância
// de Chebyshev para alcance, parede bloqueia visão, cobertura +4 na Defesa,
// terreno mais alto +1 no ataque e +2 no dano, terreno difícil custa 2.

import type { api, ApiResponse } from "./api";
import {
  danosRecorrentes,
  definicaoEfeito,
  expirarEfeitosRodada,
  modificadoresEfeitos,
  movimentoComEfeitos,
  temEfeito,
  LIMITE_EFEITOS,
} from "./efeitos";

export type Estado = NonNullable<ApiResponse<typeof api, "batalhaEstado">["estado"]>;
export type Combatente = Estado["combatentes"][number];
export type Arma = Combatente["armas"][number];

/**
 * Arte enviada pelo mestre como arquivo chega à ação como base64 PURO
 * (sem o prefixo `data:image/...;base64,`): usado direto como `src`/
 * background, o navegador trata o texto como endereço relativo e a
 * imagem quebra (erro já visto com sprites/retratos/cut-ins enviados
 * como arquivo). URL, data URL e caminho passam direto; base64 reconhecido
 * pela assinatura do formato ganha o prefixo certo. O servidor faz a
 * mesma normalização ao ler/gravar; aqui é a defesa na renderização.
 */
export function normalizarArteImagem(valor: string): string {
  const v = valor.trim();
  if (!v || /^(data:|blob:|https?:|\/|\.\/|\.\.\/)/i.test(v)) return v;
  const compacto = v.replace(/\s+/g, "");
  if (compacto.length < 100 || !/^[A-Za-z0-9+/]+={0,2}$/.test(compacto)) return v;
  const mime = compacto.startsWith("UklGR")
    ? "image/webp"
    : compacto.startsWith("iVBOR")
      ? "image/png"
      : compacto.startsWith("/9j/")
        ? "image/jpeg"
        : compacto.startsWith("R0lGOD")
          ? "image/gif"
          : compacto.startsWith("Qk")
            ? "image/bmp"
            : compacto.slice(4, 18).includes("ZnR5cGF2aWY")
              ? "image/avif"
              : compacto.startsWith("PHN2Zy") || compacto.startsWith("PD94bW")
                ? "image/svg+xml"
                : null;
  return mime ? `data:${mime};base64,${compacto}` : v;
}

export const CELULA = 44;

export const chave = (x: number, y: number) => `${x},${y}`;
export const dist = (ax: number, ay: number, bx: number, by: number) =>
  Math.max(Math.abs(ax - bx), Math.abs(ay - by));

export function posicaoTexto(x: number, y: number): string {
  let col = "";
  let n = x;
  do {
    col = String.fromCharCode(65 + (n % 26)) + col;
    n = Math.floor(n / 26) - 1;
  } while (n >= 0);
  return `${col}${y + 1}`;
}

export interface Terreno {
  paredes: Set<string>;
  cobertura: Set<string>;
  dificil: Set<string>;
  perigo: Set<string>;
  agua: Set<string>;
  objetos: Set<string>;
  elevacao: Map<string, number>;
  rotuloParede: Map<string, string>;
  rotuloCelula: Map<string, string>;
}

export function terreno(estado: Estado): Terreno {
  const rotuloCelula = new Map<string, string>();
  for (const lista of [
    estado.mapa.paredes, estado.mapa.cobertura, estado.mapa.dificil,
    estado.mapa.perigo, estado.mapa.agua, estado.mapa.objetos, estado.mapa.elevacao,
    // Terrenos livres rotulados (caminho, estrada, tapete, passarela,
    // ponte, margem...): sem eles o autotile não sabia onde o rio e a
    // estrada passam e desenhava quadrados soltos.
    estado.mapa.terrenos ?? [],
  ]) {
    for (const c of lista) if (c.rotulo) rotuloCelula.set(chave(c.x, c.y), c.rotulo);
  }
  return {
    paredes: new Set(estado.mapa.paredes.map((c) => chave(c.x, c.y))),
    cobertura: new Set(estado.mapa.cobertura.map((c) => chave(c.x, c.y))),
    dificil: new Set(estado.mapa.dificil.map((c) => chave(c.x, c.y))),
    perigo: new Set(estado.mapa.perigo.map((c) => chave(c.x, c.y))),
    agua: new Set(estado.mapa.agua.map((c) => chave(c.x, c.y))),
    objetos: new Set(estado.mapa.objetos.map((c) => chave(c.x, c.y))),
    elevacao: new Map(estado.mapa.elevacao.map((c) => [chave(c.x, c.y), c.nivel])),
    rotuloParede: new Map(
      estado.mapa.paredes.filter((c) => c.rotulo).map((c) => [chave(c.x, c.y), c.rotulo as string]),
    ),
    rotuloCelula,
  };
}

/** Lados que o mestre controla (trava): tudo menos o personagem principal. */
export const ehDoMestre = (c: Combatente) => c.lado !== "heroi";
/** Oponentes de um combatente: inimigo caça herói/aliado; herói/aliado caçam inimigo. */
export function oponentes(estado: Estado, c: Combatente): Combatente[] {
  return estado.combatentes.filter(
    (o) => o.pv > 0 && (c.lado === "inimigo" ? o.lado === "heroi" || o.lado === "aliado" : o.lado === "inimigo"),
  );
}

/** Quem ocupa a casa: de pé ou caído inconsciente (sangrando/estabilizado).
 *  Morto e inimigo fora de combate não bloqueiam a casa. */
export const ocupante = (estado: Estado, x: number, y: number) =>
  estado.combatentes.find(
    (c) =>
      (c.pv > 0 || c.vital === "sangrando" || c.vital === "estabilizado") &&
      c.x === x && c.y === y,
  );

export const atual = (estado: Estado): Combatente | undefined =>
  estado.combatentes.find((c) => c.id === estado.ordem[estado.turnoIndice]);

export const armaDe = (c: Combatente): Arma => c.armas[Math.min(c.armaAtual, c.armas.length - 1)] as Arma;

// ---------------------------------------------------------------------------
// Direção travada do sprite (SÓ 4 sentidos: norte, sul, leste, oeste):
// cada participante guarda para onde está olhando no estado salvo, e ela
// SÓ muda quando ele age de verdade — andando (direção de cada passo,
// travando na do último passo), atacando/habilidade (virado para o
// alvo), curando/ajudando (virado para quem recebe), interagindo
// (virado para o objeto/casa da interação), sendo atacado (virado para
// o atacante) ou Esperar (posição escolhida nas 4 setas). Selecionar/
// tocar casa, alvo ou aliado para inspecionar ou mirar NÃO vira o
// sprite. Depois de virar, trava: idle, fim de animação, fim de turno,
// rodada nova e reabrir nunca voltam ao estado zero/inicial. Diagonal
// nunca existe: vale o eixo dominante (empate = horizontal). O desenho
// é só transform GPU determinístico no token (sprites.tsx).
export type Direcao4 = "norte" | "sul" | "leste" | "oeste";

export const DIRECAO_ROTULO: Record<Direcao4, string> = {
  norte: "norte", sul: "sul", leste: "leste", oeste: "oeste",
};

/** Migra direção salva antiga (diagonal dos 8 sentidos) para o cardinal:
 *  nordeste/sudeste → leste, noroeste/sudoeste → oeste (preserva o lado
 *  para onde o sprite estava espelhado). Cardinal passa direto. */
export function normalizarDirecao(d: string | null | undefined): Direcao4 | null {
  switch (d) {
    case "norte": case "sul": case "leste": case "oeste": return d;
    case "nordeste": case "sudeste": return "leste";
    case "noroeste": case "sudoeste": return "oeste";
    default: return null;
  }
}

/** Direção cardinal de uma casa para outra, pelo eixo dominante;
 *  mesma casa = null. Diagonal exata vira para o lado horizontal. */
export function direcaoPara(
  de: { x: number; y: number },
  para: { x: number; y: number },
): Direcao4 | null {
  const dx = para.x - de.x;
  const dy = para.y - de.y;
  if (dx === 0 && dy === 0) return null;
  if (Math.abs(dx) >= Math.abs(dy)) return dx > 0 ? "leste" : "oeste";
  return dy > 0 ? "sul" : "norte";
}

/** Direção atual: a salva no estado (diagonal antiga migra na leitura);
 *  sem ela, herói/aliado olha p/ leste e inimigo p/ oeste. */
export const direcaoAtual = (c: Combatente): Direcao4 =>
  normalizarDirecao(c.direcao) ?? (c.lado === "inimigo" ? "oeste" : "leste");

/** Vira o combatente para a casa/alvo; devolve true se mudou. */
export function virarPara(c: Combatente, x: number, y: number): boolean {
  const nova = direcaoPara(c, { x, y });
  if (!nova || normalizarDirecao(c.direcao) === nova) {
    if (nova) c.direcao = nova;
    return false;
  }
  c.direcao = nova;
  return true;
}

export function movimentoEfetivo(c: Combatente): number {
  // Condições e buffs de movimento do livro (efeitos.ts): imóvel/agarrado/
  // paralisado = 0, caído = 1 quadro, lento/enredado/cego/exausto =
  // metade, sobrecarregado = −2 quadros, Primor Atlético = +6 quadros.
  return movimentoComEfeitos(c);
}

export function temVisao(t: Terreno, ax: number, ay: number, bx: number, by: number): boolean {
  const n = dist(ax, ay, bx, by) * 2;
  for (let i = 1; i < n; i++) {
    const px = Math.round(ax + ((bx - ax) * i) / n);
    const py = Math.round(ay + ((by - ay) * i) / n);
    if ((px !== ax || py !== ay) && (px !== bx || py !== by) && t.paredes.has(chave(px, py))) return false;
  }
  return true;
}

export function defesaEfetiva(
  t: Terreno,
  alvo: Combatente,
  arma?: Pick<Arma, "alcance">,
): number {
  let defesa = alvo.defesa + (t.cobertura.has(chave(alvo.x, alvo.y)) ? 4 : 0);
  // Efeitos do livro: penalidade de condição mais severa (desprevenido
  // −5, vulnerável −2, indefeso −10 — não acumulam entre si) + bônus de
  // buffs (Escudo da Fé, Armadura Arcana, Imagem Espelhada… somam).
  const mods = modificadoresEfeitos(alvo);
  let penalidade = mods.defesaPenalidade;
  // Inconsciente = indefeso: −10 na Defesa (mesmo sem a condição gravada).
  if (alvo.vital === "sangrando" || alvo.vital === "estabilizado")
    penalidade = Math.min(penalidade, -10);
  defesa += penalidade + mods.defesaBonus;
  // Caído consciente: −5 contra corpo a corpo, +5 contra ataques à
  // distância (cumulativo com as outras condições, por regra expressa).
  if (alvo.pv > 0 && arma)
    defesa += arma.alcance === 1 ? mods.defesaCorpo : mods.defesaDistancia;
  return defesa;
}

export function alcanca(
  _estado: Estado,
  t: Terreno,
  atacante: Combatente,
  alvo: Combatente,
  arma: Arma,
): boolean {
  const bonusAltura =
    arma.alcance > 1 && (t.elevacao.get(chave(atacante.x, atacante.y)) ?? 0) > (t.elevacao.get(chave(alvo.x, alvo.y)) ?? 0)
      ? 1
      : 0;
  return (
    dist(atacante.x, atacante.y, alvo.x, alvo.y) <= arma.alcance + bonusAltura &&
    temVisao(t, atacante.x, atacante.y, alvo.x, alvo.y)
  );
}

export interface Caminho {
  custo: number;
  passos: [number, number][];
}

/** Dijkstra a partir do combatente; inimigos bloqueiam a passagem. */
export function caminhos(estado: Estado, t: Terreno, c: Combatente, maximo: number): Map<string, Caminho> {
  const resultado = new Map<string, Caminho>();
  resultado.set(chave(c.x, c.y), { custo: 0, passos: [[c.x, c.y]] });
  const fila: [number, number][] = [[c.x, c.y]];
  while (fila.length > 0) {
    const [x, y] = fila.shift() as [number, number];
    const origem = resultado.get(chave(x, y)) as Caminho;
    for (const [dx, dy] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ] as const) {
      const a = x + dx;
      const b = y + dy;
      const k = chave(a, b);
      if (a < 0 || b < 0 || a >= estado.mapa.largura || b >= estado.mapa.altura) continue;
      if (t.paredes.has(k)) continue;
      const outro = ocupante(estado, a, b);
      const bloqueia =
        outro && outro.id !== c.id &&
        ((c.lado === "inimigo" && outro.lado !== "inimigo") ||
          (c.lado !== "inimigo" && outro.lado === "inimigo"));
      if (bloqueia && maximo < 99) continue;
      const subida = Math.max(
        0,
        (t.elevacao.get(k) ?? 0) - (t.elevacao.get(chave(x, y)) ?? 0),
      );
      const custo = origem.custo + (t.dificil.has(k) || t.agua.has(k) ? 2 : 1) + subida;
      if (custo > maximo) continue;
      const existente = resultado.get(k);
      if (!existente || custo < existente.custo) {
        resultado.set(k, { custo, passos: [...origem.passos, [a, b]] });
        fila.push([a, b]);
      }
    }
  }
  return resultado;
}

// ---------------------------------------------------------------------------
// Dados
// ---------------------------------------------------------------------------

export const rolar = (faces: number) => 1 + Math.floor(Math.random() * faces);

export function rolarDados(quantidade: number, faces: number): { dados: number[]; soma: number } {
  const dados = Array.from({ length: quantidade }, () => rolar(faces));
  return { dados, soma: dados.reduce((a, b) => a + b, 0) };
}

export function linhaDado(rotulo: string, dados: number[], modificador: number, total: number): string {
  const base = `🎲 ${rotulo}: [${dados.join(", ")}]`;
  if (modificador === 0) return `${base} = ${total}`;
  return `${base} ${modificador > 0 ? "+" : "−"} ${Math.abs(modificador)} = ${total}`;
}

export const danoTexto = (arma: Arma) =>
  `${arma.dano[0]}d${arma.dano[1]}${arma.dano[2] ? (arma.dano[2] > 0 ? `+${arma.dano[2]}` : arma.dano[2]) : ""}`;

// ---------------------------------------------------------------------------
// Ferimentos & morte, ajuda e descanso (Livro Básico T20 Jogo do Ano,
// págs. 106, 117 e 236): PV ≤ 0 = inconsciente e sangrando; no início do
// turno, Constituição CD 15 — passou estabiliza, falhou perde 1d6 PV;
// morre em –10 ou –metade dos PV máximos (o mais baixo); cura de pelo
// menos 1 PV estabiliza e PV positivo devolve a consciência. Inimigos
// caídos seguem fora de combate, salvo o mestre marcar sangraCompleto.
// ---------------------------------------------------------------------------

/** Limiar de morte: –10 ou –metade dos PV máximos, o que for mais baixo. */
export const limiarMorte = (c: Combatente): number =>
  -Math.max(10, Math.floor(c.pvMax / 2));

/** Sangramento completo vale para principal/aliados (e quem o mestre marcar). */
export const usaSangramento = (c: Combatente): boolean =>
  c.sangraCompleto ?? (c.lado === "heroi" || c.lado === "aliado");

export const estaCaidoInconsciente = (c: Combatente): boolean =>
  c.vital === "sangrando" || c.vital === "estabilizado";

function garantirCondicao(c: Combatente, nome: string): void {
  if (!c.condicoes.includes(nome) && c.condicoes.length < LIMITE_EFEITOS) c.condicoes.push(nome);
}
function tirarCondicoes(c: Combatente, nomes: string[]): void {
  c.condicoes = c.condicoes.filter((q) => !nomes.includes(q));
}

/** Sincroniza condições visíveis com o estado vital. */
export function sincronizarVital(c: Combatente): void {
  c.caidoTurnos = 0;
  if (c.vital === "sangrando") {
    garantirCondicao(c, "Inconsciente");
    garantirCondicao(c, "Sangrando");
    tirarCondicoes(c, ["Estabilizado", "Morto", "Fora de combate"]);
  } else if (c.vital === "estabilizado") {
    garantirCondicao(c, "Inconsciente");
    garantirCondicao(c, "Estabilizado");
    tirarCondicoes(c, ["Sangrando", "Morto", "Fora de combate"]);
  } else if (c.vital === "morto") {
    garantirCondicao(c, "Morto");
    tirarCondicoes(c, ["Sangrando", "Estabilizado", "Inconsciente", "Caído"]);
    c.condicoes = c.condicoes.filter((q) => !/^queimando|^em chamas/i.test(q));
    c.carregadoPorId = null;
  } else if (c.vital === "fora") {
    garantirCondicao(c, "Fora de combate");
    tirarCondicoes(c, ["Sangrando", "Estabilizado", "Inconsciente"]);
    c.condicoes = c.condicoes.filter((q) => !/^queimando|^em chamas/i.test(q));
    c.carregadoPorId = null;
  } else {
    // Consciente: saem os marcadores vitais, mas Sangrando/Inconsciente
    // como EFEITO de quem está de pé (arma sanguinária, Sono, Bruma
    // Sonolenta) ficam — são condições do livro, não estado vital.
    tirarCondicoes(c, ["Estabilizado", "Morto", "Fora de combate"]);
    if (c.pv <= 0) tirarCondicoes(c, ["Sangrando", "Inconsciente"]);
  }
}

/**
 * Normaliza estado salvo antigo (contador de 3 turnos) e qualquer PV ≤ 0
 * sem vital: aliado/principal caído vira sangrando (ou morto no limiar),
 * inimigo vira fora de combate. Não mexe em quem está de pé.
 */
export function normalizarVitais(estado: Estado): void {
  for (const c of estado.combatentes) {
    if (c.pv > 0) {
      if (c.vital !== "consciente") c.vital = "consciente";
      // "Caído" antigo com PV positivo era o marcador de caído; consciente
      // no chão continua possível quando o mestre envia a condição.
      sincronizarVital(c);
      continue;
    }
    if (c.vital === "consciente") {
      c.vital = !usaSangramento(c)
        ? "fora"
        : c.pv <= limiarMorte(c)
          ? "morto"
          : c.condicoes.includes("Estabilizado")
            ? "estabilizado"
            : "sangrando";
    }
    // Condição legada "Caído" em quem está inconsciente sai: quem manda é
    // Inconsciente + Sangrando/Estabilizado.
    tirarCondicoes(c, ["Caído"]);
    sincronizarVital(c);
  }
}

export interface ResultadoDano {
  caiu: boolean;
  morreu: boolean;
  voltouASangrar: boolean;
}

/** Aplica dano respeitando PV negativo, sangramento, morte e não-letal. */
export function aplicarDano(
  estado: Estado,
  alvo: Combatente,
  dano: number,
  opcoes: { naoLetal?: boolean } = {},
): ResultadoDano {
  const resultado: ResultadoDano = { caiu: false, morreu: false, voltouASangrar: false };
  if (dano <= 0 || alvo.vital === "morto" || alvo.vital === "fora") return resultado;
  // Redução de dano de efeito (Pele de Pedra RD 5, petrificado RD 8).
  const reducao = modificadoresEfeitos(alvo).reducaoDano;
  if (reducao > 0) {
    const absorvido = Math.min(reducao, dano);
    dano -= absorvido;
    estado.log.push(`🛡️ ${alvo.nome} tem redução de dano ${reducao}: absorve ${absorvido} do dano.`);
    if (dano <= 0) return resultado;
  }
  const pvAntes = alvo.pv;
  const estavaEstabilizado = alvo.vital === "estabilizado";
  if (!usaSangramento(alvo)) {
    alvo.pv = Math.max(0, alvo.pv - dano);
    if (alvo.pv === 0 && pvAntes > 0) {
      alvo.vital = "fora";
      resultado.caiu = true;
    }
    sincronizarVital(alvo);
    return resultado;
  }
  alvo.pv -= dano;
  if (alvo.pv <= limiarMorte(alvo) && !opcoes.naoLetal) {
    alvo.vital = "morto";
    resultado.morreu = true;
    resultado.caiu = pvAntes > 0;
    estado.log.push(
      `💀 ${alvo.nome} chegou a ${alvo.pv} PV (limiar de morte ${limiarMorte(alvo)}) e morreu.`,
    );
  } else if (alvo.pv <= 0) {
    if (opcoes.naoLetal) {
      // Dano não-letal derruba inconsciente, mas não faz sangrar nem mata.
      alvo.pv = Math.max(alvo.pv, 0);
      if (alvo.vital !== "sangrando") alvo.vital = "estabilizado";
      resultado.caiu = pvAntes > 0;
    } else {
      alvo.vital = "sangrando";
      resultado.caiu = pvAntes > 0;
      resultado.voltouASangrar = estavaEstabilizado;
      if (estavaEstabilizado)
        estado.log.push(`🩸 ${alvo.nome} sofreu dano novo e voltou a sangrar (${alvo.pv} PV)!`);
    }
  }
  sincronizarVital(alvo);
  return resultado;
}

export interface ResultadoCura {
  acordou: boolean;
  estabilizou: boolean;
}

/** Cura: ≥1 PV estabiliza quem sangra; PV positivo devolve a consciência. */
export function aplicarCura(alvo: Combatente, cura: number): ResultadoCura {
  const resultado: ResultadoCura = { acordou: false, estabilizou: false };
  if (cura <= 0 || alvo.vital === "morto" || alvo.vital === "fora") return resultado;
  const pvAntes = alvo.pv;
  alvo.pv = Math.min(alvo.pvMax, alvo.pv + cura);
  if (alvo.pv > 0) {
    resultado.acordou = pvAntes <= 0;
    alvo.vital = "consciente";
    if (resultado.acordou) tirarCondicoes(alvo, ["Caído", "Inconsciente", "Sangrando"]);
    alvo.carregadoPorId = null;
  } else if (alvo.vital === "sangrando") {
    alvo.vital = "estabilizado";
    resultado.estabilizou = true;
  }
  sincronizarVital(alvo);
  return resultado;
}

/** Estabiliza sem curar (Primeiros Socorros / teste de Constituição). */
export function estabilizar(alvo: Combatente): boolean {
  if (alvo.vital !== "sangrando") return false;
  alvo.vital = "estabilizado";
  sincronizarVital(alvo);
  return true;
}

export interface ResultadoSangramento {
  combatente: Combatente;
  dado: number;
  bonus: number;
  total: number;
  passou: boolean;
  perda: number;
  morreu: boolean;
}

/**
 * Início do turno de quem está sangrando: Constituição CD 15 (20 natural
 * passa, 1 natural falha). Falhou: perde 1d6 PV e continua sangrando.
 */
export function testeSangramento(estado: Estado, c: Combatente): ResultadoSangramento {
  const bonus = c.atributos.con;
  const dado = rolar(20);
  const total = dado + bonus;
  const passou = dado === 20 || (dado > 1 && total >= 15);
  estado.log.push(
    `${linhaDado(`1d20 (Constituição de ${c.nome} — sangrando)`, [dado], bonus, total)} vs CD 15`,
  );
  let perda = 0;
  let morreu = false;
  if (passou) {
    estabilizar(c);
    estado.log.push(
      `✚ ${c.nome} estabilizou sozinho (${total} ≥ 15): para de sangrar, segue inconsciente com ${c.pv} PV.`,
    );
  } else {
    const rolagem = rolarDados(1, 6);
    perda = rolagem.soma;
    estado.log.push(linhaDado("1d6 (Sangramento)", rolagem.dados, 0, perda));
    const r = aplicarDano(estado, c, perda);
    morreu = r.morreu;
    if (!morreu)
      estado.log.push(
        `🩸 ${c.nome} continua sangrando: −${perda} PV (${c.pv}/${c.pvMax} PV, morre em ${limiarMorte(c)}).`,
      );
  }
  return { combatente: c, dado, bonus, total, passou, perda, morreu };
}


// --- Queimando 🔥 (flechas de fogo untadas com óleo sagrado) ---
// Regra pedida pelo jogador: acertar com flecha de fogo, além do +1d6 de
// fogo imediato, deixa o alvo Queimando — no início do turno dele sofre
// 1d6 de dano de fogo; ele pode gastar uma ação de movimento para apagar
// as chamas (Reflexos CD 15; sucesso encerra, falha continua queimando).
// Não acumula: reacertar só renova. Vale para qualquer flecha de fogo do
// grupo (qualquer arma "(flecha de fogo)" consumindo o item da bolsa).

export const CONDICAO_QUEIMANDO = "Queimando 🔥";
export const REGRA_QUEIMANDO =
  "Queimando 🔥: 1d6 de fogo no início do turno do alvo; apagar custa ação de movimento (Reflexos CD 15); não acumula, reacertar só renova.";
export const DESCRICAO_FLECHAS_FOGO =
  "Untadas com óleo sagrado: +1d6 de fogo ao acertar e aplica Queimando 🔥 (1d6 de fogo no início do turno do alvo; apagar = ação de movimento, Reflexos CD 15; não acumula). Consome 1 por tiro.";
export const DESCRICAO_ARMA_FLECHA_FOGO =
  "Flecha de fogo: +1d6 de fogo ao acertar e aplica Queimando 🔥 (1d6 de fogo no início do turno do alvo; apagar = ação de movimento, Reflexos CD 15; não acumula).";

export const estaQueimando = (c: Combatente): boolean =>
  c.condicoes.some((q) => /^queimando|^em chamas/i.test(q));

/** Atualiza a descrição do item/arma de flecha de fogo já salvos com a
 *  regra do Queimando, sem tocar em mais nada do estado (posições, PV/PM,
 *  rodada, turno, ordem e quantidades ficam idênticos). */
export function normalizarDescricoesFogo(estado: Estado): void {
  for (const item of estado.itens) {
    if (
      (item.id === "flechas-fogo" || /flechas de fogo/i.test(item.nome)) &&
      !/queimando/i.test(item.descricao)
    ) {
      item.descricao = DESCRICAO_FLECHAS_FOGO;
    }
  }
  for (const c of estado.combatentes) {
    for (const arma of c.armas) {
      if (/flecha de fogo/i.test(arma.nome) && !/queimando/i.test(arma.descricao ?? "")) {
        arma.descricao = DESCRICAO_ARMA_FLECHA_FOGO;
      }
    }
  }
}

/** Aplica/renova Queimando num alvo ainda de pé. Não acumula. */
export function aplicarQueimando(
  estado: Estado,
  alvo: Combatente,
): "aplicou" | "renovou" | null {
  if (alvo.pv <= 0 || alvo.vital === "morto" || alvo.vital === "fora") return null;
  const jaEstava = estaQueimando(alvo);
  alvo.condicoes = alvo.condicoes.filter((q) => !/^queimando|^em chamas/i.test(q));
  garantirCondicao(alvo, CONDICAO_QUEIMANDO);
  estado.log.push(
    jaEstava
      ? `🔥 ${alvo.nome} continua Queimando (renovado, não acumula): 1d6 de fogo no início do turno dele; apagar = ação de movimento, Reflexos CD 15.`
      : `🔥 ${alvo.nome} está Queimando! No início do turno dele sofre 1d6 de dano de fogo; pode gastar uma ação de movimento para apagar as chamas (Reflexos CD 15).`,
  );
  return jaEstava ? "renovou" : "aplicou";
}

export interface ResultadoQueimando {
  combatente: Combatente;
  dado: number;
  dano: number;
  caiu: boolean;
  morreu: boolean;
}

/** Início do turno de quem está Queimando: 1d6 de dano de fogo. */
export function danoQueimando(estado: Estado, c: Combatente): ResultadoQueimando {
  const rolagem = rolarDados(1, 6);
  const dano = rolagem.soma;
  estado.log.push(linhaDado(`1d6 (Queimando 🔥 — ${c.nome})`, rolagem.dados, 0, dano));
  const r = aplicarDano(estado, c, dano);
  estado.log.push(
    `🔥 ${c.nome} queima no início do turno: −${dano} PV de fogo (${c.pv}/${c.pvMax} PV` +
      `${r.morreu ? " — morreu! 💀" : c.vital === "fora" ? " — fora de combate!" : c.pv <= 0 ? " — caiu inconsciente e sangrando! 🩸" : ""}).`,
  );
  return { combatente: c, dado: dano, dano, caiu: r.caiu, morreu: r.morreu };
}

export interface ResultadoApagarChamas {
  combatente: Combatente;
  dado: number;
  bonus: number;
  total: number;
  passou: boolean;
}

/**
 * Apagar as chamas: ação de movimento + Reflexos CD 15 (20 natural passa,
 * 1 natural falha). Sucesso encerra o Queimando; falha, continua queimando
 * (e o movimento já foi gasto).
 */
export function apagarChamas(estado: Estado, c: Combatente): ResultadoApagarChamas {
  c.moveu = true;
  const bonus = c.ref;
  const dado = rolar(20);
  const total = dado + bonus;
  const passou = dado === 20 || (dado > 1 && total >= 15);
  estado.log.push(
    `${linhaDado(`1d20 (Reflexos de ${c.nome} — apagar as chamas)`, [dado], bonus, total)} vs CD 15 (ação de movimento)`,
  );
  if (passou) {
    c.condicoes = c.condicoes.filter((q) => !/^queimando|^em chamas/i.test(q));
    estado.log.push(`💨 ${c.nome} apaga as chamas (${total} ≥ 15): não está mais Queimando.`);
  } else {
    estado.log.push(
      `🔥 ${c.nome} tenta apagar as chamas, mas continua Queimando (${total} < 15) — 1d6 de fogo no início do próximo turno dele.`,
    );
  }
  return { combatente: c, dado, bonus, total, passou };
}

// --- Perícia Cura (Primeiros Socorros, Tratamento, Cuidados Prolongados) ---

const bonusTreinamento = (nivel: number): number =>
  nivel >= 15 ? 6 : nivel >= 7 ? 4 : 2;

/** Treinado em Cura: campo da ficha ou "Cura" citado nas perícias. */
export function curaTreinada(c: Combatente): boolean {
  return c.curaTreinada || /\bcura\b/i.test(c.pericias);
}

/**
 * Bônus total de Cura: o da ficha (curaBonus), ou "Cura +N" nas perícias,
 * ou metade do nível + Sabedoria (+ treinamento se treinado).
 */
export function bonusCura(c: Combatente): number {
  if (c.curaBonus !== null && c.curaBonus !== undefined) return c.curaBonus;
  const citado = c.pericias.match(/\bcura\s*([+-]\s*\d+)/i);
  if (citado?.[1]) return Number(citado[1].replace(/\s/g, ""));
  return (
    Math.floor(c.nivel / 2) +
    c.atributos.sab +
    (curaTreinada(c) ? bonusTreinamento(c.nivel) : 0)
  );
}

/** Tem maleta de medicamentos (na ficha ou na bolsa do grupo). */
export function temMaleta(estado: Estado, c: Combatente): boolean {
  return (
    c.maletaMedicamentos ||
    estado.itens.some((i) => i.quantidade > 0 && /maleta/i.test(i.nome))
  );
}

/** Bônus de Cura já com o −5 sem maleta (e −5 em si mesmo, se for o caso). */
export function bonusCuraEfetivo(
  estado: Estado,
  c: Combatente,
  opcoes: { emSiMesmo?: boolean } = {},
): { bonus: number; base: number; semMaleta: boolean } {
  const base = bonusCura(c);
  const semMaleta = !temMaleta(estado, c);
  return {
    base,
    semMaleta,
    bonus: base + (semMaleta ? -5 : 0) + (opcoes.emSiMesmo ? -5 : 0),
  };
}

/** CD do efeito contínuo (veneno/doença) para o Tratamento, se houver. */
export function efeitoContinuo(c: Combatente): { nome: string; cd: number } | null {
  if (c.efeitoContinuoCd) {
    return { nome: c.efeitoContinuoNome || "efeito contínuo", cd: c.efeitoContinuoCd };
  }
  const condicao = c.condicoes.find(
    (q) =>
      /envenenad|doente|doença|veneno/i.test(q) ||
      ["veneno", "doenca"].includes(definicaoEfeito(q)?.categoria ?? ""),
  );
  if (!condicao) return null;
  const cdCitada = condicao.match(/CD\s*(\d+)/i);
  return { nome: condicao, cd: cdCitada?.[1] ? Number(cdCitada[1]) : 15 };
}

// --- Descanso (noite de 8h, SÓ fora de combate) ---
// Em combate não existe opção de descansar: descanso é dormir pelo
// menos 8h, não um turno ganhando vida. Fora de combate, só libera
// quando a cena permite dormir: local definido pelo mestre
// (descansoLocal — estalagem, quarto, acampamento seguro) OU item de
// dormir na bolsa do grupo (saco de dormir, barraca, rede —
// reutilizável, nunca consome). Sem local e sem item: travado.

export type CondicaoDescanso = Estado["descansoCondicao"];

export const DESCANSO_NOMES: Record<CondicaoDescanso, string> = {
  ruim: "Ruim",
  normal: "Normal",
  confortavel: "Confortável",
  luxuosa: "Luxuosa",
};

/** Item de dormir da bolsa, reconhecido pelo nome/descrição. */
export function itemDeDormir(estado: Estado): Estado["itens"][number] | undefined {
  return estado.itens.find(
    (i) =>
      i.quantidade > 0 &&
      /saco de dormir|barraca|rede de dormir|rede de descanso|colchonete|esteira de dormir|^rede\b/i.test(
        `${i.nome} ${i.descricao}`,
      ),
  );
}

export interface PermissaoDescanso {
  liberado: boolean;
  local: string;
  item: Estado["itens"][number] | undefined;
  motivo: string;
}

/** Descanso liberado? Só fora de combate E com local do mestre ou item. */
export function permissaoDescanso(estado: Estado): PermissaoDescanso {
  const local = (estado.descansoLocal ?? "").trim();
  const item = itemDeDormir(estado);
  if (!estado.encerrado)
    return { liberado: false, local, item, motivo: "Descanso é noite de pelo menos 8h — só fora de combate." };
  if (local || item)
    return { liberado: true, local, item, motivo: "" };
  return {
    liberado: false, local, item,
    motivo: "Precisa de estalagem/local seguro ou saco de dormir/barraca para descansar.",
  };
}

/** Condição inicial da noite: local do mestre manda; só com item de
 *  dormir no relento, ruim/normal conforme a cena (nunca confortável/
 *  luxuosa sem local). */
export function condicaoPadraoDescanso(estado: Estado): CondicaoDescanso {
  const { local, item } = permissaoDescanso(estado);
  if (local) return estado.descansoCondicao;
  if (item)
    return estado.descansoCondicao === "ruim" || estado.descansoCondicao === "normal"
      ? estado.descansoCondicao
      : "normal";
  return estado.descansoCondicao;
}

/** Recuperação de PV e PM por noite: metade do nível / nível / dobro / triplo. */
export function recuperacaoDescanso(nivel: number, condicao: CondicaoDescanso): number {
  switch (condicao) {
    case "ruim": return Math.floor(nivel / 2);
    case "confortavel": return nivel * 2;
    case "luxuosa": return nivel * 3;
    default: return nivel;
  }
}

// ---------------------------------------------------------------------------
// Ataque
// ---------------------------------------------------------------------------

/** Detalhe real da rolagem, para a apresentação cinematográfica mostrar
 *  exatamente o dado que caiu (igual ao log) e o resultado no alvo. */
export interface ResultadoAtaque {
  acertou: boolean;
  dano: number;
  dado: number;
  bonus: number;
  total: number;
  defesa: number;
  critico: boolean;
  falhaCritica: boolean;
  /** Errou por pouco (perto da Defesa): o alvo defendeu, não esquivou. */
  defendeu: boolean;
  dadosDano: { rotulo: string; dados: number[]; faces: number; total: number }[];
  /** Flecha de fogo que acertou e deixou o alvo Queimando 🔥. */
  queimando?: boolean;
}

/** Chance de acerto no d20 do T20: 1 natural erra, 20 natural acerta. */
export function chanceAcerto(bonus: number, defesa: number): number {
  let faces = 0;
  for (let dado = 1; dado <= 20; dado++) {
    if (dado === 20 || (dado > 1 && dado + bonus >= defesa)) faces++;
  }
  return faces * 5;
}

/** Bônus total de um ataque (altura, Força do Touro, não-letal): a mesma
 *  conta da rolagem e da prévia de contra-ataque, sem duplicar regra. */
export function bonusAtaque(
  estado: Estado,
  atacante: Combatente,
  alvo: Combatente,
  arma: Arma,
): { bonus: number; bonusAltura: number; forcaTouro: number; efeitosAtaque: number; naoLetal: boolean } {
  const t = terreno(estado);
  const alturaAtacante = t.elevacao.get(chave(atacante.x, atacante.y)) ?? 0;
  const alturaAlvo = t.elevacao.get(chave(alvo.x, alvo.y)) ?? 0;
  const bonusAltura = alturaAtacante > alturaAlvo ? 1 : 0;
  // Efeitos do livro no ataque/dano: Bênção/Arma Mágica +1, Perdição −1,
  // agarrado/enredado/ofuscado −2, caído −5 corpo a corpo, Força do
  // Touro/Fúria +2 corpo a corpo… (penalidades não acumulam: vale a
  // mais severa; bônus de buffs somam).
  const mods = modificadoresEfeitos(atacante);
  const corpo = arma.alcance === 1;
  const efeitosAtaque = mods.ataque + (corpo ? mods.ataqueCorpo : 0);
  const forcaTouro = mods.dano + (corpo ? mods.danoCorpo : 0);
  const naoLetal = estado.naoLetal && atacante.lado !== "inimigo";
  return {
    bonus: arma.ataque + bonusAltura + efeitosAtaque + (naoLetal ? -5 : 0),
    bonusAltura,
    forcaTouro,
    efeitosAtaque,
    naoLetal,
  };
}

export function resolverAtaque(
  estado: Estado,
  atacante: Combatente,
  alvo: Combatente,
  arma: Arma,
): ResultadoAtaque {
  const t = terreno(estado);
  const { bonus, bonusAltura, forcaTouro, naoLetal } = bonusAtaque(estado, atacante, alvo, arma);
  const defesa = defesaEfetiva(t, alvo, arma);
  // Flechas de fogo (untadas com óleo sagrado): cada tiro com arma de
  // flecha de fogo consome 1 do item da bolsa, acerte ou erre; ao
  // acertar, soma +1d6 de dano de fogo E deixa o alvo Queimando 🔥
  // (1d6 de fogo no início do turno dele; apagar = ação de movimento,
  // Reflexos CD 15; não acumula). Sem flechas, o tiro sai comum
  // (sem o bônus nem o Queimando) e a arma volta para o arco normal.
  const flechasFogo = /flecha de fogo/i.test(arma.nome)
    ? estado.itens.find(
        (i) =>
          (i.id === "flechas-fogo" || /flechas de fogo/i.test(i.nome)) &&
          i.quantidade > 0,
      )
    : undefined;
  const tiroDeFogo = Boolean(flechasFogo);
  if (flechasFogo) {
    flechasFogo.quantidade = Math.max(0, flechasFogo.quantidade - 1);
    estado.log.push(
      `🔥 ${atacante.nome} dispara uma flecha de fogo (restam ${flechasFogo.quantidade}).`,
    );
    if (flechasFogo.quantidade === 0) {
      const indiceNormal = atacante.armas.findIndex(
        (a) => !/flecha de fogo/i.test(a.nome) && a.alcance > 1,
      );
      if (indiceNormal >= 0 && atacante.armas[atacante.armaAtual] === arma)
        atacante.armaAtual = indiceNormal;
    }
  } else if (/flecha de fogo/i.test(arma.nome)) {
    estado.log.push(
      `🔥 Sem flechas de fogo na bolsa — ${atacante.nome} dispara uma flecha comum.`,
    );
  }
  const dado = rolar(20);
  const total = dado + bonus;
  estado.log.push(
    `${linhaDado(`1d20 (Ataque de ${atacante.nome})`, [dado], bonus, total)} vs Defesa ${defesa}` +
      (t.cobertura.has(chave(alvo.x, alvo.y)) ? " (cobertura +4)" : ""),
  );

  if (dado === 1 || (dado < 20 && total < defesa)) {
    estado.log.push(
      `${atacante.nome} ataca ${alvo.nome} com ${arma.nome}: ${dado === 1 ? "1 natural — erra!" : `${total} < ${defesa} — erra.`}`,
    );
    return {
      acertou: false, dano: 0, dado, bonus, total, defesa,
      critico: false, falhaCritica: dado === 1,
      defendeu: dado !== 1 && total >= defesa - 3, dadosDano: [],
    };
  }

  const dadosDano: ResultadoAtaque["dadosDano"] = [];
  const [qtd, faces, bonusDano] = arma.dano;
  const principal = rolarDados(qtd, faces);
  estado.log.push(linhaDado(`${qtd}d${faces} (Dano)`, principal.dados, bonusDano + forcaTouro, principal.soma + bonusDano + forcaTouro));
  dadosDano.push({ rotulo: `${qtd}d${faces}`, dados: principal.dados, faces, total: principal.soma + bonusDano + forcaTouro });
  let dano = principal.soma + bonusDano + forcaTouro;

  if (atacante.marcaAlvoId === alvo.id) {
    const marca = rolarDados(1, 4);
    estado.log.push(linhaDado("1d4 (Marca da Presa)", marca.dados, 0, marca.soma));
    dadosDano.push({ rotulo: "1d4 Marca", dados: marca.dados, faces: 4, total: marca.soma });
    dano += marca.soma;
  }
  if (bonusAltura) dano += 2;

  if (tiroDeFogo) {
    const fogo = rolarDados(1, 6);
    estado.log.push(linhaDado("1d6 (Fogo do óleo sagrado)", fogo.dados, 0, fogo.soma));
    dadosDano.push({ rotulo: "1d6 Fogo", dados: fogo.dados, faces: 6, total: fogo.soma });
    dano += fogo.soma;
  }

  let critico = "";
  let foiCritico = false;
  if (dado >= arma.criticoMargem) {
    const confirmacao = rolar(20);
    const totalConf = confirmacao + arma.ataque + bonusAltura + forcaTouro;
    estado.log.push(linhaDado("1d20 (Confirmar crítico)", [confirmacao], totalConf - confirmacao, totalConf) + ` vs Defesa ${defesa}`);
    if (totalConf >= defesa) {
      const extra = rolarDados(qtd, faces);
      const danoExtra = (extra.soma + bonusDano) * (arma.criticoMult - 1);
      estado.log.push(linhaDado(`${qtd}d${faces} (Crítico x${arma.criticoMult})`, extra.dados, bonusDano, extra.soma + bonusDano));
      dadosDano.push({ rotulo: `${qtd}d${faces} Crítico`, dados: extra.dados, faces, total: extra.soma + bonusDano });
      dano += danoExtra;
      critico = ` 💥 crítico x${arma.criticoMult}!`;
      foiCritico = true;
    }
  }

  dano = Math.max(0, dano);
  const pvAntes = alvo.pv;
  aplicarDano(estado, alvo, dano, { naoLetal });
  estado.log.push(
    `${atacante.nome} acerta ${alvo.nome} com ${arma.nome}: −${dano} PV${naoLetal ? " [não-letal]" : ""}${critico} ` +
      `(${alvo.nome}: ${alvo.pv}/${alvo.pvMax} PV${pvAntes > 0 && alvo.pv <= 0 ? (alvo.vital === "fora" ? " — fora de combate!" : alvo.vital === "morto" ? " — morreu! 💀" : " — caiu inconsciente e sangrando! 🩸") : ""})`,
  );
  const queimando = tiroDeFogo ? aplicarQueimando(estado, alvo) !== null : false;
  return {
    acertou: true, dano, dado, bonus, total, defesa,
    critico: foiCritico, falhaCritica: false, defendeu: false, dadosDano,
    queimando,
  };
}

// ---------------------------------------------------------------------------
// Contra-ataque como reação (regra da casa pedida pelo jogador; no Livro
// Básico contra-ataque só existe via poderes/magias específicos, que
// continuam valendo por cima — extras somam ao limite): quando um oponente
// adjacente ERRA um ataque corpo a corpo contra você, ou SAI da sua
// adjacência se movendo, você pode gastar sua reação (1× por rodada,
// renova no início do seu turno) para um ataque básico corpo a corpo
// contra ele. Ataque à distância não gera contra-ataque corpo a corpo;
// quem está caído/inconsciente/sangrando, desprevenido ou sem arma corpo
// a corpo pronta não contra-ataca. Contra-ataque não gera contra-ataque.
// ---------------------------------------------------------------------------

const CONDICAO_SEM_REACAO =
  /desprevenid|surpres|inconsciente|sangrando|estabilizado|paralisad|atordoad|imobilizad|amarrad/i;

/**
 * Contra-ataques extras de poder/magia: o total enviado pelo mestre
 * (reacoesExtras) ou o que as habilidades/condições declaram
 * ("contra-ataque extra", "+1 reação", "duas reações"...). Vale o maior
 * dos dois para o mesmo poder não contar duas vezes.
 */
export function reacoesExtrasDe(c: Combatente): number {
  let declaradas = 0;
  const textos = [
    ...c.habilidades.map((h) => `${h.nome} ${h.descricao}`),
    ...c.condicoes,
  ];
  for (const texto of textos) {
    const t = texto.toLowerCase();
    if (!/contra-?ataque|reaç|reac/.test(t)) continue;
    const mais = t.match(/\+\s*(\d+)\s*(?:contra-?ataques?|reaç|reac)/);
    if (mais?.[1]) { declaradas += Number(mais[1]); continue; }
    if (/dois contra-?ataques|duas reaç|duas reac|2 contra-?ataques|2 reaç|2 reac/.test(t)) {
      declaradas += 1; // dois no total = 1 extra além da reação normal
      continue;
    }
    if (/contra-?ataque extra|reaç[aã]o extra|reac[aã]o extra|mais um contra-?ataque|mais uma reaç|mais uma reac/.test(t))
      declaradas += 1;
  }
  return Math.max(c.reacoesExtras ?? 0, declaradas);
}

/** Limite de reações por rodada: 1 + extras de poder/magia. */
export const limiteReacoes = (c: Combatente): number => 1 + reacoesExtrasDe(c);

export const reacoesRestantes = (c: Combatente): number =>
  Math.max(0, limiteReacoes(c) - (c.reacoesUsadas ?? 0));

export interface InfoContraAtaque {
  arma: Arma;
  limite: number;
  restantes: number;
}

/**
 * Arma do contra-ataque: SOMENTE uma arma corpo a corpo cadastrada na
 * ficha (a atual, senão a primeira de alcance 1 — inclui arma secundária
 * pronta, arma natural como mordida/ferrão/garra e punhos de lutador ou
 * ataque desarmado treinado quando cadastrados como arma). Sem nenhuma,
 * não há contra-ataque: nada de punho/chute genérico para quem só tem
 * arco/besta/magia. Condição "sem arma/desarmado/mãos presas" também
 * tira a reação, pois a arma não está pronta.
 */
export function armaContraAtaque(c: Combatente): Arma | null {
  if (c.condicoes.some((q) => /sem arma|desarmad|m[ãa]os presas|m[ãa]os amarradas/i.test(q)))
    return null;
  const atualArma = c.armas.length > 0 ? armaDe(c) : undefined;
  if (atualArma?.alcance === 1) return atualArma;
  return c.armas.find((a) => a.alcance === 1) ?? null;
}

/**
 * O defensor pode gastar a reação contra este atacante agora? Oponentes
 * de verdade (inimigo × herói/aliado), defensor de pé e consciente, sem
 * condição que tire a reação, reação sobrando e arma corpo a corpo
 * pronta. Na saída de adjacência a reação interrompe o passo e resolve
 * ainda em adjacência (distância 1), antes de o movimento continuar.
 */
export function podeContraAtacar(
  estado: Estado,
  defensor: Combatente,
  atacante: Combatente,
  opcoes: { distanciaMaxima?: number } = {},
): InfoContraAtaque | null {
  if (estado.encerrado) return null;
  if (defensor.pv <= 0 || defensor.vital !== "consciente") return null;
  if (defensor.situacao !== "presente" || atacante.situacao !== "presente") return null;
  if (atacante.pv <= 0 || atacante.id === defensor.id) return null;
  const oponentesDeVerdade =
    defensor.lado === "inimigo"
      ? atacante.lado === "heroi" || atacante.lado === "aliado"
      : defensor.lado === "heroi" || defensor.lado === "aliado"
        ? atacante.lado === "inimigo"
        : false;
  if (!oponentesDeVerdade) return null;
  if (dist(defensor.x, defensor.y, atacante.x, atacante.y) > (opcoes.distanciaMaxima ?? 1))
    return null;
  if (defensor.condicoes.includes("Caído")) return null;
  if (defensor.condicoes.some((q) => CONDICAO_SEM_REACAO.test(q))) return null;
  // Condições do livro que tiram ações/reação: atordoado, pasmo,
  // paralisado, fascinado, surpreendido, cego/agarrado (desprevenido)…
  const modsDefensor = modificadoresEfeitos(defensor);
  if (modsDefensor.semAcoes || modsDefensor.defesaPenalidade <= -5) return null;
  const restantes = reacoesRestantes(defensor);
  if (restantes <= 0) return null;
  const arma = armaContraAtaque(defensor);
  if (!arma) return null;
  return { arma, limite: limiteReacoes(defensor), restantes };
}

/**
 * Defensores cuja adjacência o movimento acabou de quebrar: estavam
 * adjacentes à casa de onde o combatente saiu e não estão mais à casa
 * para onde ele foi. Cada um pode gastar a reação (na ordem da iniciativa).
 */
export function defensoresAoSair(
  estado: Estado,
  quem: Combatente,
  de: { x: number; y: number },
  para: { x: number; y: number },
): Combatente[] {
  if (quem.pv <= 0) return [];
  // Quem ainda está na casa `de` (adjacente): a reação interrompe o passo
  // e resolve em adjacência, distância 1 — nunca golpeando a 2 casas.
  const defensores = estado.combatentes.filter(
    (c) =>
      c.id !== quem.id &&
      dist(c.x, c.y, de.x, de.y) <= 1 &&
      dist(c.x, c.y, para.x, para.y) > 1 &&
      podeContraAtacar(estado, c, quem) !== null,
  );
  const ordem = new Map(estado.ordem.map((id, i) => [id, i]));
  return defensores.sort((a, b) => (ordem.get(a.id) ?? 99) - (ordem.get(b.id) ?? 99));
}

/**
 * IA do mestre (aliados/inimigos) decidindo a reação: contra-ataca quando
 * vale a pena — chance boa, chance de derrubar o atacante, reação extra
 * sobrando ou defensor já bem ferido (não guarda reação para depois).
 * Chance baixa sem perspectiva de derrubar: guarda a reação.
 */
export function iaQuerContraAtacar(
  estado: Estado,
  defensor: Combatente,
  atacante: Combatente,
  info: InfoContraAtaque,
): boolean {
  const t = terreno(estado);
  const { bonus } = bonusAtaque(estado, defensor, atacante, info.arma);
  const chance = chanceAcerto(bonus, defesaEfetiva(t, atacante, info.arma));
  const [qtd, faces, bonusDano] = info.arma.dano;
  const danoMedio = (qtd * (faces + 1)) / 2 + bonusDano;
  if (chance >= 40) return true;
  if (atacante.pv <= danoMedio + 2 && chance >= 25) return true;
  if (info.restantes > 1 && chance >= 25) return true;
  if (defensor.pv <= defensor.pvMax / 4 && chance >= 30) return true;
  return false;
}

export function verificarFim(estado: Estado): void {
  if (estado.encerrado) return;
  const inimigosVivos = estado.combatentes.some((c) => c.lado === "inimigo" && c.pv > 0);
  const heroisDePe = estado.combatentes.some(
    (c) => (c.lado === "heroi" || c.lado === "aliado") && c.pv > 0,
  );
  // Aliado sangrando ainda pode estabilizar ou ser socorrido: a luta não
  // acaba só porque o último de pé caiu. Sem ninguém de pé nem sangrando
  // (só estabilizados inconscientes, mortos ou fora), acabou.
  const heroisSangrando = estado.combatentes.some(
    (c) => (c.lado === "heroi" || c.lado === "aliado") && c.vital === "sangrando",
  );
  const temInimigos = estado.combatentes.some((c) => c.lado === "inimigo");
  const temHerois = estado.combatentes.some((c) => c.lado === "heroi" || c.lado === "aliado");
  if (temInimigos && !inimigosVivos) {
    estado.encerrado = "🏆 Vitória!";
    estado.log.push(estado.encerrado);
    const caidos = estado.combatentes.filter(
      (c) => (c.lado === "heroi" || c.lado === "aliado") && estaCaidoInconsciente(c),
    );
    for (const c of caidos)
      estado.log.push(
        c.vital === "sangrando"
          ? `🩸 ${c.nome} segue sangrando (${c.pv} PV) — socorra com Primeiros Socorros ou item de cura antes do descanso.`
          : `✚ ${c.nome} está estabilizado e inconsciente (${c.pv} PV) — cure ou descanse para ele acordar.`,
      );
  } else if (temHerois && !heroisDePe && !heroisSangrando) {
    estado.encerrado = "💀 Os heróis caíram…";
    estado.log.push(estado.encerrado);
  }
}

/** Evento de início de turno para a tela apresentar o dado real. */
export type EventoInicioTurno =
  | { tipo: "sangramento"; resultado: ResultadoSangramento }
  | { tipo: "queimando"; resultado: ResultadoQueimando }
  | { tipo: "efeito"; resultado: ResultadoEfeitoTurno };

export interface ResultadoEfeitoTurno {
  combatente: Combatente;
  nome: string;
  /** Dado rolado (dano recorrente ou 1d6 do confuso), se houve. */
  dado: number | null;
  faces: number;
  dano: number;
  texto: string;
}

/**
 * Efeitos de início de turno além do Queimando/sangramento de caído:
 * dano recorrente de veneno/ácido/lava/soterrado, o 1d6 do Confuso e o
 * teste de Constituição do Sangrando de quem ainda está de pé (arma
 * sanguinária, Talho Invisível…). Devolve eventos p/ apresentação.
 */
export function efeitosInicioTurno(estado: Estado, c: Combatente): ResultadoEfeitoTurno[] {
  const eventos: ResultadoEfeitoTurno[] = [];
  if (c.vital === "morto" || c.vital === "fora") return eventos;
  for (const danoRec of danosRecorrentes(c)) {
    const rolagem = rolarDados(danoRec.qtd, danoRec.faces);
    estado.log.push(
      linhaDado(`${danoRec.qtd}d${danoRec.faces} (${danoRec.nome} — ${c.nome})`, rolagem.dados, 0, rolagem.soma),
    );
    const r = aplicarDano(estado, c, rolagem.soma);
    const texto = `☠️ ${c.nome} sofre ${rolagem.soma} de dano de ${danoRec.tipoDano} (${danoRec.nome}) no início do turno (${c.pv}/${c.pvMax} PV${r.morreu ? " — morreu! 💀" : c.pv <= 0 ? " — caiu! 🩸" : ""}).`;
    estado.log.push(texto);
    eventos.push({ combatente: c, nome: danoRec.nome, dado: rolagem.soma, faces: danoRec.faces, dano: rolagem.soma, texto });
    if (c.pv <= 0) return eventos;
  }
  if (c.pv > 0 && temEfeito(c, "Confuso")) {
    const dado = rolar(6);
    const desfechos: Record<number, string> = {
      1: "move-se numa direção aleatória (1d8)",
      2: "não pode fazer ações, balbuciando incoerentemente",
      3: "não pode fazer ações, balbuciando incoerentemente",
      4: "ataca a criatura mais próxima com a arma empunhada (ou a si mesmo, se estiver sozinho)",
      5: "ataca a criatura mais próxima com a arma empunhada (ou a si mesmo, se estiver sozinho)",
      6: "a confusão termina e age normalmente",
    };
    if (dado === 6) c.condicoes = c.condicoes.filter((q) => definicaoEfeito(q)?.id !== "confuso");
    if (dado === 2 || dado === 3) { c.agiu = true; c.moveu = true; }
    const texto = `🌀 ${c.nome} está confuso: 1d6 = ${dado} — ${desfechos[dado]}.`;
    estado.log.push(texto);
    eventos.push({ combatente: c, nome: "Confuso", dado, faces: 6, dano: 0, texto });
  }
  if (c.pv > 0 && c.vital === "consciente" && temEfeito(c, "Sangrando")) {
    const bonus = c.atributos.con;
    const dado = rolar(20);
    const total = dado + bonus;
    const passou = dado === 20 || (dado > 1 && total >= 15);
    estado.log.push(
      `${linhaDado(`1d20 (Constituição de ${c.nome} — sangrando)`, [dado], bonus, total)} vs CD 15`,
    );
    if (passou) {
      c.condicoes = c.condicoes.filter((q) => definicaoEfeito(q)?.id !== "sangrando");
      const texto = `✚ ${c.nome} estanca o sangramento (${total} ≥ 15): não está mais Sangrando.`;
      estado.log.push(texto);
      eventos.push({ combatente: c, nome: "Sangrando", dado, faces: 20, dano: 0, texto });
    } else {
      const rolagem = rolarDados(1, 6);
      estado.log.push(linhaDado("1d6 (Sangramento)", rolagem.dados, 0, rolagem.soma));
      aplicarDano(estado, c, rolagem.soma);
      const texto = `🩸 ${c.nome} continua sangrando: −${rolagem.soma} PV (${c.pv}/${c.pvMax} PV).`;
      estado.log.push(texto);
      eventos.push({ combatente: c, nome: "Sangrando", dado: rolagem.soma, faces: 6, dano: rolagem.soma, texto });
    }
  }
  return eventos;
}

/**
 * Passa a vez para o próximo combatente que pode agir. No início do turno
 * de quem está Queimando 🔥, ele sofre 1d6 de dano de fogo (antes de agir;
 * se cair/morrer com isso, perde o turno e a vez segue). Quem está
 * sangrando faz o teste de Constituição CD 15 no início do turno dele (e
 * perde o turno, inconsciente); estabilizado/morto/fora só é pulado —
 * mas estabilizado Queimando ainda queima e pode voltar a sangrar.
 * Devolve os eventos de início de turno, na ordem, para a apresentação.
 */
export function avancarTurno(estado: Estado): EventoInicioTurno[] {
  const eventos: EventoInicioTurno[] = [];
  for (let tentativas = 0; tentativas < estado.ordem.length * 2 + 2; tentativas++) {
    estado.turnoIndice += 1;
    if (estado.turnoIndice >= estado.ordem.length) {
      estado.turnoIndice = 0;
      estado.rodada += 1;
      estado.log.push(`⚔️ TURNO ${estado.rodada}`);
    }
    const proximo = atual(estado);
    if (!proximo) return eventos;
    if (proximo.pv > 0) {
      proximo.moveu = false;
      proximo.agiu = false;
      // Reação de contra-ataque renova no início do turno dele.
      proximo.reacoesUsadas = 0;
      estado.log.push(
        proximo.lado === "heroi" ? `🏹 Vez de ${proximo.nome}.` : `⚔️ Vez de ${proximo.nome}.`,
      );
      // Durações em rodadas contam no início do turno do dono.
      expirarEfeitosRodada(estado, proximo);
      if (estaQueimando(proximo)) {
        eventos.push({ tipo: "queimando", resultado: danoQueimando(estado, proximo) });
        verificarFim(estado);
        if (estado.encerrado) return eventos;
        // Caiu/morreu queimando no início do próprio turno: perde a vez.
        if (proximo.pv <= 0) continue;
      }
      for (const resultado of efeitosInicioTurno(estado, proximo))
        eventos.push({ tipo: "efeito", resultado });
      verificarFim(estado);
      if (estado.encerrado) return eventos;
      if (proximo.pv <= 0) continue;
      // Condição que tira as ações (atordoado, pasmo, paralisado,
      // fascinado, surpreendido…): perde o turno, só resta esperar.
      const mods = modificadoresEfeitos(proximo);
      if (mods.semAcoes) {
        proximo.agiu = true;
        proximo.moveu = true;
        estado.log.push(
          `⏸️ ${proximo.nome} está ${mods.semAcoesPor.join(", ").toLowerCase()} e não pode fazer ações neste turno.`,
        );
      } else if (mods.umaAcao) {
        estado.log.push(
          `🤢 ${proximo.nome} está enjoado: só uma ação (padrão OU movimento) neste turno.`,
        );
      }
      return eventos;
    }
    // PV ≤ 0: durações contam, Queimando ainda queima no início do turno
    // (inconsciente não apaga as chamas), veneno/ácido continuam, depois
    // o sangramento cobra o teste dele.
    expirarEfeitosRodada(estado, proximo);
    for (const resultado of efeitosInicioTurno(estado, proximo))
      eventos.push({ tipo: "efeito", resultado });
    verificarFim(estado);
    if (estado.encerrado) return eventos;
    if (estaQueimando(proximo) && proximo.vital !== "morto" && proximo.vital !== "fora") {
      eventos.push({ tipo: "queimando", resultado: danoQueimando(estado, proximo) });
      verificarFim(estado);
      if (estado.encerrado) return eventos;
    }
    if (proximo.vital === "sangrando") {
      eventos.push({ tipo: "sangramento", resultado: testeSangramento(estado, proximo) });
      verificarFim(estado);
      if (estado.encerrado) return eventos;
    }
    // Estabilizado/morto/fora: inconsciente ou fora, turno pulado em silêncio.
  }
  return eventos;
}

// ---------------------------------------------------------------------------
// IA dos inimigos
// ---------------------------------------------------------------------------

export interface PlanoInimigo {
  passos: [number, number][];
  alvoId: string | null;
  armaIndice: number;
}

export function planejarMestre(
  estado: Estado,
  c: Combatente,
  opcoes: { semMovimento?: boolean } = {},
): PlanoInimigo {
  const t = terreno(estado);
  const herois = oponentes(estado, c);
  if (herois.length === 0) return { passos: [[c.x, c.y]], alvoId: null, armaIndice: c.armaAtual };

  const alcancaveis = caminhos(estado, t, c, opcoes.semMovimento ? 0 : movimentoEfetivo(c));
  const destinos = [...alcancaveis.values()].filter((caminho) => {
    const [x, y] = caminho.passos[caminho.passos.length - 1] as [number, number];
    const outro = ocupante(estado, x, y);
    return !outro || outro.id === c.id;
  });

  const armaDistancia = c.armas.findIndex((a) => a.alcance > 1);
  const armaCorpo = c.armas.findIndex((a) => a.alcance === 1);

  const avaliar = (x: number, y: number, arma: Arma) => {
    const copia = { ...c, x, y };
    return herois.filter((h) => alcanca(estado, t, copia, h, arma));
  };

  let melhor: { caminho: Caminho; alvo: Combatente | null; armaIndice: number; pontos: number } | null = null;

  for (const caminho of destinos) {
    const [x, y] = caminho.passos[caminho.passos.length - 1] as [number, number];
    const distMinima = Math.min(...herois.map((h) => dist(x, y, h.x, h.y)));
    const cobertura = t.cobertura.has(chave(x, y)) ? 3 : 0;

    if (c.comportamento === "fugir") {
      const indice = armaDistancia >= 0 ? armaDistancia : c.armaAtual;
      const arma = c.armas[indice] as Arma;
      const alvos = avaliar(x, y, arma).sort((a, b) => a.pv - b.pv);
      const pontos = distMinima * 10 + x + cobertura + (alvos.length > 0 ? 4 : 0) - caminho.custo * 0.1;
      if (!melhor || pontos > melhor.pontos) {
        melhor = { caminho, alvo: alvos[0] ?? null, armaIndice: indice, pontos };
      }
      continue;
    }

    // Corpo a corpo: prefere ficar adjacente ao herói mais ferido.
    if (armaCorpo >= 0) {
      const arma = c.armas[armaCorpo] as Arma;
      const alvos = avaliar(x, y, arma).sort((a, b) => a.pv - b.pv);
      if (alvos.length > 0) {
        const pontos = 1000 - (alvos[0] as Combatente).pv + cobertura - caminho.custo * 0.1;
        if (!melhor || pontos > melhor.pontos) {
          melhor = { caminho, alvo: alvos[0] ?? null, armaIndice: armaCorpo, pontos };
        }
        continue;
      }
    }
    // À distância: prefere célula de onde enxerga e alcança um herói.
    if (armaDistancia >= 0) {
      const arma = c.armas[armaDistancia] as Arma;
      const alvos = avaliar(x, y, arma).sort((a, b) => a.pv - b.pv);
      if (alvos.length > 0) {
        const pontos = 900 - (alvos[0] as Combatente).pv + cobertura + distMinima - caminho.custo * 0.1;
        if (!melhor || pontos > melhor.pontos) {
          melhor = { caminho, alvo: alvos[0] ?? null, armaIndice: armaDistancia, pontos };
        }
        continue;
      }
    }
    const pontos = 100 - distMinima * 5 + cobertura - caminho.custo * 0.1;
    if (!melhor || pontos > melhor.pontos) {
      melhor = { caminho, alvo: null, armaIndice: c.armaAtual, pontos };
    }
  }

  if (!melhor) return { passos: [[c.x, c.y]], alvoId: null, armaIndice: c.armaAtual };
  return {
    passos: melhor.caminho.passos,
    alvoId: melhor.alvo?.id ?? null,
    armaIndice: melhor.armaIndice,
  };
}

/** Nome original da cópia, mantido para o turno dos inimigos. */
export const planejarInimigo = planejarMestre;

// ---------------------------------------------------------------------------
// IA de ajuda dos aliados (autocontrole do mestre): aliado de pé prioriza
// socorrer quem está sangrando — vai até ficar adjacente e usa Primeiros
// Socorros, ou item de cura da bolsa quando o caído está perto da morte
// ou a chance de estabilizar na mão é baixa. Estabilizado inconsciente
// recebe item de cura se houver. Sem caído alcançável, luta normal.
// ---------------------------------------------------------------------------

export interface PlanoAjuda {
  alvoId: string;
  passos: [number, number][];
  acao: "primeiros-socorros" | "item-cura";
  itemId: string | null;
}

export function planejarAjudaAliado(
  estado: Estado,
  c: Combatente,
  opcoes: { semMovimento?: boolean } = {},
): PlanoAjuda | null {
  if (c.lado !== "aliado" || c.pv <= 0) return null;
  // Bálsamo (ação padrão) antes de poção: dar poção a inconsciente é ação
  // completa, então quem precisa se mover não consegue no mesmo turno.
  const itensCura = estado.itens.filter((i) => i.efeito === "cura" && i.quantidade > 0);
  const itemCura =
    itensCura.find((i) => !/po[çc][ãa]o/i.test(i.nome)) ?? itensCura[0];
  const caidos = estado.combatentes
    .filter(
      (o) =>
        o.id !== c.id &&
        (o.lado === "heroi" || o.lado === "aliado") &&
        (o.vital === "sangrando" || (o.vital === "estabilizado" && itemCura)),
    )
    .sort((a, b) => {
      // Sangrando primeiro; entre eles, quem está mais perto da morte.
      const peso = (o: Combatente) =>
        (o.vital === "sangrando" ? 0 : 1000) + (o.pv - limiarMorte(o));
      return peso(a) - peso(b);
    });
  if (caidos.length === 0) return null;

  const t = terreno(estado);
  const alcancaveis = caminhos(estado, t, c, opcoes.semMovimento ? 0 : movimentoEfetivo(c));
  for (const alvo of caidos) {
    let melhor: Caminho | null = null;
    for (const caminho of alcancaveis.values()) {
      const [x, y] = caminho.passos[caminho.passos.length - 1] as [number, number];
      if (dist(x, y, alvo.x, alvo.y) > 1) continue;
      const outro = ocupante(estado, x, y);
      if (outro && outro.id !== c.id) continue;
      if (!melhor || caminho.custo < melhor.custo) melhor = caminho;
    }
    if (!melhor) continue;
    const { bonus } = bonusCuraEfetivo(estado, c);
    // Chance de Primeiros Socorros (CD 15, 20 natural passa, 1 falha).
    let faces = 0;
    for (let dado = 1; dado <= 20; dado++)
      if (dado === 20 || (dado > 1 && dado + bonus >= 15)) faces++;
    const precisouMover = melhor.passos.length > 1;
    const pocaoSemTempo =
      precisouMover && !!itemCura && /po[çc][ãa]o/i.test(itemCura.nome);
    if (pocaoSemTempo && alvo.vital === "estabilizado") continue;
    const usarItem =
      !!itemCura &&
      !pocaoSemTempo &&
      (alvo.vital === "estabilizado" ||
        alvo.pv - limiarMorte(alvo) <= 7 ||
        faces * 5 < 50);
    return {
      alvoId: alvo.id,
      passos: melhor.passos,
      acao: usarItem ? "item-cura" : "primeiros-socorros",
      itemId: usarItem && itemCura ? itemCura.id : null,
    };
  }
  return null;
}
