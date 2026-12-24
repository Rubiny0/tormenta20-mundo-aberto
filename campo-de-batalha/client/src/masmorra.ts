// Mecânicas de masmorra no cliente: névoa de guerra, revelar salas,
// portas/baús, procurar armadilhas e portas secretas, aliados seguindo
// o grupo na exploração. A geração procedural mora no servidor
// (server/src/masmorra.ts); aqui o estado já vem com salas/portas/baús
// e monstros dormentes — esta camada decide o que a tela mostra e o
// que acontece quando o grupo interage.
//
// Esconder o que tem nas salas é a regra central:
// - casa não explorada = névoa (sem tile, token, rótulo ou destaque);
// - casa explorada fora da vista = memória escurecida, sem token de
//   inimigo (ele pode ter se movido);
// - armadilha no chão só aparece ao disparar ou ser detectada;
// - monstro de sala não revelada não aparece, não entra no turno e
//   não é alvo (dormenteMasmorra em batalha.ts).

import {
  caminhos,
  chave,
  distanciaAteCasa,
  dormenteMasmorra,
  explorandoMasmorra,
  inimigosAtivosMasmorra,
  movimentoEfetivo,
  ocupante,
  pegada,
  salaMasmorra,
  temVisao,
  terreno,
  type BauMasmorra,
  type Combatente,
  type Estado,
  type PortaMasmorra,
  type SalaMasmorra,
} from "./batalha";
import { dispararVinculos, type ResultadoVinculo } from "./batalha";
import { ehArmadilha } from "./vinculos";

export {
  dormenteMasmorra,
  explorandoMasmorra,
  inimigosAtivosMasmorra,
  salaMasmorra,
};
export type { BauMasmorra, PortaMasmorra, SalaMasmorra };

export const TAMANHO_MASMORRA_NOMES: Record<string, string> = {
  pequena: "Pequena · ~6 salas",
  media: "Média · ~8 salas",
  grande: "Grande · ~11 salas",
  enorme: "Enorme · ~15 salas",
};
export const TEMA_MASMORRA_NOMES: Record<string, string> = {
  cripta: "Cripta",
  caverna: "Caverna",
  ruinas: "Ruínas",
  templo: "Templo",
};

/** Raio de visão do grupo em quadros, pela iluminação da masmorra. */
export function raioVisaoMasmorra(estado: Estado): number {
  return estado.luz === "escuridao" ? 6 : estado.luz === "fraca" ? 8 : 10;
}

/**
 * Casas na vista atual do grupo (principal + aliados de pé), com
 * parede bloqueando a linha de visão. É o que a tela mostra aceso;
 * o resto explorado fica em memória e o não explorado em névoa.
 */
export function casasVisiveisMasmorra(estado: Estado): Set<string> {
  const visiveis = new Set<string>();
  if (!estado.masmorra?.ativa) return visiveis;
  const t = terreno(estado);
  const raio = raioVisaoMasmorra(estado);
  const observadores = estado.combatentes.filter(
    (c) =>
      (c.lado === "heroi" || c.lado === "aliado") &&
      c.situacao === "presente" && c.pv > 0,
  );
  const fontes = observadores.length > 0
    ? observadores
    : estado.combatentes.filter((c) => c.lado === "heroi");
  for (const quem of fontes) {
    const n = pegada(quem);
    for (let dy = -raio; dy <= raio + n - 1; dy++) {
      for (let dx = -raio; dx <= raio + n - 1; dx++) {
        const x = quem.x + dx;
        const y = quem.y + dy;
        if (x < 0 || y < 0 || x >= estado.mapa.largura || y >= estado.mapa.altura) continue;
        const distancia = Math.max(
          Math.max(0, Math.max(quem.x - x, x - (quem.x + n - 1))),
          Math.max(0, Math.max(quem.y - y, y - (quem.y + n - 1))),
        );
        if (distancia > raio) continue;
        // Basta uma casa da pegada enxergar a casa alvo.
        let ve = false;
        for (let py = quem.y; py < quem.y + n && !ve; py++) {
          for (let px = quem.x; px < quem.x + n && !ve; px++) {
            ve = temVisao(t, px, py, x, y);
          }
        }
        if (ve) visiveis.add(chave(x, y));
      }
    }
  }
  return visiveis;
}

