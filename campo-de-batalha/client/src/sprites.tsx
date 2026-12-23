// Tokens do campo como sprites animados chibi pixel-art (cabeçudos, olhos
// grandes, contorno escuro, corpo pequeno com arma visível), no design da
// referência enviada pelo jogador. Cada folha tem 4 quadros por animação e
// 5 linhas, nesta ordem: idle, andando, ataque, golpeado e caído.
//
// Prioridade da arte do token:
//   1. folha de sprites enviada pelo mestre no encontro (spriteFolha);
//   2. folha conhecida da biblioteca genérica de criaturas do pacote
//      (goblins, esqueletos, cultista, orc, lobo etc.); a folha do
//      personagem principal e dos aliados vem do Painel no encontro;
//   3. chibi derivado de tipo/raça/classe/aparência/arma (e do retrato,
//      quando enviado) no mesmo design, animado pelos mesmos estados.
//
// Os retratos grandes da HUD, da linha do tempo e dos cut-ins continuam
// sendo os do painel; só o token sobre a grade vira sprite.

import { memo, useEffect, useState, type CSSProperties } from "react";
import { normalizarArteImagem, type Combatente, type Direcao4 } from "./batalha";
import { armaToken, tipoToken } from "./tiles";
import goblin1Sprite from "./assets/goblin-1-sprite-chibi.webp";
import goblin2Sprite from "./assets/goblin-2-sprite-chibi.webp";
// Folhas geradas no mesmo padrão chibi (biblioteca genérica):
// Esqueleto 1 (cota enferrujada, espada antiga, escudo rachado), Esqueleto 2
// (capuz verde, arco de osso, flechas negras) e Cultista de Tenebra
// (manto negro, máscara de osso, cajado de crânio).
import esqueleto1Sprite from "./assets/esqueleto-1-sprite-chibi.webp";
import esqueleto2Sprite from "./assets/esqueleto-2-sprite-chibi.webp";
import cultistaSprite from "./assets/cultista-tenebra-sprite-chibi.webp";
// Folhas geradas no mesmo padrão chibi (biblioteca genérica): Orc saqueador (machado grande, presa inferior, ombreira de
// ferro), Salteadora (capuz vermelho, máscara de pano, besta leve) e
// Lobo cinzento (olhos âmbar, orelha rasgada, cicatriz no focinho).
import orcSprite from "./assets/orc-saqueador-sprite-chibi.webp";
import salteadoraSprite from "./assets/salteadora-sprite-chibi.webp";
import loboSprite from "./assets/lobo-cinzento-sprite-chibi.webp";
// Biblioteca genérica no mesmo padrão chibi animado: escorpião gigante
// de carapaça âmbar, saqueadora qareen de véu turquesa e arqueiro do
// deserto de turbante areia.
import escorpiaoSprite from "./assets/escorpiao-gigante-sprite-chibi.webp";
import qareenSprite from "./assets/saqueadora-qareen-sprite-chibi.webp";
import arqueiroDesertoSprite from "./assets/arqueiro-deserto-sprite-chibi.webp";

export type EstadoSprite =
  | "idle"
  | "andando"
  | "preparando"
  | "ataque"
  | "golpeado"
  | "esquiva"
  | "caido";

type AnimacaoBase = "idle" | "andando" | "ataque" | "golpeado" | "caido";

interface FonteSprite {
  src: string;
  colunas: number;
  linhas: number;
  quadros: Record<AnimacaoBase, number>;
  linhasAnimacao: Record<AnimacaoBase, number>;
  direcaoPadrao: 1 | -1;
  /** Folha enviada pelo mestre no encontro (pode vir com fundo sólido,
   *  que a tela remove); folha conhecida já é transparente. */
  enviada: boolean;
}

const FOLHA_PADRAO = {
  colunas: 4,
  linhas: 5,
  quadros: { idle: 4, andando: 4, ataque: 4, golpeado: 4, caido: 4 },
  linhasAnimacao: { idle: 0, andando: 1, ataque: 2, golpeado: 3, caido: 4 },
  direcaoPadrao: 1 as const,
  enviada: false as const,
};

const norm = (s: string) =>
  s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");