/** Explorado persistido + vista atual (a tela nunca "desvê" uma casa). */
export function casasExploradasMasmorra(
  estado: Estado, visiveis?: Set<string>,
): Set<string> {
  const explorado = new Set(estado.masmorra?.explorado ?? []);
  for (const k of visiveis ?? casasVisiveisMasmorra(estado)) explorado.add(k);
  return explorado;
}

/**
 * Sincroniza a masmorra antes de salvar: funde a vista atual no
 * explorado persistido, marca sala revelada sem monstro vivo como
 * limpa e registra a sala segura como local de descanso quando o
 * grupo está nela. Idempotente.
 */
export function sincronizarMasmorra(estado: Estado): void {
  const m = estado.masmorra;
  if (!m?.ativa) return;
  const explorado = casasExploradasMasmorra(estado);
  m.explorado = [...explorado].slice(0, 10000);
  for (const sala of m.salas) {
    if (!sala.revelada || sala.limpa) continue;
    const monstroVivo = estado.combatentes.some(
      (c) => c.lado === "inimigo" && c.salaId === sala.id && c.pv > 0,
    );
    if (!monstroVivo) sala.limpa = true;
  }
  const salaSegura = m.salas.find(
    (sala) =>
      sala.tipo === "descanso" && sala.revelada &&
      estado.combatentes.some(
        (c) =>
          (c.lado === "heroi" || c.lado === "aliado") &&
          c.x >= sala.x && c.x < sala.x + sala.largura &&
          c.y >= sala.y && c.y < sala.y + sala.altura,
      ),
  );
  if (salaSegura && explorandoMasmorra(estado)) {
    estado.descansoLocal = `${salaSegura.nome} (sala segura da masmorra)`;
    estado.descansoCondicao = "ruim";
  }
}

/** Armadilha no chão ainda escondida (não disparou nem foi detectada). */
export function armadilhaOcultaMasmorra(
  estado: Estado, x: number, y: number,
): boolean {
  if (!estado.masmorra?.ativa) return false;
  const celula = estado.mapa.perigo.find((p) => p.x === x && p.y === y);
  if (!celula || !ehArmadilha(celula.rotulo ?? "")) return false;
  const k = chave(x, y);
  return (
    !(estado.armadilhasDisparadas ?? []).includes(k) &&
    !(estado.masmorra.detectadas ?? []).includes(k)
  );
}

export function portaNaCasa(
  estado: Estado, x: number, y: number,
): PortaMasmorra | undefined {
  return estado.masmorra?.portas.find((p) => p.x === x && p.y === y);
}
export function bauNaCasa(
  estado: Estado, x: number, y: number,
): BauMasmorra | undefined {
  return estado.masmorra?.baus.find((b) => b.x === x && b.y === y);
}

/** Sala (retângulo) que contém a casa, se houver. */
export function salaNaCasaMasmorra(
  estado: Estado, x: number, y: number,
): SalaMasmorra | undefined {
  return estado.masmorra?.salas.find(
    (sala) =>
      x >= sala.x && x < sala.x + sala.largura &&
      y >= sala.y && y < sala.y + sala.altura,
  );
}

export interface ResultadoRevelar {
  sala: SalaMasmorra;
  inimigos: Combatente[];
  textos: string[];
}

/**
 * Revela uma sala: acorda os monstros dela, registra no log sem
 * estragar o resto e, havendo encontro, recalcula a iniciativa com a
 * vez voltando ao principal (quem abriu a porta age primeiro).
 */
export function revelarSalaMasmorra(
  estado: Estado, salaId: string,
): ResultadoRevelar | null {
  const m = estado.masmorra;
  if (!m?.ativa) return null;
  const sala = m.salas.find((s) => s.id === salaId);
  if (!sala || sala.revelada) return null;
  sala.revelada = true;
  const inimigos = estado.combatentes.filter(
    (c) => c.lado === "inimigo" && c.salaId === sala.id && c.pv > 0,
  );
  sala.limpa = inimigos.length === 0;
  const textos: string[] = [];
  if (sala.tipo === "chefao") {
    textos.push(`👑 ${sala.nome} — a câmara do chefão!`);
  } else if (inimigos.length > 0) {
    textos.push(
      `⚔️ ${sala.nome}: ${inimigos.map((c) => c.nome).join(", ")}!`,
    );
  } else if (sala.tipo === "tesouro") {
    textos.push(`💰 ${sala.nome} — tesouro à vista!`);
  } else if (sala.tipo === "descanso") {
    textos.push(`🔥 ${sala.nome} — sala segura, dá para descansar aqui.`);
  } else if (sala.tipo === "armadilha") {
    textos.push(`🪤 ${sala.nome} — cuidado onde pisa…`);
  } else {
    textos.push(`🚪 ${sala.nome} revelada.`);
  }
  estado.log.push(...textos);
  if (inimigos.length > 0 && !estado.encerrado) {
    // Iniciativa do encontro: grupo + inimigos revelados primeiro,
    // dormentes no fim da fila (não entram no turno).
    const ativos = estado.combatentes.filter(
      (c) => !dormenteMasmorra(estado, c),
    );
    const dormentes = estado.combatentes.filter((c) =>
      dormenteMasmorra(estado, c),
    );
    estado.ordem = [
      ...[...ativos].sort((a, b) => b.iniciativa - a.iniciativa),
      ...[...dormentes].sort((a, b) => b.iniciativa - a.iniciativa),
    ].map((c) => c.id);
    const heroi = estado.combatentes.find((c) => c.lado === "heroi");
    estado.turnoIndice = Math.max(
      0, estado.ordem.indexOf(heroi?.id ?? estado.ordem[0] ?? ""),
    );
    estado.log.push(
      `🎲 Iniciativa do encontro: ${ativos
        .filter((c) => c.pv > 0)
        .sort((a, b) => b.iniciativa - a.iniciativa)
        .map((c) => `${c.nome} ${c.iniciativa}`)
        .join(" · ")}`,
    );
  }
  sincronizarMasmorra(estado);
  return { sala, inimigos, textos };
}

/**
 * Revela as salas onde o grupo acabou de entrar (passou pela porta
 * aberta, porta secreta, teleporte do mestre...). Devolve os textos
 * de revelação para a tela avisar.
 */
export function revelarSalasDoGrupo(estado: Estado): string[] {
  if (!estado.masmorra?.ativa) return [];
  const textos: string[] = [];
  for (const c of estado.combatentes) {
    if (c.lado !== "heroi" && c.lado !== "aliado") continue;
    if (c.situacao !== "presente") continue;
    const sala = salaNaCasaMasmorra(estado, c.x, c.y);
    if (sala && !sala.revelada) {
      const resultado = revelarSalaMasmorra(estado, sala.id);
      if (resultado) textos.push(...resultado.textos);
    }
  }
  return textos;
}

/** Abre a porta (e a gêmea da porta dupla) e revela a sala além dela. */
export function abrirPortaMasmorra(
  estado: Estado, porta: PortaMasmorra, quem: Combatente,
): ResultadoRevelar | null {
  const m = estado.masmorra;
  if (!m?.ativa || porta.aberta) return null;
  const gemeas = m.portas.filter(
    (p) =>
      !p.aberta && p.salaId === porta.salaId &&
      Math.abs(p.x - porta.x) + Math.abs(p.y - porta.y) <= 1,
  );
  for (const p of [porta, ...gemeas]) {
    p.aberta = true;
    p.trancada = false;
    p.descoberta = true;
    estado.mapa.paredes = estado.mapa.paredes.filter(
      (cel) => !(cel.x === p.x && cel.y === p.y),
    );
    estado.mapa.objetos = [
      ...estado.mapa.objetos.filter((cel) => !(cel.x === p.x && cel.y === p.y)),
      { x: p.x, y: p.y, rotulo: "Porta aberta", efeitos: [] },
    ];
    estado.mapa.tiles = [
      ...(estado.mapa.tiles ?? []).filter((t) => !(t.x === p.x && t.y === p.y)),
      { x: p.x, y: p.y, tile: "porta" },
    ];
  }
  estado.log.push(
    porta.secreta
      ? `🚪 ${quem.nome} abre a porta secreta!`
      : `🚪 ${quem.nome} abre a porta.`,
  );
  return revelarSalaMasmorra(estado, porta.salaId);
}

export interface ResultadoBau {
  textos: string[];
  disparos: ResultadoVinculo[];
}

/**
 * Abre o baú: tesouro entra na bolsa (itens iguais somam), armadilha
 * da tampa dispara se não foi desarmada e a casa vira objeto aberto.
 */