/** Folha conhecida da biblioteca genérica de criaturas do pacote. */
function folhaConhecida(c: Combatente): FonteSprite | null {
  const texto = norm(`${c.tokenTipo} ${c.classe} ${c.nome} ${c.aparencia} ${c.armas.map((a) => a.nome).join(" ")}`);
  if (/escorpiao/.test(texto)) return { src: escorpiaoSprite, ...FOLHA_PADRAO };
  if (/qareen/.test(texto)) return { src: qareenSprite, ...FOLHA_PADRAO };
  if (/arqueiro do deserto|arqueiro-deserto|turbante/.test(texto)) {
    return { src: arqueiroDesertoSprite, ...FOLHA_PADRAO };
  }
  if (/orc/.test(texto)) return { src: orcSprite, ...FOLHA_PADRAO };
  if (/salteadora|salteador/.test(texto)) return { src: salteadoraSprite, ...FOLHA_PADRAO };
  if (/\blobo\b/.test(texto)) return { src: loboSprite, ...FOLHA_PADRAO };
  if (/cultista|tenebra/.test(texto)) return { src: cultistaSprite, ...FOLHA_PADRAO };
  if (texto.includes("esqueleto")) {
    const arqueiro = /arqueiro|arco|flecha|capuz/.test(texto);
    return { src: arqueiro ? esqueleto2Sprite : esqueleto1Sprite, ...FOLHA_PADRAO };
  }
  if (texto.includes("goblin")) {
    const arqueiro = /arqueiro|arco|besta/.test(texto);
    return { src: arqueiro ? goblin2Sprite : goblin1Sprite, ...FOLHA_PADRAO };
  }
  return null;
}

function fonteSprite(c: Combatente): FonteSprite | null {
  if (c.spriteFolha) {
    return {
      // Arquivo enviado chega em base64 puro: sem o prefixo de data URL
      // o navegador trata como endereço e a folha quebra.
      src: normalizarArteImagem(c.spriteFolha),
      colunas: Math.max(1, c.spriteColunas),
      linhas: Math.max(1, c.spriteLinhas),
      quadros: c.spriteQuadros,
      linhasAnimacao: c.spriteLinhasAnimacao,
      direcaoPadrao: c.spriteDirecaoPadrao === "esquerda" ? -1 : 1,
      enviada: true,
    };
  }
  return folhaConhecida(c);
}

// ---------------------------------------------------------------------------
// Folha enviada pelo mestre: fundo sólido removido na tela.
//
// As folhas geradas nem sempre vêm transparentes — podem vir com
// fundo verde sólido, branco ou escuro; sem
// remoção, cada token viraria um retângulo colorido sobre a grade. A
// remoção é por inundação a partir das bordas (só some o fundo ligado à
// borda; cor parecida dentro do personagem fica), com chroma global
// quando o fundo é saturado (verde de chroma key, inclusive bolsões
// fechados entre cabelo/capa) e despill da franja em fundo saturado ou
// branco. Folha já transparente passa direto. Resultado em cache por
// folha (vários combatentes podem compartilhar a mesma), reduzida a no máximo
// 768px no lado maior — o token tem ~70px, sobra resolução.
// ---------------------------------------------------------------------------

interface FolhaPronta {
  src: string;
  largura: number;
  altura: number;
  /** A folha enviada não carregou: vale a conhecida/derivada. */
  erro?: boolean;
}

const folhasProntas = new Map<string, FolhaPronta>();
const folhasProcessando = new Map<string, Promise<FolhaPronta>>();

function carregarImagem(src: string, cors: boolean): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.decoding = "async";
    if (cors && /^https?:/i.test(src)) img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("folha não carregou"));
    img.src = src;
  });
}