export function abrirBauMasmorra(
  estado: Estado, bau: BauMasmorra, quem: Combatente,
): ResultadoBau {
  const textos: string[] = [];
  const disparos: ResultadoVinculo[] = [];
  if (bau.aberto) return { textos, disparos };
  bau.aberto = true;
  bau.trancado = false;
  estado.mapa.paredes = estado.mapa.paredes.filter(
    (cel) => !(cel.x === bau.x && cel.y === bau.y),
  );
  estado.mapa.objetos = [
    ...estado.mapa.objetos.filter((cel) => !(cel.x === bau.x && cel.y === bau.y)),
    { x: bau.x, y: bau.y, rotulo: "Baú aberto", efeitos: [] },
  ];
  if (bau.armadilha && !bau.armadilhaDesarmada) {
    const efeito =
      bau.armadilha.includes("veneno") || bau.armadilha.includes("agulha")
        ? "Envenenado (1d6/rodada)"
        : bau.armadilha.includes("gás")
          ? "Pasmo"
          : "Sangrando";
    const resistencia = efeito.startsWith("Envenenado")
      ? "fort" as const
      : efeito === "Pasmo"
        ? "von" as const
        : "ref" as const;
    estado.log.push(
      `🪤 O baú tinha armadilha (${bau.armadilha}) — dispara em ${quem.nome}!`,
    );
    disparos.push(
      ...dispararVinculos(
        estado,
        `Armadilha do baú (${bau.armadilha})`,
        [{
          efeito, gatilho: "pisar", resistencia, cd: bau.cd,
          rodadas: 3, alvo: "alvo",
          dano: [1, 6, 0], tipoDano: "perfuração",
          remover: false, origem: "declarado",
        }],
        quem,
        { gatilhos: ["pisar"] },
      ),
    );
  }
  for (const item of bau.itens) {
    const existente = estado.itens.find(
      (i) => i.id === item.id || i.nome === item.nome,
    );
    if (existente) {
      existente.quantidade = Math.min(99, existente.quantidade + item.quantidade);
    } else if (estado.itens.length < 20) {
      estado.itens.push({ ...item });
    }
  }
  const tesouroTexto = bau.tesouro.join(", ");
  textos.push(`💰 ${quem.nome} abre o baú: ${tesouroTexto}.`);
  estado.log.push(...textos);
  sincronizarMasmorra(estado);
  return { textos, disparos };
}

/**
 * Bônus de perícia da ficha: lê "Ladinagem +7" do texto de perícias;
 * sem número, atributo + treinamento pela metade do nível quando a
 * perícia é citada (regra geral do T20 para perícia treinada).
 */
export function bonusPericiaMasmorra(
  c: Combatente, nome: string, atributo: number,
): number {
  const texto = c.pericias ?? "";
  const normalizado = texto
    .normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
  const alvo = nome.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
  const achado = normalizado.match(
    new RegExp(`${alvo}\\s*([+-]\\d+)`),
  );
  if (achado?.[1]) return Number(achado[1]);
  if (normalizado.includes(alvo)) {
    const treinamento = c.nivel >= 15 ? 6 : c.nivel >= 7 ? 4 : 2;
    return atributo + Math.floor(c.nivel / 2) + treinamento;
  }
  return atributo + Math.floor(c.nivel / 2);
}

export interface ResultadoProcurar {
  dado: number;
  bonus: number;
  total: number;
  achados: string[];
}

/**
 * Procurar (Percepção): um teste contra as CDs do que está por perto —
 * porta secreta adjacente, armadilhas no chão a até 2 quadros e
 * armadilha de baú adjacente. O que passa a ser detectado aparece na
 * tela; falhar não revela se havia algo.
 */
export function procurarMasmorra(
  estado: Estado, quem: Combatente,
): ResultadoProcurar {
  const bonus = bonusPericiaMasmorra(quem, "Percepção", quem.atributos.sab);
  const dado = 1 + Math.floor(Math.random() * 20);
  const total = dado + bonus;
  const achados: string[] = [];
  const m = estado.masmorra;
  estado.log.push(
    `🎲 1d20 (Percepção de ${quem.nome}): ${dado}${bonus >= 0 ? ` + ${bonus}` : ` − ${Math.abs(bonus)}`} = ${total}`,
  );
  if (m?.ativa) {
    for (const porta of m.portas) {
      if (!porta.secreta || porta.descoberta || porta.aberta) continue;
      if (distanciaAteCasa(quem, porta.x, porta.y) > 1) continue;
      if (total >= porta.cd) {
        porta.descoberta = true;
        const celula = estado.mapa.paredes.find(
          (cel) => cel.x === porta.x && cel.y === porta.y,
        );
        if (celula) celula.rotulo = "Porta secreta";
        estado.mapa.tiles = [
          ...(estado.mapa.tiles ?? []).filter(
            (t) => !(t.x === porta.x && t.y === porta.y),
          ),
          { x: porta.x, y: porta.y, tile: "porta" },
        ];
        achados.push("🚪 Uma porta secreta na parede!");
      }
    }
    for (const celula of estado.mapa.perigo) {
      if (!armadilhaOcultaMasmorra(estado, celula.x, celula.y)) continue;
      if (distanciaAteCasa(quem, celula.x, celula.y) > 2) continue;
      const cd = celula.efeitos?.[0]?.cd ?? 15;
      if (total >= cd) {
        m.detectadas = [...new Set([...(m.detectadas ?? []), chave(celula.x, celula.y)])];
        achados.push(`🪤 ${celula.rotulo ?? "Armadilha"} detectada no chão!`);
      }
    }
    for (const bau of m.baus) {
      if (bau.aberto || !bau.armadilha || bau.armadilhaDetectada) continue;
      if (distanciaAteCasa(quem, bau.x, bau.y) > 1) continue;
      if (total >= bau.cd) {
        bau.armadilhaDetectada = true;
        achados.push(`🪤 O baú tem armadilha (${bau.armadilha})!`);
      }
    }
  }
  if (achados.length > 0) estado.log.push(...achados);
  else estado.log.push(`🔎 ${quem.nome} procura ao redor e não encontra nada.`);
  sincronizarMasmorra(estado);
  return { dado, bonus, total, achados };
}

/**
 * Caminho do aliado seguindo o principal na exploração: destino livre
 * mais perto do principal dentro do deslocamento, preferindo casa já
 * explorada e caminho sem pisar em armadilha/perigo conhecido.
 */
export function planoSeguirGrupo(
  estado: Estado, aliado: Combatente, principal: Combatente,
): [number, number][] {
  const distanciaAtual = distanciaAteCasa(
    aliado, principal.x, principal.y,
  );
  if (distanciaAtual <= 1) return [[aliado.x, aliado.y]];
  const t = terreno(estado);
  const alcance = caminhos(estado, t, aliado, movimentoEfetivo(aliado));
  const explorado = casasExploradasMasmorra(estado);
  let melhor: { passos: [number, number][]; pontos: number } | null = null;
  for (const caminho of alcance.values()) {
    const destino = caminho.passos[caminho.passos.length - 1] as [number, number];
    if (caminho.custo === 0) continue;
    const ocup = ocupante(estado, destino[0], destino[1]);
    if (ocup && ocup.id !== aliado.id) continue;
    const distancia = Math.max(
      Math.abs(destino[0] - principal.x), Math.abs(destino[1] - principal.y),
    );
    const pisaPerigo = caminho.passos.some(
      ([x, y]) => t.perigo.has(chave(x, y)),
    );
    const destinoExplorado = explorado.has(chave(destino[0], destino[1]));
    const pontos =
      distancia * 10 + caminho.custo * 0.1 +
      (pisaPerigo ? 50 : 0) + (destinoExplorado ? 0 : 8);
    if (!melhor || pontos < melhor.pontos) {
      melhor = { passos: caminho.passos, pontos };
    }
  }
  return melhor?.passos ?? [[aliado.x, aliado.y]];
}

/** Resumo curto para a HUD (sem entregar total nem conteúdo oculto). */
export function progressoMasmorra(estado: Estado): {
  salasDescobertas: number;
  bausAbertos: number;
  chefaoRevelado: boolean;
  chefaoDerrotado: boolean;
} | null {
  const m = estado.masmorra;
  if (!m?.ativa) return null;
  const chefao = estado.combatentes.find((c) => c.id === m.chefaoId);
  const salaChefao = chefao ? salaMasmorra(estado, chefao.salaId) : undefined;
  return {
    salasDescobertas: m.salas.filter((sala) => sala.revelada).length,
    bausAbertos: m.baus.filter((bau) => bau.aberto).length,
    chefaoRevelado: !!salaChefao?.revelada,
    chefaoDerrotado: !!chefao && chefao.pv <= 0,
  };
}