async function processarFolha(src: string): Promise<FolhaPronta> {
  let img: HTMLImageElement;
  try {
    img = await carregarImagem(src, true);
  } catch {
    try {
      // Sem CORS a folha ainda pode desenhar (só não dá para ler os
      // pixels): nesse caso ela entra como veio, sem remoção.
      img = await carregarImagem(src, false);
      return { src, largura: img.naturalWidth, altura: img.naturalHeight };
    } catch {
      return { src: "", largura: 0, altura: 0, erro: true };
    }
  }
  const largura = img.naturalWidth;
  const altura = img.naturalHeight;
  if (!largura || !altura) return { src: "", largura: 0, altura: 0, erro: true };
  try {
    const escala = Math.min(1, 768 / Math.max(largura, altura));
    const w = Math.max(1, Math.round(largura * escala));
    const h = Math.max(1, Math.round(altura * escala));
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) return { src, largura, altura };
    ctx.drawImage(img, 0, 0, w, h);
    const dados = ctx.getImageData(0, 0, w, h);
    const px = dados.data;

    // Cor do fundo = mediana das bordas; se a borda já é transparente,
    // a folha veio pronta e entra como está.
    const bordas: number[] = [];
    for (let x = 0; x < w; x++) bordas.push(x, (h - 1) * w + x);
    for (let y = 0; y < h; y++) bordas.push(y * w, y * w + w - 1);
    let transparentes = 0;
    const canais: number[][] = [[], [], []];
    for (const i of bordas) {
      if ((px[i * 4 + 3] ?? 255) < 16) transparentes++;
      for (let c = 0; c < 3; c++) canais[c]?.push(px[i * 4 + c] ?? 0);
    }
    if (transparentes / bordas.length > 0.25) return { src, largura, altura };
    const fundo = canais.map((valores) => {
      const ordenado = [...valores].sort((a, b) => a - b);
      return ordenado[Math.floor(ordenado.length / 2)] ?? 0;
    }) as [number, number, number];

    const total = w * h;
    const distancia = new Float32Array(total);
    for (let i = 0; i < total; i++) {
      const dr = (px[i * 4] ?? 0) - fundo[0];
      const dg = (px[i * 4 + 1] ?? 0) - fundo[1];
      const db = (px[i * 4 + 2] ?? 0) - fundo[2];
      distancia[i] = Math.sqrt(dr * dr + dg * dg + db * db);
    }
    // Limiar pela variação real da borda (fundo sólido varia pouco):
    // baixo o bastante para não comer manto escuro sobre fundo escuro.
    const distBordas = bordas.map((i) => distancia[i] ?? 0).sort((a, b) => a - b);
    const p99 = distBordas[Math.floor(distBordas.length * 0.99)] ?? 0;
    const limiar = Math.min(34, Math.max(18, p99 * 2.2 + 10));

    // Inundação a partir das bordas.
    const removido = new Uint8Array(total);
    const fila = new Int32Array(total);
    let cabeca = 0;
    let cauda = 0;
    const semear = (i: number) => {
      if (!removido[i] && (distancia[i] ?? Infinity) <= limiar) {
        removido[i] = 1;
        fila[cauda++] = i;
      }
    };
    for (const i of bordas) semear(i);
    while (cabeca < cauda) {
      const i = fila[cabeca++] ?? 0;
      const x = i % w;
      if (x > 0) semear(i - 1);
      if (x < w - 1) semear(i + 1);
      if (i >= w) semear(i - w);
      if (i < total - w) semear(i + w);
    }
    for (let i = 0; i < total; i++) if (removido[i]) px[i * 4 + 3] = 0;

    const saturacao = Math.max(...fundo) - Math.min(...fundo);
    const brilho = (fundo[0] + fundo[1] + fundo[2]) / 3;
    if (saturacao > 90) {
      // Chroma key: some também o bolsão fechado da cor do fundo
      // (entre mechas de cabelo, capa e braço) que a inundação não
      // alcança — só pixel dominado pelo canal do fundo.
      const dominante = fundo.indexOf(Math.max(...fundo));
      for (let i = 0; i < total; i++) {
        const c0 = px[i * 4] ?? 0;
        const c1 = px[i * 4 + 1] ?? 0;
        const c2 = px[i * 4 + 2] ?? 0;
        const canaisPx = [c0, c1, c2];
        const maior = canaisPx[dominante] ?? 0;
        const outros = canaisPx.filter((_, c) => c !== dominante);
        if (maior > 140 && maior > (outros[0] ?? 0) + 65 && maior > (outros[1] ?? 0) + 65) {
          px[i * 4 + 3] = 0;
        }
      }
    }
    if (saturacao > 90 || brilho > 210) {
      // Despill da franja (fundo saturado/branco): pixel colado no
      // fundo removido e ainda perto da cor dele fica semitransparente
      // com a cor descontaminada, sem halo verde/branco. Fundo escuro
      // não tem franja visível e o manto escuro fica intacto.
      const limite = saturacao > 90 ? 150 : 105;
      for (let passada = 0; passada < 2; passada++) {
        const alfaAntes = new Uint8Array(total);
        for (let i = 0; i < total; i++) alfaAntes[i] = px[i * 4 + 3] ?? 255;
        for (let i = 0; i < total; i++) {
          if ((alfaAntes[i] ?? 255) < 255) continue;
          const d = distancia[i] ?? Infinity;
          if (d >= limite) continue;
          const x = i % w;
          const vizinhoTransparente =
            (x > 0 && (alfaAntes[i - 1] ?? 255) < 255) ||
            (x < w - 1 && (alfaAntes[i + 1] ?? 255) < 255) ||
            (i >= w && (alfaAntes[i - w] ?? 255) < 255) ||
            (i < total - w && (alfaAntes[i + w] ?? 255) < 255);
          if (!vizinhoTransparente) continue;
          const alfa = Math.min(1, Math.max(0.08, (d - limiar) / (limite - limiar)));
          px[i * 4 + 3] = Math.round(alfa * 255);
          for (let c = 0; c < 3; c++) {
            const original = px[i * 4 + c] ?? 0;
            px[i * 4 + c] = Math.min(
              255,
              Math.max(0, Math.round((original - (1 - alfa) * (fundo[c] ?? 0)) / Math.max(alfa, 0.08))),
            );
          }
        }
      }
    }

    ctx.putImageData(dados, 0, 0);
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, "image/png"),
    );
    return {
      src: blob ? URL.createObjectURL(blob) : canvas.toDataURL("image/png"),
      largura,
      altura,
    };
  } catch {
    // Canvas contaminado (URL sem CORS) ou sem suporte: a folha entra
    // como veio em vez de sumir.
    return { src, largura, altura };
  }
}

/** Folha enviada pronta para desenhar (fundo removido), ou null
 *  enquanto processa. Folha conhecida entra direto. */
function useFolhaPronta(fonte: FonteSprite | null): FolhaPronta | null {
  const enviada = fonte?.enviada ? fonte.src : "";
  const [pronta, setPronta] = useState<FolhaPronta | null>(() =>
    enviada ? (folhasProntas.get(enviada) ?? null) : null,
  );
  useEffect(() => {
    if (!enviada) {
      setPronta(null);
      return;
    }
    const emCache = folhasProntas.get(enviada);
    if (emCache) {
      setPronta(emCache);
      return;
    }
    let vivo = true;
    let promessa = folhasProcessando.get(enviada);
    if (!promessa) {
      promessa = processarFolha(enviada).then((resultado) => {
        folhasProntas.set(enviada, resultado);
        folhasProcessando.delete(enviada);
        return resultado;
      });
      folhasProcessando.set(enviada, promessa);
    }
    void promessa.then((resultado) => {
      if (vivo) setPronta(resultado);
    });
    return () => {
      vivo = false;
    };
  }, [enviada]);
  if (!fonte) return null;
  if (!fonte.enviada) return { src: fonte.src, largura: 0, altura: 0 };
  return pronta;
}

const DURACOES: Record<EstadoSprite, string> = {
  idle: "1.15s",
  andando: "0.48s",
  preparando: "0.72s",
  ataque: "0.72s",
  golpeado: "0.72s",
  esquiva: "0.55s",
  caido: "1.8s",
};

function animacaoBase(estado: EstadoSprite): AnimacaoBase {
  if (estado === "preparando") return "ataque";
  if (estado === "esquiva") return "idle";
  return estado;
}

// ---------------------------------------------------------------------------
// Chibi derivado (sem folha): corpo pequeno, cabeça grande, arma da classe,
// traços de raça/tipo e cores da aparência — animado pelos mesmos estados.
// ---------------------------------------------------------------------------

function hashTexto(texto: string): number {
  let h = 2166136261;
  for (let i = 0; i < texto.length; i++) {
    h ^= texto.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0) / 4294967295;
}

const PELES = ["#f2c9a4", "#e0aa7e", "#c68642", "#8d5524", "#f5d7b8"];
const CABELOS = ["#2b2118", "#6b4a2a", "#b08d4f", "#1e1c22", "#a83a2a", "#d9d9e2", "#5e4a8a"];
const ROUPAS = ["#3c6ea5", "#7a4a8a", "#3f7d4e", "#a83a2a", "#8a6238", "#2e6b6b", "#5e4a8a", "#9a5b13"];

function corDaAparencia(texto: string, regras: [RegExp, string][], padrao: string): string {
  for (const [regra, cor] of regras) if (regra.test(texto)) return cor;
  return padrao;
}

function ChibiDerivado({ combatente, estado }: { combatente: Combatente; estado: EstadoSprite }) {
  const c = combatente;
  const tipo = tipoToken(c);
  const arma = armaToken(c);
  const texto = norm(`${c.tokenTipo} ${c.classe} ${c.aparencia}`);
  const h = hashTexto(c.nome + c.id);
  const h2 = hashTexto(c.aparencia + c.classe);
  const pele =
    tipo === "goblin" ? "#8fbc4e"
    : tipo === "orc" ? "#5d8a4a"
    : tipo === "ogro" ? "#a8b078"
    : tipo === "esqueleto" ? "#e8e0cc"
    : tipo === "zumbi" ? "#9ab08a"
    : corDaAparencia(texto, [[/pele verde|esverdeado/, "#8fbc4e"], [/moreno|pele escura/, "#8d5524"]],
        PELES[Math.floor(h * PELES.length)] ?? "#f2c9a4");
  const cabelo = corDaAparencia(
    texto,
    [
      [/prateado|branco|grisalho/, "#e3e3ea"],
      [/ruiv/, "#b44a26"],
      [/loir/, "#e0b95e"],
      [/preto|negro|escuro/, "#211d26"],
      [/castanho|marrom/, "#5c3d24"],
      [/azul/, "#31579e"],
      [/roxo|violeta|lilas/, "#6d4a9e"],
      [/verde/, "#3f7d4e"],
      [/rosa/, "#d97aa8"],
    ],
    CABELOS[Math.floor(h2 * CABELOS.length)] ?? "#2b2118",
  );
  const roupa = corDaAparencia(
    texto,
    [
      [/manto roxo|roupa roxa|tunica roxa|vestido roxo/, "#6d4a9e"],
      [/capa azul|tunica azul|roupa azul/, "#3c6ea5"],
      [/vermelh/, "#a83a2a"],
      [/verde/, "#3f7d4e"],
      [/preto|negro|sombrio/, "#35313d"],
      [/branco|claro/, "#e8e2d2"],
      [/couro|marrom/, "#8a6238"],
    ],
    ROUPAS[Math.floor(((h + h2) / 2) * ROUPAS.length)] ?? "#3c6ea5",
  );
  const orelhaLonga = tipo === "elfo" || tipo === "goblin" || tipo === "dahllan";
  const grande = tipo === "ogro" || tipo === "dragao";
  const traco = {
    stroke: "#241a12",
    strokeWidth: 2.2,
    strokeLinejoin: "round" as const,
    strokeLinecap: "round" as const,
  };
  const clipId = `sprite-cabeca-${c.id.replace(/[^a-zA-Z0-9_-]/g, "-")}`;

  return (
    <svg
      className={`sprite-chibi estado-${estado}`}
      viewBox="0 0 72 72"
      width="100%"
      height="100%"
      aria-hidden="true"
      style={{ display: "block", overflow: "visible" }}
    >
      <defs>
        <clipPath id={clipId}>
          <circle cx="36" cy="23" r="16.5" />
        </clipPath>
      </defs>
      <g className="sprite-corpo">
        {/* pernas e botas */}
        <g className="sprite-perna perna-esq" {...traco}>
          <path d="M31 52 L29 63" stroke="#33303d" strokeWidth="6" fill="none" />
          <path d="M24 63 h10 v4 h-11 Z" fill="#5c3d24" />
        </g>
        <g className="sprite-perna perna-dir" {...traco}>
          <path d="M42 52 L44 63" stroke="#33303d" strokeWidth="6" fill="none" />
          <path d="M39 63 h10 v4 h-11 Z" fill="#5c3d24" />
        </g>
        {/* torso / roupa / armadura */}
        {tipo === "mago" || tipo === "clerigo" || tipo === "druida" ? (
          <path d="M27 38 q9 -5 18 0 l5 25 q-14 4 -28 0 Z" fill={roupa} {...traco} />
        ) : (
          <path
            d={grande ? "M22 39 q14 -7 28 0 l3 15 q-17 5 -34 0 Z" : "M26 38 q10 -5 20 0 l2 15 q-12 4 -24 0 Z"}
            fill={tipo === "goblin" || tipo === "orc" ? "#7a4a2e" : tipo === "esqueleto" ? "#d9d0ba" : roupa}
            {...traco}
          />
        )}
        {(tipo === "guerreiro" || tipo === "paladino") && (
          <g fill="none" stroke="#d7dce4" strokeWidth="2">
            <path d="M28 43 q8 3 16 0 M28 48 q8 3 16 0" />
          </g>
        )}
        <path d="M26 51 h20" stroke="#5c3d24" strokeWidth="4" />
        <rect x="34" y="49" width="5" height="5" fill="#d9a441" {...traco} strokeWidth="1.2" />
        {/* braço livre */}
        <path d="M27 41 q-7 4 -6 11" fill="none" stroke={pele} strokeWidth="6" strokeLinecap="round" />
        {/* orelhas / chifres / galhada */}
        {orelhaLonga && (
          <g fill={pele} {...traco}>
            <path d={tipo === "goblin" ? "M22 20 L5 12 L19 29 Z" : "M22 19 L9 10 L20 28 Z"} />
            <path d={tipo === "goblin" ? "M50 20 L67 12 L53 29 Z" : "M50 19 L63 10 L52 28 Z"} />
          </g>
        )}
        {tipo === "dahllan" && (
          <path d="M27 9 q-7 -8 -13 -8 M26 12 q-8 -3 -13 1 M45 9 q7 -8 13 -8 M46 12 q8 -3 13 1"
            fill="none" stroke="#8a6238" strokeWidth="3" strokeLinecap="round" />
        )}
        {(tipo === "ogro" || tipo === "dragao") && (
          <g fill="#e8e0cc" {...traco}>
            <path d="M24 12 q-7 -9 -3 -13 q6 3 8 10 Z" />
            <path d="M48 12 q7 -9 3 -13 q-6 3 -8 10 Z" />
          </g>
        )}
        {/* cabeça grande */}
        <circle cx="36" cy="23" r="17" fill={pele} {...traco} />
        {c.retrato ? (
          <image
            href={normalizarArteImagem(c.retrato)}
            x="19.5"
            y="6.5"
            width="33"
            height="33"
            preserveAspectRatio="xMidYMin slice"
            clipPath={`url(#${clipId})`}
          />
        ) : (
          <>
            {tipo === "ladino" || (tipo === "goblin" && arma === "arco") ? (
              <path d="M19 25 q-2 -19 17 -19 q19 0 17 19 l-6 -5 q-11 -6 -22 0 Z" fill="#5c4630" {...traco} />
            ) : tipo === "mago" ? (
              <path d="M17 18 L36 0 L55 18 q-19 -6 -38 0Z" fill={roupa} {...traco} />
            ) : tipo === "esqueleto" ? null : (
              <path
                d={tipo === "elfo" || tipo === "dahllan"
                  ? "M19 24 q-2 -18 17 -18 q19 0 17 18 l-4 14 q-2 -16 -13 -17 q-11 1 -13 17 Z"
                  : "M20 20 q2 -14 16 -14 q14 0 16 14 q-7 -8 -16 -8 q-9 0 -16 8Z"}
                fill={cabelo}
                {...traco}
              />
            )}
            {tipo === "elfo" && <path d="M24 13 q12 -6 24 0 l-3 4 q-9 -3 -18 0 Z" fill="#d9a441" {...traco} strokeWidth="1.4" />}
            {tipo === "anao" && (
              <path d="M23 27 q0 15 13 17 q13 -2 13 -17 q-6 5 -13 5 q-7 0 -13 -5Z" fill={cabelo} {...traco} />
            )}
            {tipo === "paladino" && <circle cx="36" cy="3" r="4" fill="none" stroke="#f3c94e" strokeWidth="2.4" />}
            {/* olhos grandes, expressão por estado */}
            {estado === "caido" ? (
              <g stroke="#241a12" strokeWidth="2.2" strokeLinecap="round">
                <path d="M26 21 l6 6 M32 21 l-6 6 M40 21 l6 6 M46 21 l-6 6" />
              </g>
            ) : estado === "golpeado" ? (
              <g stroke="#241a12" strokeWidth="2.4" strokeLinecap="round" fill="none">
                <path d="M25 20 l7 4 l-7 4 M47 20 l-7 4 l7 4" />
              </g>
            ) : tipo === "esqueleto" ? (
              <g fill="#241a12">
                <circle cx="29" cy="22" r="3.4" /><circle cx="43" cy="22" r="3.4" />
              </g>
            ) : (
              <g>
                <ellipse cx="29" cy="23" rx="3.4" ry="4.6" fill="#fff" {...traco} strokeWidth="1.2" />
                <ellipse cx="43" cy="23" rx="3.4" ry="4.6" fill="#fff" {...traco} strokeWidth="1.2" />
                <circle cx="30" cy="24" r="2.2" fill="#241a12" />
                <circle cx="44" cy="24" r="2.2" fill="#241a12" />
                <circle cx="30.8" cy="23" r="0.8" fill="#fff" />
                <circle cx="44.8" cy="23" r="0.8" fill="#fff" />
              </g>
            )}
            {(tipo === "goblin" || tipo === "orc" || tipo === "ogro") && estado !== "caido" && (
              <path d="M24 16 l8 3 M48 16 l-8 3" stroke="#241a12" strokeWidth="2.4" strokeLinecap="round" />
            )}
            {tipo === "esqueleto" ? (
              <path d="M29 33 h14 M32 33 v4 M36 33 v4 M40 33 v4" stroke="#241a12" strokeWidth="1.8" fill="none" />
            ) : tipo === "goblin" || tipo === "orc" || tipo === "ogro" || tipo === "dragao" ? (
              <g {...traco} strokeWidth="1.6">
                <path d="M29 33 q7 4 14 0" fill="none" />
                <path d="M31 34 l1.6 -4 l2 4.4 M38 34.4 l1.6 -4 l2 4.2" fill="#fff" />
              </g>
            ) : (
              <path
                d={estado === "golpeado" ? "M32 34 q4 -3 8 0" : "M32 33 q4 3 8 0"}
                fill="none" stroke="#241a12" strokeWidth="2" strokeLinecap="round"
              />
            )}
          </>
        )}
        {/* braço da arma + arma da classe */}
        <g className="sprite-braco-arma">
          <path d="M45 41 q8 2 9 9" fill="none" stroke={pele} strokeWidth="6" strokeLinecap="round" />
          {arma === "espada" || arma === "espada-escudo" ? (
            <g {...traco}>
              <path d="M54 48 L69 27 l1 8 L57 51 Z" fill="#d7dce4" />
              <path d="M51 50 l7 -3" stroke="#d9a441" strokeWidth="4" />
              {arma === "espada-escudo" && (
                <path d="M8 39 h15 v11 q0 9 -7.5 12 q-7.5 -3 -7.5 -12 Z" fill="#3c6ea5" />
              )}
            </g>
          ) : arma === "arco" ? (
            <g fill="none" {...traco}>
              <path d="M60 24 q10 20 0 40" stroke="#7c5a33" strokeWidth="4" />
              <path d="M60 24 L60 64" stroke="#e8e0cc" strokeWidth="1.6" />
              <path d="M42 44 h19 M61 44 l-5 -3 M61 44 l-5 3" stroke="#8a6238" strokeWidth="2.6" />
            </g>
          ) : arma === "cajado" ? (
            <g {...traco}>
              <path d="M60 66 L56 26" stroke="#7c5a33" strokeWidth="4.4" fill="none" />
              <path d="M56 12 l6 8 -6 8 -6 -8 Z" fill="#9a7fd4" />
              <circle cx="56" cy="20" r="11" fill="#c9b3ff" opacity="0.35" stroke="none" />
            </g>
          ) : arma === "machado" ? (
            <g {...traco}>
              <path d="M52 64 L61 32" stroke="#7c5a33" strokeWidth="4.4" fill="none" />
              <path d="M61 20 q11 5 7 18 q-8 -1 -11 -8 Z" fill="#c9ccd4" />
            </g>
          ) : arma === "adaga" ? (
            <g {...traco}>
              <path d="M55 50 L68 34 l0 8 L58 53 Z" fill="#d7dce4" />
              <path d="M52 52 l6 -3" stroke="#5c4630" strokeWidth="4" />
            </g>
          ) : arma === "lanca" ? (
            <g {...traco}>
              <path d="M59 67 L61 26" stroke="#7c5a33" strokeWidth="4" fill="none" />
              <path d="M61 10 l5 12 h-10 Z" fill="#d7dce4" />
            </g>
          ) : arma === "martelo" ? (
            <g {...traco}>
              <path d="M53 65 L60 36" stroke="#7c5a33" strokeWidth="4.4" fill="none" />
              <rect x="49" y="20" width="20" height="13" rx="3" fill="#a8a8b2" transform="rotate(14 59 26)" />
            </g>
          ) : tipo === "lutador" ? (
            <g fill={pele} {...traco}>
              <circle cx="17" cy="52" r="7" /><circle cx="56" cy="52" r="7" />
              <path d="M11 49 h12 M50 49 h12" stroke="#a83a2a" strokeWidth="4" fill="none" />
            </g>
          ) : tipo === "bardo" ? (
            <g {...traco}>
              <ellipse cx="56" cy="54" rx="10" ry="12" fill="#b0824f" transform="rotate(-18 56 54)" />
              <circle cx="56" cy="54" r="3.6" fill="#5c4630" stroke="none" />
              <path d="M61 45 L70 28" stroke="#7c5a33" strokeWidth="4" fill="none" />
            </g>
          ) : null}
        </g>
      </g>
    </svg>
  );
}

// ---------------------------------------------------------------------------

/**
 * Transform GPU da direção travada (4 sentidos), determinístico: a
 * mesma direção salva desenha EXATAMENTE igual no idle, no fim da
 * animação de andar/atacar/golpeado, nos turnos seguintes e ao
 * reabrir — nada de memória volátil do "último lado" nem volta ao
 * estado zero da folha. Leste/oeste espelham na horizontal; sul é de
 * frente (maior, inclinado para a frente, mais claro) e norte é de
 * costas (menor, inclinado para trás, espelhado e mais escuro no CSS
 * via data-direcao). A transição no CSS (.sprite-quadro) faz a virada
 * suave; durante o gesto da câmera nada aqui muda.
 */
function transformDirecao(direcao: Direcao4, padrao: 1 | -1): string {
  switch (direcao) {
    case "oeste":
      return `scaleX(${-padrao})`;
    case "norte":
      return `translateY(-4px) rotate(${-7 * padrao}deg) scale(${-padrao * 0.92}, 0.92)`;
    case "sul":
      return `translateY(3px) rotate(${5 * padrao}deg) scale(${padrao * 1.07}, 1.07)`;
    default:
      return `scaleX(${padrao})`;
  }
}

export const SpriteToken = memo(function SpriteToken({
  combatente,
  estado,
  direcao,
  animacoesAtivas,
}: {
  combatente: Combatente;
  estado: EstadoSprite;
  /** Para onde o sprite está olhando (4 sentidos, salvo no estado). */
  direcao: Direcao4;
  animacoesAtivas: boolean;
}) {
  const fonteEnviada = fonteSprite(combatente);
  const folha = useFolhaPronta(fonteEnviada);
  // Folha enviada que não carrega não deixa o token quebrado/invisível:
  // vale a folha conhecida do tipo ou o chibi derivado.
  const fonte = folha?.erro ? folhaConhecida(combatente) : fonteEnviada;
  const transform = transformDirecao(direcao, fonte?.direcaoPadrao ?? 1);

  if (!fonte) {
    return (
      <span
        className={`sprite-token estado-${estado}${animacoesAtivas ? "" : " sem-animacao"}`}
        aria-hidden="true"
      >
        <span className="sprite-sombra" />
        <span
          className="sprite-quadro sprite-derivado"
          data-direcao={direcao}
          style={{ transform }}
        >
          <ChibiDerivado combatente={combatente} estado={estado} />
        </span>
      </span>
    );
  }

  if (fonte.enviada && !folha) {
    // Removendo o fundo sólido da folha (uma vez, em cache): só a
    // sombra aparece por um instante, nunca o retângulo colorido.
    return (
      <span className={`sprite-token estado-${estado}`} aria-hidden="true">
        <span className="sprite-sombra" />
      </span>
    );
  }

  const base = animacaoBase(estado);
  const linha = Math.min(Math.max(0, fonte.linhasAnimacao[base]), fonte.linhas - 1);
  const quadros = Math.max(1, Math.min(fonte.quadros[base], fonte.colunas));
  const animando = animacoesAtivas && estado !== "preparando" && quadros > 1;
  const src = folha && !folha.erro ? folha.src : fonte.src;
  // Quadro sem esticar: a caixa do sprite segue a proporção real do
  // quadro da folha (a dos cultistas é mais larga que alta), cabendo
  // em 84×72 e centrada no token de 70px.
  const proporcaoQuadro =
    folha && folha.largura > 0 && folha.altura > 0
      ? folha.largura / fonte.colunas / (folha.altura / fonte.linhas)
      : 1;
  const larguraQuadro = Math.min(84, 72 * proporcaoQuadro);
  const alturaQuadro = larguraQuadro / proporcaoQuadro;
  const estilo = {
    backgroundImage: `url("${src.replaceAll('"', "%22")}")`,
    backgroundSize: `${fonte.colunas * 100}% ${fonte.linhas * 100}%`,
    backgroundPositionY: fonte.linhas > 1 ? `${(linha / (fonte.linhas - 1)) * 100}%` : "0%",
    width: `${larguraQuadro}px`,
    height: `${alturaQuadro}px`,
    left: `${(70 - larguraQuadro) / 2}px`,
    transform,
    "--sprite-quadros": quadros,
    "--sprite-duracao": DURACOES[estado],
    "--sprite-iteracoes":
      estado === "ataque" || estado === "golpeado" ? "1" : "infinite",
    animationTimingFunction: `steps(${quadros})`,
  } as CSSProperties;

  return (
    <span className={`sprite-token estado-${estado}`} aria-hidden="true">
      <span className="sprite-sombra" />
      <span className={`sprite-quadro${animando ? " animando" : ""}`} data-direcao={direcao} style={estilo} />
    </span>
  );
});

/**
 * Retrato genérico de qualquer participante sem arte enviada: primeiro
 * quadro idle da folha do sprite (enviada pelo mestre ou conhecida) ou o
 * chibi derivado de tipo/raça/classe/aparência/arma. Inimigo/NPC nunca
 * fica sem imagem nem com inicial/placeholder.
 */
export const RetratoSprite = memo(function RetratoSprite({ combatente }: { combatente: Combatente }) {
  const fonteEnviada = fonteSprite(combatente);
  const folha = useFolhaPronta(fonteEnviada);
  const fonte = folha?.erro ? folhaConhecida(combatente) : fonteEnviada;
  if (!fonte) {
    return (
      <span aria-hidden="true" style={{ display: "block", width: "100%", height: "100%", background: "linear-gradient(180deg,#14303f,#08141d)" }}>
        <ChibiDerivado combatente={combatente} estado="idle" />
      </span>
    );
  }
  const linha = Math.min(Math.max(0, fonte.linhasAnimacao.idle), fonte.linhas - 1);
  const src = folha && !folha.erro ? folha.src : fonte.enviada ? "" : fonte.src;
  return (
    <span
      aria-hidden="true"
      style={{
        display: "block", width: "100%", height: "100%",
        backgroundColor: "#0e2231",
        backgroundImage: src ? `url("${src.replaceAll('"', "%22")}")` : "none",
        backgroundSize: `${fonte.colunas * 100}% ${fonte.linhas * 100}%`,
        backgroundPosition: `0% ${fonte.linhas > 1 ? (linha / (fonte.linhas - 1)) * 100 : 0}%`,
        backgroundRepeat: "no-repeat",
        imageRendering: "pixelated",
      }}
    />
  );
});
